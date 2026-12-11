'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import {
  bulkSaveRelawanSppg,
  deleteRelawanSppg,
  fetchRelawanSppgList,
  saveRelawanSppg,
  type RelawanSppg,
} from '@/lib/data-helpers'
import {
  clearLegacyRelawanLocalStorage,
  createEmptyRelawanBiodata,
  digitsOnly,
  DIVISI_RELAWAN,
  formatNamaKapitalRapi,
  normalizeRelawanRecord,
  normalizeStatusRelawan,
  resetAllRelawanSppg,
  validateRelawanFieldErrors,
  type RelawanBiodata,
} from '@/lib/relawan-sppg'
import { supabase } from '@/lib/supabase'
import RelawanBiodataForm from '@/components/relawan/RelawanBiodataForm'
import { getRelawanInitials } from '@/lib/relawan-photo'
import { useToast } from '@/components/toast'

export const dynamic = 'force-dynamic'

const DIVISI_ORDER_MAP = new Map<string, number>(
  DIVISI_RELAWAN.map((d, idx) => [d.toLowerCase(), idx + 1])
)

function cleanCellStr(val: unknown): string {
  if (val === null || val === undefined) return ''
  let s = String(val).trim()
  if (s.startsWith("'")) s = s.slice(1)
  if (s.endsWith("'")) s = s.slice(0, -1)
  return s.trim()
}

function cleanHeaderKey(raw: unknown): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function normalizeExcelDate(val: unknown): string {
  if (val === null || val === undefined || val === '') return ''
  if (typeof val === 'number' || (!Number.isNaN(Number(val)) && Number(val) > 20000)) {
    const num = Number(val)
    if (num > 20000 && num < 80000 && (XLSX as any)?.SSF?.parse_date_code) {
      const dObj = (XLSX as any).SSF.parse_date_code(num)
      if (dObj) {
        return `${dObj.y}-${String(dObj.m).padStart(2, '0')}-${String(dObj.d).padStart(2, '0')}`
      }
    }
  }
  const s = String(val).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const dmy = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  }
  return s
}

function formatDateIndo(dateStr?: string | null): string {
  if (!dateStr) return '-'
  const m = String(dateStr).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return dateStr
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ]
  return `${Number(m[3])} ${months[Number(m[2]) - 1] || m[2]} ${m[1]}`
}

function getWaUrl(phone?: string | null): string {
  const clean = digitsOnly(phone)
  if (!clean) return '#'
  if (clean.startsWith('0')) return `https://wa.me/62${clean.slice(1)}`
  return `https://wa.me/${clean}`
}

function resolveOfficialDivisi(rawDiv: string): string {
  const s = rawDiv.trim().toLowerCase()
  if (!s) return 'Persiapan'
  const exact = DIVISI_RELAWAN.find((d) => d.toLowerCase() === s)
  if (exact) return exact
  if (s.includes('kepala')) return 'Kepala SPPG'
  if (s.includes('gizi')) return 'Pengawas Gizi'
  if (s.includes('keuangan')) return 'Pengawas Keuangan'
  if (s.includes('aslap') || s.includes('asisten')) return 'Asisten Lapangan (Aslap)'
  if (s.includes('admin')) return 'Admin'
  if (s.includes('koordinator persiapan')) return 'Koordinator Persiapan'
  if (s.includes('persiapan')) return 'Persiapan'
  if (s.includes('koordinator pengolahan')) return 'Koordinator Pengolahan'
  if (s.includes('koki') || s.includes('juru')) return 'Juru Utama Masak (Koki)'
  if (s.includes('pengolahan')) return 'Pengolahan'
  if (s.includes('koordinator pemorsian')) return 'Koordinator Pemorsian'
  if (s.includes('pemorsian')) return 'Pemorsian'
  if (s.includes('packing')) return 'Packing'
  if (s.includes('driver')) return 'Driver'
  if (s.includes('helper')) return 'Helper'
  if (s.includes('koordinator cuci')) return 'Koordinator Cuci Ompreng'
  if (s.includes('cuci') || s.includes('ompreng')) return 'Cuci Ompreng'
  if (s.includes('koordinator kebersihan')) return 'Koordinator Kebersihan'
  if (s.includes('kebersihan')) return 'Kebersihan'
  if (s.includes('keamanan')) return 'Keamanan'
  return DIVISI_RELAWAN[0]
}

interface ImportPreviewRow {
  rowNum: number
  biodata: RelawanBiodata
  errors: string[]
  isValid: boolean
}

