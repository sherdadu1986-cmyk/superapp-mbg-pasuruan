'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  PackageCheck,
  Plus,
  Trash2,
  FileSpreadsheet,
  Search,
  Calendar,
  Camera,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Cloud,
  HardDrive,
  Edit3,
  Eye,
  X,
  Loader2,
  RefreshCw,
  Truck
} from 'lucide-react'
import { showToast } from '@/components/toast'
import { supabase } from '@/lib/supabase'
import EditPenerimaanModal from '@/components/penerimaan-barang/EditPenerimaanModal'
import {
  PENERIMAAN_TABLE,
  KATEGORI_BARANG_OPTIONS,
  SATUAN_BARANG_OPTIONS,
  KONDISI_BARANG_OPTIONS,
  SARAN_BAHAN_CEPAT,
  SARAN_SUPPLIER_DEFAULT,
  getJakartaDateIso,
  getJakartaTimeHHmm,
  formatIndonesianDateHeader,
  parsePhotoUrls,
  generateKodeTransaksi,
  fetchPenerimaanBarang,
  saveBatchPenerimaanBarang,
  updatePenerimaanBarangRow,
  deletePenerimaanBarangRow,
  exportPenerimaanBarangExcel,
  type PenerimaanBarangRecord,
  type PenerimaanItemDraft,
  type PhotoProofItem
} from '@/lib/penerimaan-barang'

export const dynamic = 'force-dynamic'

function createEmptyItemRow(defaultKategori = KATEGORI_BARANG_OPTIONS[0]): PenerimaanItemDraft {
  return {
    tempId:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kategori: defaultKategori,
    nama_barang: '',
    jumlah: '',
    satuan: 'kg',
    kondisi: KONDISI_BARANG_OPTIONS[0]
  }
}

