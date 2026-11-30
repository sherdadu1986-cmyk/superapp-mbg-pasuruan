'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  ShieldCheck,
  MapPin,
  Lock,
  HeartPulse,
  Baby,
  Smile,
  Plus,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileSpreadsheet,
  Save
} from 'lucide-react'
import { showToast } from '@/components/toast'
import { fetchKelompokPenerimaManfaatList } from '@/lib/data-helpers'
import { type Bnba3BFieldKey } from '@/lib/bnba3bValidator'
import {
  type KaderSubKategoriKey,
  type KaderDraftRow,
  IDENTITY_TYPE_OPTIONS,
  PRESET_DUSUN_POSYANDU,
  getDraftStorageKey,
  createEmptyKaderRow,
  validateKaderRows,
  parseRawKaderExcelFile,
  exportKaderExcelSiapMaster
} from '@/lib/kader3b'

export const dynamic = 'force-dynamic'

const SUB_KATEGORI_CARDS: Array<{
  key: KaderSubKategoriKey
  title: string
  shortTitle: string
  description: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  accentRing: string
  accentBg: string
  iconBg: string
  iconColor: string
}> = [
  {
    key: 'POS - Ibu Hamil',
    title: 'Ibu Hamil',
    shortTitle: 'Ibu Hamil',
    description: 'Data ibu hamil & tanggal HPHT (maks. 11 bln)',
    icon: HeartPulse,
    accentRing: 'border-rose-600 ring-rose-600/15',
    accentBg: 'bg-rose-50/80',
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-700'
  },
  {
    key: 'POS - Ibu Menyusui',
    title: 'Ibu Menyusui',
    shortTitle: 'Ibu Menyusui',
    description: 'Data ibu menyusui beserta NIK & tgl lahir anak (6–24 bln)',
    icon: Baby,
    accentRing: 'border-amber-600 ring-amber-600/15',
    accentBg: 'bg-amber-50/80',
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700'
  },
  {
    key: 'POS - Balita',
    title: 'Balita',
    shortTitle: 'Balita',
    description: 'Anak usia 6–59 bulan beserta data & NIK ibu',
    icon: Smile,
    accentRing: 'border-blue-600 ring-blue-600/15',
    accentBg: 'bg-blue-50/80',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-700'
  }
]

const ACTIVE_PREFS_KEY = 'sppg_kader3b_last_selection_v1'