export default function DataRelawanSppgPage() {
  const { showToast } = useToast()
  const [loading, setLoading] = useState(true)
  const [relawanList, setRelawanList] = useState<RelawanSppg[]>([])

  // Filters & View Mode (Default ERP Table)
  const [searchTerm, setSearchTerm] = useState('')
  const [divisiFilter, setDivisiFilter] = useState<string>('ALL')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table')

  // Add/Edit Modal State
  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<RelawanSppg | null>(null)
  const [formData, setFormData] = useState<RelawanBiodata>(createEmptyRelawanBiodata)
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Detail Drawer/Modal State
  const [detailItem, setDetailItem] = useState<RelawanBiodata | null>(null)

  // Delete Single Confirmation
  const [deleteTarget, setDeleteTarget] = useState<RelawanSppg | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Reset All Modal
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)
  const [resetConfirmText, setResetConfirmText] = useState('')
  const [resetting, setResetting] = useState(false)

  // Excel Import Modal & File Ref
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [importRows, setImportRows] = useState<ImportPreviewRow[]>([])
  const [importing, setImporting] = useState(false)

  const loadRelawanData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      clearLegacyRelawanLocalStorage()
      const data = await fetchRelawanSppgList()
      setRelawanList(data)
    } catch (err) {
      console.error('Error loading relawan:', err)
      setRelawanList([])
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRelawanData(false)

    const channel = supabase
      .channel('relawan-sppg-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'relawan_sppg' },
        () => {
          loadRelawanData(true)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadRelawanData])

  // Copy Self-Service Registration Link
  const handleCopySelfServiceLink = async () => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/daftar-relawan`
        : '/daftar-relawan'
    try {
      await navigator.clipboard.writeText(url)
      showToast('Link Form Mandiri (/daftar-relawan) berhasil disalin!', 'success')
    } catch {
      showToast(`Salin manual link ini: ${url}`, 'warning')
    }
  }

  // Open Add / Edit
  const handleOpenAddModal = () => {
    setEditingItem(null)
    setFormError(null)
    setFormData(createEmptyRelawanBiodata())
    setIsFormModalOpen(true)
  }

  const handleOpenEditModal = (item: RelawanSppg) => {
    setEditingItem(item)
    setFormError(null)
    setFormData(normalizeRelawanRecord(item))
    setIsFormModalOpen(true)
  }

  const handleSaveRelawanForm = async (validated: RelawanBiodata) => {
    setFormSubmitting(true)
    setFormError(null)
    try {
      await saveRelawanSppg({
        ...validated,
        id: editingItem?.id,
      })
      showToast(
        editingItem
          ? `Biodata ${validated.nama_lengkap} berhasil diperbarui`
          : `Relawan baru ${validated.nama_lengkap} berhasil ditambahkan`,
        'success'
      )
      setIsFormModalOpen(false)
      await loadRelawanData(true)
    } catch (err: any) {
      const msg = String(err?.message || err || '')
      if (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('unique')) {
        setFormError('NIK tersebut sudah terdaftar. Gunakan NIK yang berbeda.')
      } else {
        setFormError(msg || 'Gagal menyimpan biodata relawan.')
      }
    } finally {
      setFormSubmitting(false)
    }
  }

  // Delete single
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteRelawanSppg(deleteTarget.id || deleteTarget.nik || '')
      showToast(`Data ${deleteTarget.nama_lengkap} berhasil dihapus`, 'success')
      setDeleteTarget(null)
      await loadRelawanData(true)
    } catch (err: any) {
      showToast(err?.message || 'Gagal menghapus data relawan', 'error')
    } finally {
      setDeleting(false)
    }
  }

  // Reset all
  const handleConfirmResetAll = async () => {
    if (resetConfirmText.trim().toUpperCase() !== 'RESET') return
    setResetting(true)
    try {
      await resetAllRelawanSppg()
      setRelawanList([])
      setIsResetModalOpen(false)
      setResetConfirmText('')
      showToast('Seluruh data relawan telah direset bersih (0 data)', 'success')
    } catch (err: any) {
      showToast(err?.message || 'Gagal mereset tabel relawan_sppg', 'error')
    } finally {
      setResetting(false)
    }
  }

  // Download Official Excel Template (Bagian A-D)
  const handleDownloadTemplate = () => {
    const headers = [
      'NO',
      'NAMA LENGKAP',
      'NIK (16 DIGIT)',
      'NO KK (16 DIGIT)',
      'JENIS KELAMIN',
      'TEMPAT LAHIR',
      'TANGGAL LAHIR (YYYY-MM-DD)',
      'NAMA IBU KANDUNG',
      'EMAIL',
      'NO HP / WA',
      'ALAMAT DOMISILI LENGKAP',
      'KODE POS',
      'STATUS PERKAWINAN',
      'GOLONGAN DARAH',
      'NPWP',
      'PENDIDIKAN TERAKHIR',
      'DIVISI PENUGASAN',
      'STATUS KEAKTIFAN',
      'TANGGAL MULAI BEKERJA (YYYY-MM-DD)',
      'NO REKENING BNI',
    ]

    const guideRow = [
      '(CONTOH)',
      'BUDI SANTOSO',
      "'3514071508960001",
      "'3514071508960099",
      'Laki-laki',
      'Pasuruan',
      '1996-08-15',
      'SITI AMINAH',
      'budi@gmail.com',
      "'081234567890",
      'Dusun Krajan RT 02 RW 01, Desa Kiduldalem, Kec. Wonorejo, Kab. Pasuruan',
      "'67173",
      'Kawin',
      'O',
      '',
      'SMA/SMK',
      'Persiapan',
      'Aktif',
      new Date().toISOString().slice(0, 10),
      "'1829301928",
    ]

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([headers, guideRow])
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 4, 18) }))
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Relawan_SPPG')

    const refRows = [
      ['DAFTAR 20 DIVISI RESMI SPPG', 'PILIHAN STATUS', 'PILIHAN PENDIDIKAN', 'GOLONGAN DARAH'],
      ...DIVISI_RELAWAN.map((d, i) => [
        d,
        ['Aktif', 'Cuti', 'Nonaktif'][i] || '',
        ['SD/Sederajat', 'SMP/Sederajat', 'SMA/SMK', 'S1', 'Lainnya'][i] || '',
        ['A', 'B', 'AB', 'O', 'Tidak Tahu'][i] || '',
      ]),
    ]
    const wsRef = XLSX.utils.aoa_to_sheet(refRows)
    wsRef['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 20 }, { wch: 18 }]
    XLSX.utils.book_append_sheet(wb, wsRef, 'Referensi_Pilihan')

    XLSX.writeFile(wb, 'Download_Template_Excel_Relawan.xlsx')
    showToast('Template Excel Relawan berhasil diunduh', 'success')
  }

  // Export Complete Excel (Bagian A-D)
  const handleExportExcel = () => {
    if (relawanList.length === 0) {
      showToast('Belum ada data relawan untuk diekspor', 'warning')
      return
    }
    const rows = relawanList.map((r, idx) => {
      const rec = normalizeRelawanRecord(r)
      return {
        No: idx + 1,
        'Nama Lengkap': rec.nama_lengkap,
        'NIK (16 Digit)': rec.nik || '-',
        'No. KK (16 Digit)': rec.no_kk || '-',
        'Jenis Kelamin': rec.jenis_kelamin || '-',
        'Tempat Lahir': rec.tempat_lahir || '-',
        'Tanggal Lahir': rec.tanggal_lahir || '-',
        'Nama Ibu Kandung': rec.nama_ibu_kandung || '-',
        Email: rec.email || '-',
        'No. HP / WhatsApp': rec.no_hp || '-',
        'Alamat Domisili': rec.alamat_domisili || '-',
        'Kode Pos': rec.kode_pos || '-',
        'Status Perkawinan': rec.status_perkawinan || '-',
        'Golongan Darah': rec.golongan_darah || '-',
        NPWP: rec.npwp || '-',
        'Pendidikan Terakhir': rec.pendidikan_terakhir || '-',
        'Divisi Penugasan': rec.divisi_penugasan || '-',
        'Status Keaktifan': normalizeStatusRelawan(rec.status_keaktifan),
        'Tanggal Mulai Bekerja': rec.tanggal_mulai_bekerja || '-',
        'No. Rekening BNI': rec.no_rekening_bni || '-',
        'Link Foto Profil': rec.foto_url || '-',
      }
    })
    const ws = XLSX.utils.json_to_sheet(rows)
    ws['!cols'] = Object.keys(rows[0]).map((k) => ({ wch: Math.max(k.length + 5, 18) }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Data_Relawan_SPPG')
    XLSX.writeFile(wb, `Data_Relawan_SPPG_${new Date().toISOString().slice(0, 10)}.xlsx`)
    showToast(`${rows.length} data relawan berhasil diekspor ke Excel`, 'success')
  }

  // Parse Uploaded Excel File
  const handleExcelUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const matrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' })
      if (!matrix || matrix.length < 2) {
        showToast('File Excel kosong atau tidak memiliki baris data', 'error')
        return
      }

      const headerRow = matrix[0].map(cleanHeaderKey)
      const colIndex = (patterns: string[]) =>
        headerRow.findIndex((h) => patterns.some((p) => h.includes(p)))

      const idxNama = colIndex(['namalengkap', 'nama'])
      const idxNik = colIndex(['nik'])
      const idxKk = colIndex(['nokk', 'kartukeluarga'])
      const idxJk = colIndex(['jeniskelamin', 'jk', 'gender'])
      const idxTmp = colIndex(['tempatlahir'])
      const idxTgl = colIndex(['tanggallahir', 'tgllahir'])
      const idxIbu = colIndex(['ibukandung', 'namaibu'])
      const idxEmail = colIndex(['email'])
      const idxHp = colIndex(['nohp', 'hp', 'wa', 'whatsapp'])
      const idxAlamat = colIndex(['alamat'])
      const idxPos = colIndex(['kodepos'])
      const idxKawin = colIndex(['perkawinan', 'statusnikah'])
      const idxDarah = colIndex(['darah', 'goldarah'])
      const idxNpwp = colIndex(['npwp'])
      const idxEdu = colIndex(['pendidikan'])
      const idxDiv = colIndex(['divisi'])
      const idxStatus = colIndex(['statuskeaktifan', 'status'])
      const idxMulai = colIndex(['mulaibekerja'])
      const idxBni = colIndex(['rekening', 'bni'])
      const idxFoto = colIndex(['linkfoto', 'fotoprofil', 'fotourl'])

      const existingNikMap = new Map(
        relawanList.filter((r) => r.nik).map((r) => [digitsOnly(r.nik), r.nama_lengkap])
      )

      const parsedRows: ImportPreviewRow[] = []

      for (let i = 1; i < matrix.length; i++) {
        const row = matrix[i]
        const rawNo = cleanCellStr(row[0]).toUpperCase()
        if (rawNo.includes('CONTOH')) continue

        const nama = cleanCellStr(idxNama >= 0 ? row[idxNama] : row[1])
        if (!nama) continue

        const bio: RelawanBiodata = {
          nama_lengkap: formatNamaKapitalRapi(nama),
          nik: digitsOnly(idxNik >= 0 ? row[idxNik] : ''),
          no_kk: digitsOnly(idxKk >= 0 ? row[idxKk] : ''),
          jenis_kelamin: cleanCellStr(idxJk >= 0 ? row[idxJk] : 'Laki-laki')
            .toLowerCase()
            .startsWith('p')
            ? 'Perempuan'
            : 'Laki-laki',
          tempat_lahir: cleanCellStr(idxTmp >= 0 ? row[idxTmp] : '') || '-',
          tanggal_lahir: normalizeExcelDate(idxTgl >= 0 ? row[idxTgl] : ''),
          nama_ibu_kandung: formatNamaKapitalRapi(
            cleanCellStr(idxIbu >= 0 ? row[idxIbu] : '') || '-'
          ),
          email: cleanCellStr(idxEmail >= 0 ? row[idxEmail] : '').toLowerCase(),
          no_hp: digitsOnly(idxHp >= 0 ? row[idxHp] : ''),
          alamat_domisili: cleanCellStr(idxAlamat >= 0 ? row[idxAlamat] : ''),
          kode_pos: digitsOnly(idxPos >= 0 ? row[idxPos] : ''),
          status_perkawinan:
            cleanCellStr(idxKawin >= 0 ? row[idxKawin] : '') || 'Belum Kawin',
          golongan_darah:
            cleanCellStr(idxDarah >= 0 ? row[idxDarah] : '') || '',
          npwp: cleanCellStr(idxNpwp >= 0 ? row[idxNpwp] : ''),
          pendidikan_terakhir:
            cleanCellStr(idxEdu >= 0 ? row[idxEdu] : '') || 'SMA/SMK',
          divisi_penugasan: resolveOfficialDivisi(cleanCellStr(idxDiv >= 0 ? row[idxDiv] : '')),
          status_keaktifan: normalizeStatusRelawan(idxStatus >= 0 ? row[idxStatus] : 'Aktif'),
          tanggal_mulai_bekerja:
            normalizeExcelDate(idxMulai >= 0 ? row[idxMulai] : '') ||
            new Date().toISOString().slice(0, 10),
          no_rekening_bni: digitsOnly(idxBni >= 0 ? row[idxBni] : ''),
          foto_url:
            cleanCellStr(idxFoto >= 0 ? row[idxFoto] : '') === '-'
              ? ''
              : cleanCellStr(idxFoto >= 0 ? row[idxFoto] : ''),
        }

        const dupName = existingNikMap.get(bio.nik) || null
        const errMap = validateRelawanFieldErrors(bio, { duplicateNikName: dupName })
        const errors = Object.values(errMap)

        parsedRows.push({
          rowNum: i + 1,
          biodata: bio,
          errors,
          isValid: errors.length === 0,
        })
      }

      if (parsedRows.length === 0) {
        showToast('Tidak ada baris data relawan yang ditemukan pada Excel', 'warning')
        return
      }

      setImportRows(parsedRows)
      setIsImportModalOpen(true)
    } catch (err: any) {
      showToast(err?.message || 'Gagal membaca file Excel', 'error')
    }
  }

  const handleConfirmImport = async () => {
    const validRows = importRows.filter((r) => r.isValid).map((r) => r.biodata)
    if (validRows.length === 0) {
      showToast('Tidak ada baris valid untuk diimpor', 'warning')
      return
    }
    setImporting(true)
    try {
      const res = await bulkSaveRelawanSppg(validRows)
      if (!res.success) {
        throw res.error || new Error('Gagal menyimpan data impor')
      }
      showToast(`${validRows.length} data relawan valid berhasil diimpor`, 'success')
      setIsImportModalOpen(false)
      setImportRows([])
      await loadRelawanData(true)
    } catch (err: any) {
      showToast(err?.message || 'Gagal mengimpor data ke Supabase', 'error')
    } finally {
      setImporting(false)
    }
  }

  // Summary Stats (4 compact ERP cards)
  const stats = useMemo(() => {
    const total = relawanList.length
    let aktif = 0
    let cutiOrNonaktif = 0
    let withBni = 0
    let withoutBni = 0
    let validNikKk = 0

    for (const r of relawanList) {
      const st = normalizeStatusRelawan(r.status_keaktifan)
      if (st === 'Aktif') aktif += 1
      else cutiOrNonaktif += 1

      if (digitsOnly(r.no_rekening_bni).length >= 5) withBni += 1
      else withoutBni += 1

      if (/^\d{16}$/.test(digitsOnly(r.nik)) && /^\d{16}$/.test(digitsOnly(r.no_kk))) {
        validNikKk += 1
      }
    }

    return {
      total,
      aktif,
      cutiOrNonaktif,
      withBni,
      withoutBni,
      validNikKk,
    }
  }, [relawanList])

  // Filtered & sorted list
  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    return relawanList
      .filter((r) => {
        const st = normalizeStatusRelawan(r.status_keaktifan)
        if (statusFilter !== 'ALL' && st !== statusFilter) return false
        if (divisiFilter !== 'ALL' && String(r.divisi_penugasan || '') !== divisiFilter) {
          return false
        }
        if (q) {
          const hay = [r.nama_lengkap, r.nik, r.no_kk, r.no_hp, r.email, r.divisi_penugasan]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => {
        const ra = DIVISI_ORDER_MAP.get(String(a.divisi_penugasan || '').toLowerCase()) ?? 99
        const rb = DIVISI_ORDER_MAP.get(String(b.divisi_penugasan || '').toLowerCase()) ?? 99
        if (ra !== rb) return ra - rb
        return (a.nama_lengkap || '').localeCompare(b.nama_lengkap || '')
      })
  }, [relawanList, searchTerm, divisiFilter, statusFilter])

  return (
    <div className="space-y-5 font-sans text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleExcelUploadChange}
        className="hidden"
      />

      {/* HEADER & BAR AKSI */}
      <header className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-[#0F294A] flex items-center justify-center shrink-0">
            <Users size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                Data Relawan SPPG
              </h1>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Cloud Supabase • 4-Bagian Biodata
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Direktori SDM Resmi SPPG Pasuruan Wonorejo Kidul Dalem (20 Divisi Penugasan).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySelfServiceLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <Link2 size={15} />
            <span>Salin Link Input Mandiri</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F294A] hover:bg-slate-800 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Tambah Relawan</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold transition-colors cursor-pointer"
            title="Unduh Template Excel 4-Bagian Biodata Relawan"
          >
            <FileSpreadsheet size={14} className="text-emerald-600" />
            <span>Template Excel</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Upload size={14} />
            <span>Import Excel</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>Export Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setResetConfirmText('')
              setIsResetModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Reset Semua Data</span>
          </button>
        </div>
      </header>

      {/* 4 KARTU RINGKASAN KOMPAK */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 border-l-4 border-l-[#0F294A] rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
            <span>Total Relawan Terdaftar</span>
            <Users size={15} className="text-[#0F294A]" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 mt-1">
            {stats.total}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tersimpan di database cloud SPPG
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-emerald-600 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
            <span>Status Aktif vs Nonaktif</span>
            <UserCheck size={15} className="text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black font-mono text-emerald-700">
              {stats.aktif}
            </span>
            <span className="text-xs font-bold text-slate-500">
              Aktif · {stats.cutiOrNonaktif} Cuti/Nonaktif
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Keaktifan penugasan operasional
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-amber-500 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
            <span>Rekening BNI Lengkap</span>
            <CreditCard size={15} className="text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black font-mono text-amber-700">
              {stats.withBni}
            </span>
            <span className="text-xs font-bold text-slate-500">
              Lengkap · {stats.withoutBni} Belum Ada BNI
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Rekening penyaluran honor relawan
          </p>
        </div>

        <div className="bg-white border border-slate-200 border-l-4 border-l-sky-600 rounded-2xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wide">
            <span>Kelengkapan NIK &amp; KK Valid</span>
            <ShieldCheck size={15} className="text-sky-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black font-mono text-sky-700">
              {stats.validNikKk}
            </span>
            <span className="text-xs font-bold text-slate-500">
              dari {stats.total} (16 Digit)
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tervalidasi NIK &amp; Nomor KK 16 digit
          </p>
        </div>
      </section>

      {/* FILTER BAR & VIEW TOGGLE */}
      <section className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama relawan, NIK, No. KK, atau No. HP..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <select
            value={divisiFilter}
            onChange={(e) => setDivisiFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="ALL">Semua Divisi (20 Divisi)</option>
            {DIVISI_RELAWAN.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="ALL">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Cuti">Cuti</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
          <span className="text-xs font-semibold text-slate-500">
            Menampilkan <strong className="text-slate-800">{filteredList.length}</strong> data
          </span>
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? 'bg-white text-[#0F294A] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List size={14} />
              <span>Tabel ERP</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white text-[#0F294A] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid size={14} />
              <span>Kartu</span>
            </button>
          </div>
        </div>
      </section>

      {/* MAIN DATA VIEW (ERP TABLE DEFAULT OR CARD GRID) */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 size={26} className="animate-spin text-[#0F294A]" />
          <span className="text-sm font-semibold">Memuat database Relawan SPPG...</span>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <Users size={24} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-slate-900">
              {relawanList.length === 0
                ? 'Database Relawan Masih Kosong (0 Data)'
                : 'Tidak Ada Relawan yang Cocok dengan Filter'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {relawanList.length === 0
                ? 'Salin link Form Mandiri (/daftar-relawan) agar relawan mengisi biodata sendiri lewat HP, atau klik Tambah Relawan / Import Excel.'
                : 'Ubah kata kunci pencarian atau pilih filter divisi lain.'}
            </p>
          </div>
          {relawanList.length === 0 && (
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopySelfServiceLink}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                <Link2 size={14} />
                <span>Salin Link Form Mandiri Relawan</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F294A] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={14} />
                <span>Tambah Relawan Manual</span>
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-3 w-10 text-center">No</th>
                  <th className="py-3 px-3">Nama &amp; JK</th>
                  <th className="py-3 px-3">NIK &amp; No. KK</th>
                  <th className="py-3 px-3">Divisi Penugasan</th>
                  <th className="py-3 px-3">Kontak (HP / Email)</th>
                  <th className="py-3 px-3">Pendidikan</th>
                  <th className="py-3 px-3">Rekening BNI</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((item, idx) => {
                  const rec = normalizeRelawanRecord(item)
                  const st = normalizeStatusRelawan(rec.status_keaktifan)
                  const nikOk = /^\d{16}$/.test(rec.nik)
                  const kkOk = /^\d{16}$/.test(rec.no_kk)
                  return (
                    <tr key={item.id || `${rec.nik}-${idx}`} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          {rec.foto_url ? (
                            <img
                              src={rec.foto_url}
                              alt={rec.nama_lengkap}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 text-[#0F294A] font-extrabold text-xs flex items-center justify-center shrink-0">
                              {getRelawanInitials(rec.nama_lengkap)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900">{rec.nama_lengkap}</div>
                            <div className="text-[11px] text-slate-500">
                              {rec.jenis_kelamin || '-'} · Lahir {rec.tempat_lahir || '-'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-800 font-semibold">
                            NIK: {rec.nik || '-'}
                          </span>
                          <span
                            className={`text-[10px] font-sans font-bold px-1.5 py-0.2 rounded ${
                              nikOk
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {nikOk ? '✓' : '!'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          KK: {rec.no_kk || '-'}{' '}
                          {!kkOk && <span className="text-amber-600 font-sans">(Belum 16)</span>}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex px-2.5 py-1 rounded-lg bg-blue-50 text-[#0F294A] border border-blue-200 font-bold text-[11px]">
                          {rec.divisi_penugasan || '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-800">
                          {rec.no_hp || '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                          {rec.email || '-'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700">
                        {rec.pendidikan_terakhir || '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono">
                        {rec.no_rekening_bni ? (
                          <span className="font-bold text-slate-900">{rec.no_rekening_bni}</span>
                        ) : (
                          <span className="text-[11px] font-sans text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                            Belum Ada
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            st === 'Aktif'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : st === 'Cuti'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailItem(rec)}
                            title="Detail Lengkap A–D"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            title="Edit Biodata"
                            className="p-1.5 rounded-lg border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          {rec.no_hp && (
                            <a
                              href={getWaUrl(rec.no_hp)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Hubungi WhatsApp"
                              className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                            >
                              <MessageCircle size={14} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus"
                            className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filteredList.map((item, idx) => {
            const rec = normalizeRelawanRecord(item)
            const st = normalizeStatusRelawan(rec.status_keaktifan)
            return (
              <div
                key={item.id || `${rec.nik}-${idx}`}
                className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {rec.foto_url ? (
                        <img
                          src={rec.foto_url}
                          alt={rec.nama_lengkap}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-200 text-[#0F294A] font-extrabold text-base flex items-center justify-center shrink-0">
                          {getRelawanInitials(rec.nama_lengkap)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 truncate">
                          {rec.nama_lengkap}
                        </h3>
                        <span className="inline-flex mt-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#0F294A] border border-blue-200 text-[11px] font-bold">
                          {rec.divisi_penugasan}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border shrink-0 ${
                        st === 'Aktif'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : st === 'Cuti'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {st}
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 space-y-1 text-[11.5px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">NIK:</span>
                      <span className="font-mono font-bold text-slate-800">{rec.nik || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">No. KK:</span>
                      <span className="font-mono font-bold text-slate-800">{rec.no_kk || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">HP/WA:</span>
                      <span className="font-mono font-bold text-slate-800">{rec.no_hp || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Rekening BNI:</span>
                      <span className="font-mono font-bold text-slate-800">
                        {rec.no_rekening_bni || 'Belum diisi'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setDetailItem(rec)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                  >
                    <Eye size={13} />
                    <span>Detail Lengkap</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(item)}
                    className="p-2 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer"
                    title="Edit"
                  >
                    <Edit3 size={14} />
                  </button>
                  {rec.no_hp && (
                    <a
                      href={getWaUrl(rec.no_hp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      title="WhatsApp"
                    >
                      <MessageCircle size={14} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="p-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL TAMBAH / EDIT BIODATA RELAWAN (4 BAGIAN) */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-slate-50 border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  {editingItem ? 'Edit Biodata Relawan SPPG' : 'Tambah Relawan SPPG Baru'}
                </h2>
                <p className="text-xs text-slate-500">
                  Formulir resmi 4 bagian (Identitas, Kependudukan, Pendidikan, Kepegawaian).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              <RelawanBiodataForm
                value={formData}
                onChange={setFormData}
                onSubmit={handleSaveRelawanForm}
                submitting={formSubmitting}
                submitLabel={editingItem ? 'Simpan Perubahan' : 'Simpan Relawan'}
                editingId={editingItem?.id}
                mode="admin"
                onCancel={() => setIsFormModalOpen(false)}
                externalError={formError}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL LENGKAP BIODATA A-D */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50 shrink-0">
              <div className="flex items-center gap-3.5 min-w-0">
                {detailItem.foto_url ? (
                  <img
                    src={detailItem.foto_url}
                    alt={detailItem.nama_lengkap}
                    className="w-24 h-24 rounded-2xl object-cover shadow-sm border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-blue-50 border border-blue-200 text-[#0F294A] font-black text-2xl flex items-center justify-center shrink-0">
                    {getRelawanInitials(detailItem.nama_lengkap)}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                    {detailItem.nama_lengkap}
                  </h2>
                  <p className="text-xs text-blue-700 font-bold">
                    {detailItem.divisi_penugasan} · {normalizeStatusRelawan(detailItem.status_keaktifan)}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    NIK: {detailItem.nik || '-'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0 self-start"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h3 className="font-extrabold text-[#0F294A] border-b border-slate-100 pb-1.5">
                  A. Data Identitas Pribadi
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-slate-500 block">NIK (16 Digit)</span>
                    <span className="font-mono font-bold">{detailItem.nik || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Nomor Kartu Keluarga (No. KK)</span>
                    <span className="font-mono font-bold">{detailItem.no_kk || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Jenis Kelamin</span>
                    <span className="font-bold">{detailItem.jenis_kelamin || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Tempat &amp; Tanggal Lahir</span>
                    <span className="font-bold">
                      {detailItem.tempat_lahir || '-'}, {formatDateIndo(detailItem.tanggal_lahir)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Nama Ibu Kandung</span>
                    <span className="font-bold">{detailItem.nama_ibu_kandung || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">No. HP / WhatsApp &amp; Email</span>
                    <span className="font-mono font-bold block">{detailItem.no_hp || '-'}</span>
                    <span className="text-slate-500">{detailItem.email || '-'}</span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                <h3 className="font-extrabold text-emerald-700 border-b border-slate-100 pb-1.5">
                  B. Data Kependudukan
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block">Alamat Domisili Lengkap</span>
                    <span className="font-semibold text-slate-900">
                      {detailItem.alamat_domisili || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Kode Pos</span>
                    <span className="font-mono font-bold">{detailItem.kode_pos || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Status Perkawinan</span>
                    <span className="font-bold">{detailItem.status_perkawinan || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Golongan Darah</span>
                    <span className="font-bold">{detailItem.golongan_darah || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">NPWP</span>
                    <span className="font-mono font-bold">{detailItem.npwp || '-'}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <h3 className="font-extrabold text-amber-700 border-b border-slate-100 pb-1">
                    C. Data Pendidikan
                  </h3>
                  <div>
                    <span className="text-slate-500 block">Pendidikan Terakhir</span>
                    <span className="font-bold">{detailItem.pendidikan_terakhir || '-'}</span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <h3 className="font-extrabold text-blue-700 border-b border-slate-100 pb-1">
                    D. Data Kepegawaian
                  </h3>
                  <div>
                    <span className="text-slate-500 block">Mulai Bekerja</span>
                    <span className="font-bold">{formatDateIndo(detailItem.tanggal_mulai_bekerja)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">No. Rekening BNI</span>
                    <span className="font-mono font-bold">
                      {detailItem.no_rekening_bni || 'Belum dilengkapi'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IMPORT EXCEL PREVIEW */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Pratinjau Impor Excel Relawan SPPG
                </h2>
                <p className="text-xs text-slate-500">
                  {importRows.filter((r) => r.isValid).length} valid dari {importRows.length} baris.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-auto flex-1 p-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[10.5px] font-bold uppercase text-slate-600">
                    <th className="py-2 px-2">Baris</th>
                    <th className="py-2 px-2">Nama Lengkap</th>
                    <th className="py-2 px-2">NIK &amp; KK</th>
                    <th className="py-2 px-2">Divisi</th>
                    <th className="py-2 px-2">Status Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importRows.map((row) => (
                    <tr
                      key={row.rowNum}
                      className={row.isValid ? 'bg-white' : 'bg-rose-50/70'}
                    >
                      <td className="py-2 px-2 font-mono">{row.rowNum}</td>
                      <td className="py-2 px-2 font-bold">{row.biodata.nama_lengkap}</td>
                      <td className="py-2 px-2 font-mono text-[11px]">
                        NIK: {row.biodata.nik || '-'}
                        <br />
                        KK: {row.biodata.no_kk || '-'}
                      </td>
                      <td className="py-2 px-2">{row.biodata.divisi_penugasan}</td>
                      <td className="py-2 px-2">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 size={13} /> Valid
                          </span>
                        ) : (
                          <span className="text-rose-700 font-semibold flex items-start gap-1">
                            <AlertCircle size={13} className="shrink-0 mt-0.5" />
                            <span>{row.errors.join('; ')}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing || importRows.every((r) => !r.isValid)}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                <span>
                  Simpan {importRows.filter((r) => r.isValid).length} Data Valid
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS 1 DATA */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Hapus Data Relawan?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Anda akan menghapus data <strong>{deleteTarget.nama_lengkap}</strong> (NIK{' '}
                  <span className="font-mono">{deleteTarget.nik}</span>). Tindakan ini tidak
                  dapat dibatalkan.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
              >
                {deleting ? <Loader2 size={13} className="animate-spin" /> : null}
                <span>Hapus Permanen</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESET SEMUA DATA RELAWAN (ADMIN) */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Reset Semua Data Relawan?
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Tindakan ini akan menghapus <strong>seluruh baris data relawan</strong> di
                  database Supabase (<code className="font-mono">relawan_sppg</code>) menjadi{' '}
                  <strong>0 data</strong>. Ketik <strong className="text-rose-700">RESET</strong>{' '}
                  untuk konfirmasi.
                </p>
              </div>
            </div>
            <input
              type="text"
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder='Ketik "RESET"'
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={handleConfirmResetAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-45 text-white text-xs font-extrabold cursor-pointer"
              >
                {resetting ? <Loader2 size={13} className="animate-spin" /> : null}
                <span>Kosongkan Database (0 Data)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