export default function PenerimaanBarangPage() {
  // ─── Archive & Cloud State ───────────────────────────────
  const [records, setRecords] = useState<PenerimaanBarangRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [cloudReady, setCloudReady] = useState(true)
  const [cloudError, setCloudError] = useState('')

  // ─── Multi-Item Intake Form State ────────────────────────
  const [tanggalTerima, setTanggalTerima] = useState<string>(() => getJakartaDateIso(0))
  const [waktuTerima, setWaktuTerima] = useState<string>(() => getJakartaTimeHHmm())
  const [supplier, setSupplier] = useState('')
  const [penerimaPic, setPenerimaPic] = useState('')
  const [catatan, setCatatan] = useState('')
  const [photos, setPhotos] = useState<PhotoProofItem[]>([])
  const [draftItems, setDraftItems] = useState<PenerimaanItemDraft[]>(() => [
    createEmptyItemRow()
  ])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // ─── Archive Filter State ────────────────────────────────
  const [dateFilterMode, setDateFilterMode] = useState<'today' | 'yesterday' | 'all' | 'custom'>('all')
  const [customDate, setCustomDate] = useState<string>(() => getJakartaDateIso(0))
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // ─── Edit & Lightbox Modals ──────────────────────────────
  const [editingRecord, setEditingRecord] = useState<PenerimaanBarangRecord | null>(null)
  const [lightboxPhotos, setLightboxPhotos] = useState<{
    urls: string[]
    title: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const loadArchive = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true)
    try {
      const res = await fetchPenerimaanBarang()
      setRecords(res.records)
      setCloudReady(res.cloudReady)
      setCloudError(res.cloudError || '')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadArchive()

    const channel = supabase
      .channel('penerimaan-barang-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: PENERIMAAN_TABLE },
        () => {
          loadArchive({ silent: true })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [loadArchive])

  // Cleanup object URLs for photo previews
  useEffect(() => {
    return () => {
      photos.forEach((p) => {
        if (p.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(p.previewUrl)
        }
      })
    }
  }, [photos])

  // ─── Dynamic Supplier Suggestions ────────────────────────
  const supplierSuggestions = useMemo(() => {
    const recent = records
      .map((r) => String(r.supplier || '').trim())
      .filter((s) => s && s !== '-')
    return Array.from(new Set([...recent.slice(0, 6), ...SARAN_SUPPLIER_DEFAULT])).slice(0, 6)
  }, [records])

  // ─── Multi-Row Intake Handlers ───────────────────────────
  const handleAddItemRow = () => {
    setDraftItems((prev) => [...prev, createEmptyItemRow()])
  }

  const handleRemoveItemRow = (tempId: string) => {
    setDraftItems((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.tempId !== tempId)))
  }

  const handleUpdateItemRow = (
    tempId: string,
    patch: Partial<PenerimaanItemDraft>
  ) => {
    setDraftItems((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r))
    )
  }

  const handleApplyQuickSuggestion = (
    tempId: string,
    sugg: (typeof SARAN_BAHAN_CEPAT)[number]
  ) => {
    handleUpdateItemRow(tempId, {
      kategori: sugg.kategori,
      nama_barang: sugg.nama_barang,
      satuan: sugg.satuan
    })
  }

  const handlePhotoFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])
    e.target.value = ''
    if (selectedFiles.length === 0) return

    setPhotos((prev) => {
      const remainingSlots = Math.max(0, 3 - prev.length)
      if (remainingSlots === 0) {
        showToast({
          type: 'warning',
          title: 'Maksimal 3 Foto',
          message: 'Hapus salah satu foto jika ingin mengganti bukti kedatangan.'
        })
        return prev
      }
      const toAdd = selectedFiles.slice(0, remainingSlots).map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file)
      }))
      return [...prev, ...toAdd]
    })
  }

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id)
      if (target?.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((p) => p.id !== id)
    })
  }

  const handleSubmitBatch = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!supplier.trim()) {
      showToast({
        type: 'warning',
        title: 'Supplier Wajib Diisi',
        message: 'Isi nama supplier / pemasok terlebih dahulu.'
      })
      return
    }
    if (!penerimaPic.trim()) {
      showToast({
        type: 'warning',
        title: 'PIC Penerima Wajib Diisi',
        message: 'Isi nama petugas penerima yang mengecek barang.'
      })
      return
    }

    const validItems = draftItems.map((row) => ({
      ...row,
      numericJumlah: parseFloat(row.jumlah)
    }))

    for (let i = 0; i < validItems.length; i++) {
      const it = validItems[i]
      if (!it.nama_barang.trim()) {
        showToast({
          type: 'warning',
          title: `Baris #${i + 1} Belum Lengkap`,
          message: 'Nama bahan wajib diisi pada setiap baris.'
        })
        return
      }
      if (Number.isNaN(it.numericJumlah) || it.numericJumlah <= 0) {
        showToast({
          type: 'warning',
          title: `Jumlah Baris #${i + 1} Tidak Valid`,
          message: 'Masukkan jumlah/berat lebih dari 0.'
        })
        return
      }
    }

    setIsSubmitting(true)
    try {
      const cleanDate = tanggalTerima || getJakartaDateIso(0)
      const cleanTime = waktuTerima || getJakartaTimeHHmm()
      const kodeTransaksi = generateKodeTransaksi(cleanDate, records)

      const res = await saveBatchPenerimaanBarang({
        tanggal_terima: cleanDate,
        waktu_terima: cleanTime,
        kode_transaksi: kodeTransaksi,
        supplier: supplier.trim(),
        penerima_pic: penerimaPic.trim(),
        catatan: catatan.trim(),
        photos: photos.map((p) => p.file),
        items: validItems.map((it) => ({
          kategori: it.kategori,
          nama_barang: it.nama_barang.trim().toUpperCase(),
          jumlah: it.numericJumlah,
          satuan: it.satuan,
          kondisi: it.kondisi
        }))
      })

      await loadArchive({ silent: true })

      // Reset dynamic item rows & photos while keeping PIC convenience
      setDraftItems([createEmptyItemRow()])
      photos.forEach((p) => {
        if (p.previewUrl.startsWith('blob:')) URL.revokeObjectURL(p.previewUrl)
      })
      setPhotos([])
      setCatatan('')
      setWaktuTerima(getJakartaTimeHHmm())

      if (res.warningMessage) {
        showToast({
          type: 'warning',
          title: `${res.records.length} Item Disimpan (${kodeTransaksi})`,
          message: res.warningMessage
        })
      } else {
        showToast({
          type: 'success',
          title: 'Tersimpan ke Arsip Harian!',
          message: `${res.records.length} bahan masuk (${kodeTransaksi}) dari ${supplier.trim()} berhasil dicatat.`
        })
      }
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Menyimpan Penerimaan Barang',
        message: err?.message || 'Terjadi kesalahan saat menyimpan data.'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  // ─── Edit & Delete Handlers ──────────────────────────────
  const handleSaveEditModal = async (
    record: PenerimaanBarangRecord,
    patch: {
      tanggal_terima: string
      waktu_terima: string
      supplier: string
      penerima_pic: string
      kategori: string
      nama_barang: string
      jumlah: number
      satuan: string
      kondisi: string
      catatan: string
    }
  ) => {
    try {
      await updatePenerimaanBarangRow(record, patch)
      await loadArchive({ silent: true })
      showToast({
        type: 'success',
        title: 'Data Diperbarui',
        message: `${patch.nama_barang} berhasil diperbarui.`
      })
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Memperbarui Data',
        message: err?.message || 'Coba ulangi kembali.'
      })
    }
  }

  const handleDeleteRecord = async (record: PenerimaanBarangRecord) => {
    if (!confirm(`Hapus catatan "${record.nama_barang}" (${record.kode_transaksi})?`)) return
    const ok = await deletePenerimaanBarangRow(record)
    if (ok) {
      await loadArchive({ silent: true })
      showToast('Data penerimaan barang dihapus.', 'success')
    } else {
      showToast({
        type: 'error',
        title: 'Gagal Menghapus',
        message: 'Tidak dapat menghapus data dari database.'
      })
    }
  }

  // ─── Filtering, Daily KPI Cards & Date Grouping ──────────
  const todayIso = getJakartaDateIso(0)
  const yesterdayIso = getJakartaDateIso(-1)

  const activeTargetDate =
    dateFilterMode === 'today'
      ? todayIso
      : dateFilterMode === 'yesterday'
        ? yesterdayIso
        : dateFilterMode === 'custom'
          ? customDate
          : null

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return records.filter((r) => {
      if (activeTargetDate && r.tanggal_terima !== activeTargetDate) {
        return false
      }
      if (categoryFilter !== 'ALL' && r.kategori !== categoryFilter) {
        return false
      }
      if (q) {
        return (
          r.nama_barang.toLowerCase().includes(q) ||
          r.supplier.toLowerCase().includes(q) ||
          r.kode_transaksi.toLowerCase().includes(q) ||
          r.penerima_pic.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [records, activeTargetDate, categoryFilter, searchQuery])

  // Daily KPI metrics (uses activeTargetDate if chosen, otherwise Today)
  const summaryStats = useMemo(() => {
    const refDate = activeTargetDate || todayIso
    const baseSet = activeTargetDate
      ? filteredRecords
      : records.filter((r) => r.tanggal_terima === refDate)

    const supplierSet = new Set(
      baseSet.map((r) => String(r.supplier || '').trim().toUpperCase()).filter(Boolean)
    )
    const layakCount = baseSet.filter((r) => r.kondisi === 'Layak / Segar').length
    const returSortirCount = baseSet.filter((r) => r.kondisi !== 'Layak / Segar').length

    return {
      labelSuffix:
        dateFilterMode === 'yesterday'
          ? 'Kemarin'
          : dateFilterMode === 'custom'
            ? customDate
            : 'Hari Ini',
      totalItems: baseSet.length,
      supplierCount: supplierSet.size,
      layakCount,
      returSortirCount
    }
  }, [records, filteredRecords, activeTargetDate, todayIso, dateFilterMode, customDate])

  // Group filtered records by `tanggal_terima` descending
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, PenerimaanBarangRecord[]>()
    for (const r of filteredRecords) {
      const dateKey = r.tanggal_terima || 'Tanpa Tanggal'
      if (!groups.has(dateKey)) groups.set(dateKey, [])
      groups.get(dateKey)!.push(r)
    }

    return Array.from(groups.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([dateKey, items]) => ({
        dateKey,
        formattedHeader: formatIndonesianDateHeader(dateKey),
        items
      }))
  }, [filteredRecords])

  const handleExportExcel = () => {
    if (filteredRecords.length === 0) {
      showToast({
        type: 'warning',
        title: 'Tidak Ada Data',
        message: 'Belum ada baris barang masuk sesuai filter untuk diekspor.'
      })
      return
    }
    const tag = activeTargetDate || 'Semua_Tanggal'
    const filename = exportPenerimaanBarangExcel(filteredRecords, tag)
    showToast({
      type: 'success',
      title: 'Rekap Excel Diunduh!',
      message: `${filteredRecords.length} baris diekspor ke ${filename}.`
    })
  }

  const renderKondisiBadge = (kondisi: string) => {
    if (kondisi === 'Layak / Segar') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 size={11} />
          <span>Layak / Segar</span>
        </span>
      )
    }
    if (kondisi.includes('Kurang Segar') || kondisi.includes('Sortir')) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
          <AlertTriangle size={11} />
          <span>{kondisi}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
        <XCircle size={11} />
        <span>{kondisi}</span>
      </span>
    )
  }

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-5 pb-16 text-slate-800">
      {/* 1. Institutional Header & Export Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <PackageCheck size={22} className="text-blue-600 shrink-0" />
              <span>Penerimaan Barang Harian</span>
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                cloudReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {cloudReady ? <Cloud size={12} /> : <HardDrive size={12} />}
              <span>{cloudReady ? 'Cloud Supabase Aktif' : 'Mode Penyimpanan Lokal'}</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan, pengecekan kualitas, dan arsip harian bahan baku masuk gudang/dapur SPPG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadArchive()}
            title="Muat ulang arsip"
            className="h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <FileSpreadsheet size={15} />
            <span>Ekspor Rekap Barang Masuk (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* Warning banner if SQL migration hasn't been executed yet */}
      {!cloudReady && cloudError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-bold">Mode Fallback Lokal Aktif</p>
            <p className="text-[11px]">
              Tabel/Storage Supabase belum siap ({cloudError}). Jalankan{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">
                supabase/migration_penerimaan_barang.sql
              </code>{' '}
              di Supabase SQL Editor agar arsip tersinkron ke seluruh perangkat.
            </p>
          </div>
        </div>
      )}

      {/* 2. Form Input Penerimaan Barang Harian (Multi-Item Cepat) */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Catat Kedatangan Bahan Baku (Multi-Item)
            </h2>
            <p className="text-[11px] text-slate-500">
              Input satu kedatangan supplier untuk banyak bahan sekaligus dalam satu klik simpan.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold">
            {draftItems.length} Baris Bahan
          </span>
        </div>

        <form onSubmit={handleSubmitBatch} className="p-4 sm:p-5 space-y-5">
          {/* Header Kedatangan */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Penerimaan *
              </label>
              <input
                type="date"
                required
                value={tanggalTerima}
                onChange={(e) => setTanggalTerima(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Terima *
              </label>
              <input
                type="time"
                required
                value={waktuTerima}
                onChange={(e) => setWaktuTerima(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-mono font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Supplier / Pemasok *
              </label>
              <input
                type="text"
                required
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Contoh: Pasar Induk Wonorejo / CV Berkah"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              <div className="flex flex-wrap items-center gap-1">
                {supplierSuggestions.map((sup) => (
                  <button
                    key={sup}
                    type="button"
                    onClick={() => setSupplier(sup)}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 text-[10.5px] font-medium transition cursor-pointer"
                  >
                    + {sup}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Petugas Penerima / PIC *
              </label>
              <input
                type="text"
                required
                value={penerimaPic}
                onChange={(e) => setPenerimaPic(e.target.value)}
                placeholder="Nama petugas gudang/dapur"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Catatan & Foto Bukti Fisik (Opsional, maks 3 foto) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 pt-1">
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Kedatangan (Opsional)
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Misal: Mobil box datang tepat waktu, kondisi es terjaga"
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-6 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Foto Bukti Barang / Nota Timbangan (Opsional, Maks. 3 Foto)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoFilesSelected}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoFilesSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={photos.length >= 3}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera size={14} className="text-blue-600" />
                  <span>Kamera</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={photos.length >= 3}
                  className="h-10 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload size={14} className="text-slate-600" />
                  <span>Pilih Foto ({photos.length}/3)</span>
                </button>

                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="relative w-10 h-10 rounded-lg border border-slate-300 overflow-hidden shrink-0"
                  >
                    <img
                      src={p.previewUrl}
                      alt="Bukti foto"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(p.id)}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Hapus foto"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Daftar Rincian Bahan Masuk (Dynamic Multi-Row) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                Daftar Rincian Bahan Masuk
              </h3>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>+ Tambah Baris Bahan</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {draftItems.map((row, idx) => (
                <div
                  key={row.tempId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold tabular-nums">
                        #{idx + 1}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        Saran Cepat:
                      </span>
                      {SARAN_BAHAN_CEPAT.map((s) => (
                        <button
                          key={s.chip}
                          type="button"
                          onClick={() => handleApplyQuickSuggestion(row.tempId, s)}
                          className="px-2 py-0.5 rounded-md bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-[11px] font-medium transition cursor-pointer"
                        >
                          {s.chip}
                        </button>
                      ))}
                    </div>

                    {draftItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItemRow(row.tempId)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Hapus baris ini"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kategori *
                      </label>
                      <select
                        value={row.kategori}
                        onChange={(e) =>
                          handleUpdateItemRow(row.tempId, { kategori: e.target.value })
                        }
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                      >
                        {KATEGORI_BARANG_OPTIONS.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="lg:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Nama Bahan *
                      </label>
                      <input
                        type="text"
                        required
                        value={row.nama_barang}
                        onChange={(e) =>
                          handleUpdateItemRow(row.tempId, {
                            nama_barang: e.target.value.toUpperCase()
                          })
                        }
                        placeholder="Contoh: DAGING AYAM SEGAR"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold uppercase text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 lg:col-span-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Jumlah *
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          inputMode="decimal"
                          value={row.jumlah}
                          onChange={(e) =>
                            handleUpdateItemRow(row.tempId, { jumlah: e.target.value })
                          }
                          placeholder="25.5"
                          className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-semibold text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Satuan *
                        </label>
                        <select
                          value={row.satuan}
                          onChange={(e) =>
                            handleUpdateItemRow(row.tempId, { satuan: e.target.value })
                          }
                          className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                        >
                          {SATUAN_BARANG_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Kondisi Kualitas *
                      </label>
                      <select
                        value={row.kondisi}
                        onChange={(e) =>
                          handleUpdateItemRow(row.tempId, { kondisi: e.target.value })
                        }
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-900"
                      >
                        {KONDISI_BARANG_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleAddItemRow}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Tambah Baris Bahan</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Menyimpan Arsip...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>Simpan ke Arsip Harian ({draftItems.length} Item)</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* 3. Kartu Ringkasan Harian */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
          <p className="text-[11px] font-medium text-slate-500">
            Total Item Masuk ({summaryStats.labelSuffix})
          </p>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summaryStats.totalItems}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">Jumlah Supplier</p>
            <Truck size={14} className="text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summaryStats.supplierCount}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-emerald-800">
            Status Layak / Segar
          </p>
          <p className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {summaryStats.layakCount}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 shadow-2xs">
          <p className="text-[11px] font-semibold text-amber-800">
            Item Retur / Sortir
          </p>
          <p className="text-2xl font-bold text-amber-800 tabular-nums mt-1">
            {summaryStats.returSortirCount}
          </p>
        </div>
      </section>

      {/* 4. Filter Bar & Arsip Harian Grouped by Date */}
      <section className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Date Filter Pills + Picker */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDateFilterMode('today')}
              className={`h-9 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dateFilterMode === 'today'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setDateFilterMode('yesterday')}
              className={`h-9 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dateFilterMode === 'yesterday'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Kemarin
            </button>
            <button
              type="button"
              onClick={() => setDateFilterMode('all')}
              className={`h-9 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                dateFilterMode === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Semua Tanggal
            </button>

            <div className="relative flex items-center">
              <Calendar
                size={13}
                className="absolute left-2.5 text-slate-400 pointer-events-none"
              />
              <input
                type="date"
                value={dateFilterMode === 'custom' ? customDate : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    setCustomDate(e.target.value)
                    setDateFilterMode('custom')
                  } else {
                    setDateFilterMode('all')
                  }
                }}
                aria-label="Pilih Tanggal Spesifik"
                className="h-9 pl-8 pr-2.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              />
            </div>
          </div>

          {/* Category Filter + Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800"
            >
              <option value="ALL">Semua Kategori Bahan</option>
              {KATEGORI_BARANG_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama barang / supplier..."
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-800"
              />
            </div>
          </div>
        </div>

        {/* Grouped ERP Tables by Date */}
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 py-14 text-center space-y-2">
            <Loader2 size={24} className="mx-auto text-blue-600 animate-spin" />
            <p className="text-xs font-medium text-slate-500">
              Memuat arsip penerimaan barang harian...
            </p>
          </div>
        ) : groupedByDate.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 py-12 px-4 text-center space-y-2">
            <PackageCheck size={32} className="mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-800">
              Belum ada data barang masuk pada filter ini
            </p>
            <p className="text-xs text-slate-500">
              Isi form di atas dan klik <strong>Simpan ke Arsip Harian</strong> untuk mencatat penerimaan bahan baru.
            </p>
          </div>
        ) : (
          groupedByDate.map((group) => (
            <div
              key={group.dateKey}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden"
            >
              {/* Date Group Header */}
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-100/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar size={15} className="text-blue-700" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {group.formattedHeader} — {group.items.length} Item Masuk
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  {group.items.filter((i) => i.kondisi === 'Layak / Segar').length} Layak ·{' '}
                  {group.items.filter((i) => i.kondisi !== 'Layak / Segar').length} Sortir/Retur
                </span>
              </div>

              {/* 11-Column Structured ERP Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                      <th className="py-2.5 px-3 text-center w-10">No</th>
                      <th className="py-2.5 px-3">Jam</th>
                      <th className="py-2.5 px-3">Kode</th>
                      <th className="py-2.5 px-3">Kategori</th>
                      <th className="py-2.5 px-3 min-w-[180px]">Nama Barang</th>
                      <th className="py-2.5 px-3 text-right">Jumlah &amp; Satuan</th>
                      <th className="py-2.5 px-3 min-w-[150px]">Supplier</th>
                      <th className="py-2.5 px-3">Kondisi</th>
                      <th className="py-2.5 px-3">PIC Penerima</th>
                      <th className="py-2.5 px-3 text-center">Bukti Foto</th>
                      <th className="py-2.5 px-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {group.items.map((row, idx) => {
                      const photoUrls = parsePhotoUrls(row.foto_bukti_url)
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                            {row.waktu_terima}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                            {row.kode_transaksi}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-600">
                            {row.kategori}
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-bold text-slate-900">{row.nama_barang}</p>
                            {row.catatan && (
                              <p className="text-[10.5px] text-slate-500 mt-0.5 line-clamp-1">
                                {row.catatan}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                            {Number(row.jumlah).toLocaleString('id-ID')} {row.satuan}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 font-medium">
                            {row.supplier}
                          </td>
                          <td className="py-2.5 px-3">{renderKondisiBadge(row.kondisi)}</td>
                          <td className="py-2.5 px-3 text-slate-700">{row.penerima_pic}</td>
                          <td className="py-2.5 px-3 text-center">
                            {photoUrls.length === 0 ? (
                              <span className="text-[11px] text-slate-400">—</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setLightboxPhotos({
                                    urls: photoUrls,
                                    title: `${row.nama_barang} (${row.kode_transaksi})`
                                  })
                                }
                                className="inline-flex items-center gap-1 p-1 rounded-lg border border-slate-200 hover:border-blue-400 bg-white transition cursor-pointer"
                                title="Klik untuk perbesar foto bukti"
                              >
                                <img
                                  src={photoUrls[0]}
                                  alt={row.nama_barang}
                                  className="w-7 h-7 rounded object-cover"
                                />
                                {photoUrls.length > 1 && (
                                  <span className="text-[10px] font-bold text-blue-700 pr-1">
                                    +{photoUrls.length - 1}
                                  </span>
                                )}
                                <Eye size={12} className="text-slate-400 pr-0.5" />
                              </button>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingRecord(row)}
                                title="Edit item"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRecord(row)}
                                title="Hapus item"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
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
          ))
        )}
      </section>

      {/* Edit Modal */}
      <EditPenerimaanModal
        record={editingRecord}
        onClose={() => setEditingRecord(null)}
        onSave={handleSaveEditModal}
      />

      {/* Lightbox Zoom Modal for Proof Photos */}
      {lightboxPhotos && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxPhotos(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Perbesar Foto Bukti Penerimaan"
        >
          <div
            className="w-full max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                Bukti Foto · {lightboxPhotos.title}
              </h3>
              <button
                type="button"
                onClick={() => setLightboxPhotos(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 max-h-[80vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50">
              {lightboxPhotos.urls.map((url, idx) => (
                <a
                  key={idx}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-xl overflow-hidden border border-slate-200 bg-white"
                >
                  <img
                    src={url}
                    alt={`Bukti ${idx + 1}`}
                    className="w-full max-h-[60vh] object-contain"
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