export default function PortalKader3BPage() {
  // ─── Stepper Selection State ─────────────────────────────
  const [dusunOptions, setDusunOptions] = useState<string[]>(PRESET_DUSUN_POSYANDU)
  const [selectedDusun, setSelectedDusun] = useState<string>(PRESET_DUSUN_POSYANDU[0])
  const [isCustomDusunMode, setIsCustomDusunMode] = useState<boolean>(false)
  const [customDusunInput, setCustomDusunInput] = useState<string>('')
  const [activeSubKat, setActiveSubKat] = useState<KaderSubKategoriKey>('POS - Balita')

  // ─── Draft Rows & UI Filters ─────────────────────────────
  const [rows, setRows] = useState<KaderDraftRow[]>([])
  const [hasLoadedDraft, setHasLoadedDraft] = useState<boolean>(false)
  const [lastSavedText, setLastSavedText] = useState<string>('')
  const [rowFilter, setRowFilter] = useState<'all' | 'valid' | 'invalid'>('all')
  const [isImportingExcel, setIsImportingExcel] = useState<boolean>(false)
  const [isClientMounted, setIsClientMounted] = useState<boolean>(false)
  const [subKatStatsRefreshTick, setSubKatStatsRefreshTick] = useState<number>(0)

  const excelInputRef = useRef<HTMLInputElement>(null)

  const effectiveDusun = isCustomDusunMode
    ? customDusunInput.trim() || 'Posyandu Custom'
    : selectedDusun

  // ─── Load Posyandu / Dusun List from Master Reference (Read-Only)
  useEffect(() => {
    setIsClientMounted(true)
    try {
      const savedPrefsRaw = localStorage.getItem(ACTIVE_PREFS_KEY)
      if (savedPrefsRaw) {
        const parsed = JSON.parse(savedPrefsRaw)
        if (parsed?.dusun) setSelectedDusun(String(parsed.dusun))
        if (
          parsed?.subKat === 'POS - Ibu Hamil' ||
          parsed?.subKat === 'POS - Ibu Menyusui' ||
          parsed?.subKat === 'POS - Balita'
        ) {
          setActiveSubKat(parsed.subKat)
        }
      }
    } catch {}

    fetchKelompokPenerimaManfaatList()
      .then((list) => {
        const posyanduNames = (list || [])
          .filter((item) => {
            const kat = String(item.kategori || '').toUpperCase()
            const nm = String(item.nama || '').toUpperCase()
            return (
              kat.includes('POSYANDU') ||
              kat.includes('3B') ||
              nm.includes('POSYANDU') ||
              nm.includes('DUSUN')
            )
          })
          .map((item) => String(item.nama || '').trim())
          .filter(Boolean)

        const merged = Array.from(new Set([...PRESET_DUSUN_POSYANDU, ...posyanduNames]))
        setDusunOptions(merged)
      })
      .catch(() => {})
  }, [])

  // Save last selection preference
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        ACTIVE_PREFS_KEY,
        JSON.stringify({ dusun: effectiveDusun, subKat: activeSubKat })
      )
    } catch {}
  }, [effectiveDusun, activeSubKat])

  // ─── Load Draft From localStorage Whenever Dusun + SubKategori Changes
  useEffect(() => {
    if (typeof window === 'undefined') return
    setHasLoadedDraft(false)
    const key = getDraftStorageKey(effectiveDusun, activeSubKat)
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          setRows(parsed)
          setHasLoadedDraft(true)
          setLastSavedText('Draft lokal dimuat')
          return
        }
      }
    } catch {}

    // Initialize clean first empty row when visiting a fresh Dusun + SubKategori
    setRows([createEmptyKaderRow(activeSubKat)])
    setHasLoadedDraft(true)
    setLastSavedText('Draft baru siap diisi')
  }, [effectiveDusun, activeSubKat])

  // ─── Auto-Save Draft to localStorage ─────────────────────
  useEffect(() => {
    if (!hasLoadedDraft || typeof window === 'undefined') return
    const key = getDraftStorageKey(effectiveDusun, activeSubKat)
    try {
      localStorage.setItem(key, JSON.stringify(rows))
      const nowJam = new Date().toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
      setLastSavedText(`Tersimpan otomatis ${nowJam} WIB`)
      setSubKatStatsRefreshTick((t) => t + 1)
    } catch (err) {
      console.warn('Gagal simpan draft localStorage:', err)
    }
  }, [rows, hasLoadedDraft, effectiveDusun, activeSubKat])

  // ─── Live Validation Engine Across All Rows ──────────────
  const validatedRows = useMemo(
    () => validateKaderRows(rows, activeSubKat),
    [rows, activeSubKat]
  )

  const validRows = useMemo(
    () => validatedRows.filter((v) => v.validation.isValid),
    [validatedRows]
  )
  const invalidRows = useMemo(
    () => validatedRows.filter((v) => !v.validation.isValid),
    [validatedRows]
  )

  const filteredValidatedRows = useMemo(() => {
    if (rowFilter === 'valid') return validRows
    if (rowFilter === 'invalid') return invalidRows
    return validatedRows
  }, [validatedRows, validRows, invalidRows, rowFilter])

  // Live summary counts per Sub-Kategori card for the current Dusun
  const subKategoriCounts = useMemo(() => {
    const map: Record<KaderSubKategoriKey, { total: number; valid: number; invalid: number }> = {
      'POS - Ibu Hamil': { total: 0, valid: 0, invalid: 0 },
      'POS - Ibu Menyusui': { total: 0, valid: 0, invalid: 0 },
      'POS - Balita': { total: 0, valid: 0, invalid: 0 }
    }

    if (!isClientMounted || typeof window === 'undefined') return map

    for (const card of SUB_KATEGORI_CARDS) {
      if (card.key === activeSubKat) {
        map[card.key] = {
          total: validatedRows.length,
          valid: validRows.length,
          invalid: invalidRows.length
        }
      } else {
        try {
          const raw = localStorage.getItem(getDraftStorageKey(effectiveDusun, card.key))
          if (raw) {
            const parsed: KaderDraftRow[] = JSON.parse(raw)
            if (Array.isArray(parsed) && parsed.length > 0) {
              const checked = validateKaderRows(parsed, card.key)
              const valCount = checked.filter((r) => r.validation.isValid).length
              map[card.key] = {
                total: checked.length,
                valid: valCount,
                invalid: checked.length - valCount
              }
            }
          }
        } catch {}
      }
    }
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClientMounted, activeSubKat, effectiveDusun, validatedRows, validRows.length, invalidRows.length, subKatStatsRefreshTick])

  // ─── Row CRUD Handlers ───────────────────────────────────
  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyKaderRow(activeSubKat)])
    if (rowFilter === 'valid') setRowFilter('all')
  }

  const handleUpdateCell = useCallback(
    (rowId: string, patch: Partial<KaderDraftRow>) => {
      setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)))
    },
    []
  )

  const handleDeleteRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId))
  }

  const handleClearDraft = () => {
    if (rows.length === 0) return
    if (
      !confirm(
        `Kosongkan semua ${rows.length} baris draft untuk ${effectiveDusun} (${activeSubKat.replace('POS - ', '')})?`
      )
    ) {
      return
    }
    setRows([createEmptyKaderRow(activeSubKat)])
    setRowFilter('all')
    showToast('Draft berhasil dikosongkan.', 'success')
  }

  // ─── Raw Kader Excel Import ──────────────────────────────
  const handleImportKaderExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setIsImportingExcel(true)
    try {
      const result = await parseRawKaderExcelFile(file, activeSubKat)
      if (result.rows.length === 0) {
        showToast({
          type: 'warning',
          title: 'Data Tidak Ditemukan',
          message: 'Pastikan file Excel memiliki kolom Nama / NIK / Tanggal Lahir.'
        })
        return
      }

      // Replace if existing table only has 1 untouched blank row, otherwise append cleanly
      const hasOnlyBlankRow =
        rows.length === 1 &&
        !rows[0].nama_lengkap.trim() &&
        !rows[0].identity_code.trim() &&
        !rows[0].tanggal_lahir

      const nextRows = hasOnlyBlankRow ? result.rows : [...rows, ...result.rows]
      setRows(nextRows)
      setRowFilter('all')

      const audited = validateKaderRows(nextRows, activeSubKat)
      const inv = audited.filter((r) => !r.validation.isValid).length
      const val = audited.length - inv

      showToast({
        type: inv > 0 ? 'warning' : 'success',
        title: `Impor ${result.rows.length} Baris Selesai`,
        message:
          inv > 0
            ? `${val} valid, ${inv} baris perlu diperbaiki (ditandai merah).`
            : `Seluruh ${val} baris valid 100% dan siap ekspor Master!`
      })
    } catch (err: any) {
      console.error('Import Excel Kader error:', err)
      showToast({
        type: 'error',
        title: 'Gagal Membaca File Excel',
        message: err?.message || 'Periksa format file .xlsx/.xls/.csv Anda.'
      })
    } finally {
      setIsImportingExcel(false)
    }
  }

  // ─── Export Clean Master System .xlsx ────────────────────
  const handleExportSiapMaster = () => {
    if (validRows.length === 0) {
      showToast({
        type: 'warning',
        title: 'Belum Ada Baris Valid',
        message: 'Perbaiki minimal 1 baris hingga berstatus Valid 100% sebelum mengunduh Excel Siap Master.'
      })
      return
    }

    const filename = exportKaderExcelSiapMaster(
      validRows.map((v) => v.row),
      activeSubKat,
      effectiveDusun
    )

    showToast({
      type: 'success',
      title: 'Excel Siap Master Diunduh!',
      message:
        invalidRows.length > 0
          ? `${validRows.length} data valid diekspor ke ${filename} (${invalidRows.length} baris bermasalah dilewati).`
          : `${validRows.length} data valid 100% diekspor ke ${filename}.`
    })
  }

  // ─── Cell Input Styling Helper ───────────────────────────
  const getCellInputClass = (
    field: Bnba3BFieldKey,
    fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
    fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>,
    extra = ''
  ) => {
    const base =
      'w-full h-9 px-2.5 rounded-lg border text-xs transition focus:outline-none focus:ring-2'
    if (fieldErrors[field] && fieldErrors[field]!.length > 0) {
      return `${base} bg-white border-rose-500 text-slate-900 focus:border-rose-600 focus:ring-rose-500/20 ${extra}`
    }
    if (fieldWarnings[field] && fieldWarnings[field]!.length > 0) {
      return `${base} bg-white border-amber-400 text-slate-900 focus:border-amber-500 focus:ring-amber-500/20 ${extra}`
    }
    return `${base} bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-blue-600/15 ${extra}`
  }

  const renderFieldError = (
    field: Bnba3BFieldKey,
    fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
    fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>
  ) => {
    const errs = fieldErrors[field]
    if (errs && errs.length > 0) {
      return (
        <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight whitespace-normal">
          {errs[0]}
        </p>
      )
    }
    const warns = fieldWarnings[field]
    if (warns && warns.length > 0) {
      return (
        <p className="mt-1 text-[10.5px] font-medium text-amber-700 leading-tight whitespace-normal">
          ⚠ {warns[0]}
        </p>
      )
    }
    return null
  }

  const isBumil = activeSubKat === 'POS - Ibu Hamil'
  const isBusui = activeSubKat === 'POS - Ibu Menyusui'
  const isBalita = activeSubKat === 'POS - Balita'

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 pb-14">
      {/* ─── TOP HEADER ──────────────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
              <ShieldCheck size={13} className="text-amber-700" />
              <span>Pra-Verifikasi Mandiri Kader Posyandu (Draft Offline/Lokal)</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Portal Kader 3B — Cek NIK &amp; Tanggal Lahir Sebelum Masuk Master
            </h1>
            <p className="text-xs md:text-sm text-slate-600 max-w-3xl">
              Data yang diisi di halaman ini tersimpan otomatis sebagai draft di perangkat kader (belum langsung mengubah database Master SPPG). Setelah seluruh baris bertanda hijau, unduh file Excel bersih untuk diserahkan ke Admin SPPG.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600">
              <Save size={14} className="text-emerald-600" />
              <span>{lastSavedText || 'Draft otomatis aktif'}</span>
            </span>
          </div>
        </div>
      </section>

      {/* ─── 2. NAVIGASI BERTINGKAT (3 PILIHAN BERURUTAN) ──────── */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 md:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Langkah A: Pilih Dusun / Posyandu */}
          <div className="md:col-span-7 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <span>Pilih Dusun / Posyandu</span>
              </label>
              <button
                type="button"
                onClick={() => setIsCustomDusunMode((v) => !v)}
                className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {isCustomDusunMode ? 'Pilih dari Daftar' : '+ Ketik Nama Lain'}
              </button>
            </div>

            {!isCustomDusunMode ? (
              <div className="relative">
                <MapPin
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <select
                  value={selectedDusun}
                  onChange={(e) => setSelectedDusun(e.target.value)}
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {dusunOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="relative">
                <MapPin
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={customDusunInput}
                  onChange={(e) => setCustomDusunInput(e.target.value)}
                  placeholder="Ketik nama Dusun / Posyandu, misal: Dusun Madurejo"
                  className="w-full h-11 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}
          </div>

          {/* Langkah B: Jenis Data (Terkunci di Data 3B) */}
          <div className="md:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Jenis Data Sasaran</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                <Lock size={10} />
                <span>TERKUNCI</span>
              </span>
            </div>

            <div className="h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-indigo-700" />
                <span className="text-sm font-bold text-slate-900">Data 3B</span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                Bumil · Busui · Balita
              </span>
            </div>
          </div>
        </div>

        {/* Langkah C: Pilih Sub-Kategori (3 Tombol Kartu Besar) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                3
              </span>
              <span>Pilih Sub-Kategori Sasaran (Kolom tabel menyesuaikan otomatis)</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SUB_KATEGORI_CARDS.map((card) => {
              const IconComp = card.icon
              const selected = activeSubKat === card.key
              const stats = subKategoriCounts[card.key]
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => {
                    setActiveSubKat(card.key)
                    setRowFilter('all')
                  }}
                  className={`text-left rounded-2xl border p-4 transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    selected
                      ? `${card.accentBg} ${card.accentRing} ring-2 shadow-xs`
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg} ${card.iconColor}`}
                    >
                      <IconComp size={22} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                        {selected && (
                          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        {card.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] font-bold text-slate-700">
                          {stats.total} Baris
                        </span>
                        {stats.valid > 0 && (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                            {stats.valid} Valid
                          </span>
                        )}
                        {stats.invalid > 0 && (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10.5px] font-bold">
                            {stats.invalid} Salah
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* ─── 3 & 4 & 5: WORKSPACE TABEL DINAMIS + VALIDASI + EKSPOR ─ */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 md:p-6 space-y-4">
        {/* Action Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <Plus size={16} />
              <span>+ Tambah Baris</span>
            </button>

            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportKaderExcel}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              disabled={isImportingExcel}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <Upload size={15} className="text-blue-700" />
              <span>{isImportingExcel ? 'Membaca Excel...' : 'Impor Excel Kader'}</span>
            </button>

            {rows.length > 0 && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-slate-600 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Bersihkan Draft</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportSiapMaster}
            disabled={validRows.length === 0}
            className="h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Download size={17} />
            <span>
              Download Excel Siap Master ({validRows.length} Data Valid)
            </span>
          </button>
        </div>

        {/* Summary & Quick Filter Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-bold text-slate-800">
              Posyandu: {effectiveDusun}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-bold text-indigo-900">
              Kategori: 3B · {activeSubKat.replace('POS - ', '')}
            </span>
            <span className="text-[11px] text-slate-500">
              Kolom otomatis disesuaikan hanya untuk{' '}
              <strong className="text-slate-700">{activeSubKat.replace('POS - ', '')}</strong>.
            </span>
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setRowFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                rowFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Semua ({validatedRows.length})
            </button>
            <button
              type="button"
              onClick={() => setRowFilter('valid')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                rowFilter === 'valid'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Valid ({validRows.length})
            </button>
            <button
              type="button"
              onClick={() => setRowFilter('invalid')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                rowFilter === 'invalid'
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Perlu Perbaikan ({invalidRows.length})
            </button>
          </div>
        </div>

        {/* Dynamic Sub-Kategori Editable Table */}
        <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[60vh] bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 text-center w-24">No / Status</th>
                <th className="py-3 px-2.5 min-w-[190px]">
                  nama_lengkap <span className="text-rose-600">*</span>
                </th>
                <th className="py-3 px-2.5 min-w-[150px]">
                  tanggal_lahir <span className="text-rose-600">*</span>
                </th>
                <th className="py-3 px-2.5 min-w-[125px]">
                  gender <span className="text-rose-600">*</span>
                </th>
                <th className="py-3 px-2.5 min-w-[105px]">
                  type <span className="text-rose-600">*</span>
                </th>
                <th className="py-3 px-2.5 min-w-[175px]">
                  identity_code (NIK) <span className="text-rose-600">*</span>
                </th>

                {isBumil && (
                  <th className="py-3 px-2.5 min-w-[150px]">
                    hpht <span className="text-rose-600">*</span>
                  </th>
                )}

                {isBusui && (
                  <>
                    <th className="py-3 px-2.5 min-w-[170px]">
                      nama_anak <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[130px]">
                      jenis_identitas_anak <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[175px]">
                      nik_anak <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[150px]">
                      tgl_lahir_anak <span className="text-rose-600">*</span>
                    </th>
                  </>
                )}

                {isBalita && (
                  <>
                    <th className="py-3 px-2.5 min-w-[170px]">
                      nama_ibu <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[130px]">
                      jenis_identitas_ibu <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[175px]">
                      nik_ibu <span className="text-rose-600">*</span>
                    </th>
                  </>
                )}

                <th className="py-3 px-2.5 text-center w-20">kategori</th>
                <th className="py-3 px-2.5 text-center min-w-[120px]">sub_kategori</th>
                <th className="py-3 px-3 text-center sticky right-0 bg-slate-100 border-l border-slate-200 w-24">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredValidatedRows.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-slate-500">
                    <div className="space-y-2 max-w-md mx-auto">
                      <FileSpreadsheet size={28} className="mx-auto text-slate-400" />
                      <p className="text-sm font-bold text-slate-800">
                        {rows.length === 0
                          ? 'Belum ada baris data pada draft ini'
                          : 'Tidak ada baris pada filter ini'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Klik &ldquo;+ Tambah Baris&rdquo; untuk input manual atau &ldquo;Impor Excel Kader&rdquo; untuk membaca file mentah kader.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredValidatedRows.map(({ row, rowNumber, validation }) => {
                  const fErr = validation.fieldErrors || {}
                  const fWarn = validation.fieldWarnings || {}
                  const isRowValid = validation.isValid

                  return (
                    <tr
                      key={row.id}
                      className={
                        isRowValid
                          ? 'bg-white hover:bg-slate-50/70 transition-colors'
                          : 'bg-rose-50 transition-colors'
                      }
                    >
                      {/* No & Status Indikator Centang Hijau / Error */}
                      <td className="py-2.5 px-3 text-center align-top pt-3.5">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span className="font-mono text-[11px] font-bold text-slate-500">
                            #{rowNumber}
                          </span>
                          {isRowValid ? (
                            <span
                              title="Baris valid 100%"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-bold"
                            >
                              <CheckCircle2 size={11} />
                              <span>Valid</span>
                            </span>
                          ) : (
                            <span
                              title={validation.errors.join(' | ')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold"
                            >
                              <AlertTriangle size={11} />
                              <span>Cek</span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* nama_lengkap */}
                      <td className="py-2.5 px-2 align-top">
                        <input
                          type="text"
                          value={row.nama_lengkap}
                          onChange={(e) =>
                            handleUpdateCell(row.id, {
                              nama_lengkap: e.target.value.toUpperCase()
                            })
                          }
                          placeholder="NAMA LENGKAP"
                          className={getCellInputClass(
                            'nama_lengkap',
                            fErr,
                            fWarn,
                            'uppercase font-semibold'
                          )}
                        />
                        {renderFieldError('nama_lengkap', fErr, fWarn)}
                      </td>

                      {/* tanggal_lahir */}
                      <td className="py-2.5 px-2 align-top">
                        <input
                          type="date"
                          value={row.tanggal_lahir}
                          onChange={(e) =>
                            handleUpdateCell(row.id, { tanggal_lahir: e.target.value })
                          }
                          className={getCellInputClass('tanggal_lahir', fErr, fWarn, 'font-mono')}
                        />
                        {renderFieldError('tanggal_lahir', fErr, fWarn)}
                        {!fErr.tanggal_lahir && validation.recipientAgeIndicator && (
                          <p
                            className={`mt-1 text-[10px] font-semibold ${
                              validation.recipientAgeIndicator.isValid
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {validation.recipientAgeIndicator.text}
                          </p>
                        )}
                      </td>

                      {/* gender */}
                      <td className="py-2.5 px-2 align-top">
                        <select
                          value={row.gender}
                          onChange={(e) =>
                            handleUpdateCell(row.id, {
                              gender:
                                e.target.value === 'L' || e.target.value === 'P'
                                  ? e.target.value
                                  : ''
                            })
                          }
                          className={getCellInputClass('gender', fErr, fWarn)}
                        >
                          <option value="">-- Pilih --</option>
                          <option value="L">L (Laki-laki)</option>
                          <option value="P">P (Perempuan)</option>
                        </select>
                        {renderFieldError('gender', fErr, fWarn)}
                      </td>

                      {/* type */}
                      <td className="py-2.5 px-2 align-top">
                        <select
                          value={row.type || 'nik'}
                          onChange={(e) => handleUpdateCell(row.id, { type: e.target.value })}
                          className={getCellInputClass('type', fErr, fWarn, 'font-mono')}
                        >
                          {IDENTITY_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {renderFieldError('type', fErr, fWarn)}
                      </td>

                      {/* identity_code */}
                      <td className="py-2.5 px-2 align-top">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={16}
                          value={row.identity_code}
                          onChange={(e) =>
                            handleUpdateCell(row.id, {
                              identity_code: e.target.value.replace(/\s+/g, '')
                            })
                          }
                          placeholder="16 digit angka NIK"
                          className={getCellInputClass('identity_code', fErr, fWarn, 'font-mono')}
                        />
                        {renderFieldError('identity_code', fErr, fWarn)}
                        {!row.tanggal_lahir &&
                          validation.nikInfo?.isFormatValid &&
                          validation.nikInfo.extractedBirthIso && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateCell(row.id, {
                                  tanggal_lahir: validation.nikInfo.extractedBirthIso || '',
                                  gender:
                                    isBalita && validation.nikInfo.extractedGender
                                      ? validation.nikInfo.extractedGender
                                      : row.gender
                                })
                              }
                              className="mt-1 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                            >
                              Isi otomatis TTL dari NIK ({validation.nikInfo.extractedBirthDisplay})
                            </button>
                          )}
                      </td>

                      {/* Dynamic Sub-Kategori Columns: IBU HAMIL */}
                      {isBumil && (
                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="date"
                            value={row.hpht}
                            onChange={(e) => handleUpdateCell(row.id, { hpht: e.target.value })}
                            className={getCellInputClass('hpht', fErr, fWarn, 'font-mono')}
                          />
                          {renderFieldError('hpht', fErr, fWarn)}
                          {!fErr.hpht && validation.hphtIndicator && (
                            <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                              {validation.hphtIndicator.text}
                            </p>
                          )}
                        </td>
                      )}

                      {/* Dynamic Sub-Kategori Columns: IBU MENYUSUI */}
                      {isBusui && (
                        <>
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="text"
                              value={row.nama_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  nama_anak: e.target.value.toUpperCase()
                                })
                              }
                              placeholder="NAMA ANAK"
                              className={getCellInputClass(
                                'nama_anak',
                                fErr,
                                fWarn,
                                'uppercase font-medium'
                              )}
                            />
                            {renderFieldError('nama_anak', fErr, fWarn)}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <select
                              value={row.type_identity_anak || 'nik'}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  type_identity_anak: e.target.value
                                })
                              }
                              className={getCellInputClass(
                                'type_identity_anak',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            >
                              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {renderFieldError('type_identity_anak', fErr, fWarn)}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={16}
                              value={row.identity_code_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  identity_code_anak: e.target.value.replace(/\s+/g, '')
                                })
                              }
                              placeholder="16 digit NIK anak"
                              className={getCellInputClass(
                                'identity_code_anak',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('identity_code_anak', fErr, fWarn)}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="date"
                              value={row.tanggal_lahir_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  tanggal_lahir_anak: e.target.value
                                })
                              }
                              className={getCellInputClass(
                                'tanggal_lahir_anak',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('tanggal_lahir_anak', fErr, fWarn)}
                            {!fErr.tanggal_lahir_anak && validation.childAgeIndicator && (
                              <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                                {validation.childAgeIndicator.text}
                              </p>
                            )}
                          </td>
                        </>
                      )}

                      {/* Dynamic Sub-Kategori Columns: BALITA */}
                      {isBalita && (
                        <>
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="text"
                              value={row.nama_ibu}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  nama_ibu: e.target.value.toUpperCase()
                                })
                              }
                              placeholder="NAMA IBU KANDUNG"
                              className={getCellInputClass(
                                'nama_ibu',
                                fErr,
                                fWarn,
                                'uppercase font-medium'
                              )}
                            />
                            {renderFieldError('nama_ibu', fErr, fWarn)}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <select
                              value={row.type_identity_ibu || 'nik'}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  type_identity_ibu: e.target.value
                                })
                              }
                              className={getCellInputClass(
                                'type_identity_ibu',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            >
                              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {renderFieldError('type_identity_ibu', fErr, fWarn)}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="text"
                              inputMode="numeric"
                              maxLength={16}
                              value={row.identity_code_ibu}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  identity_code_ibu: e.target.value.replace(/\s+/g, '')
                                })
                              }
                              placeholder="16 digit NIK ibu"
                              className={getCellInputClass(
                                'identity_code_ibu',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('identity_code_ibu', fErr, fWarn)}
                          </td>
                        </>
                      )}

                      {/* kategori (Otomatis "3B") */}
                      <td className="py-2.5 px-2 text-center align-top pt-3.5">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-[11px] text-slate-700">
                          3B
                        </span>
                      </td>

                      {/* sub_kategori (Otomatis sesuai pilihan kartu) */}
                      <td className="py-2.5 px-2 text-center align-top pt-3.5">
                        <span className="inline-block px-2.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-bold text-[11px] text-indigo-800 whitespace-nowrap">
                          {activeSubKat.replace('POS - ', '')}
                        </span>
                      </td>

                      {/* Aksi */}
                      <td
                        className={`py-2.5 px-3 text-center align-top sticky right-0 border-l border-slate-200 ${
                          isRowValid ? 'bg-white' : 'bg-rose-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          className="h-9 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Hapus</span>
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Helpful Footer Legend */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="space-y-0.5">
            <p className="font-bold text-slate-800">Panduan Pra-Verifikasi Cepat Kader:</p>
            <p>
              • Pastikan digit ke-7 s/d 12 NIK (`DDMMYY`, +40 untuk perempuan) sama persis dengan Tanggal Lahir &amp; Gender.
              • Baris merah tidak akan ikut terunduh pada tombol <strong>Download Excel Siap Master</strong> sebelum diperbaiki.
            </p>
          </div>
          {invalidRows.length > 0 && (
            <span className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold">
              {invalidRows.length} baris masih perlu dicek
            </span>
          )}
        </div>
      </section>
    </div>
  )
}
