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
import { type Bnba3BFieldKey } from '@/lib/bnba3bValidator'
import {
  type KaderSubKategoriKey,
  type KaderDraftRow,
  IDENTITY_TYPE_OPTIONS,
  OFFICIAL_POSYANDU_OPTIONS,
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
    description: 'Ibu menyusui beserta NIK & tanggal lahir anak (6–24 bln)',
    icon: Baby,
    accentRing: 'border-amber-600 ring-amber-600/15',
    accentBg: 'bg-amber-50/80',
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700'
  },
  {
    key: 'POS - Balita',
    title: 'Balita',
    description: 'Anak usia 6–59 bulan beserta data & NIK ibu',
    icon: Smile,
    accentRing: 'border-blue-600 ring-blue-600/15',
    accentBg: 'bg-blue-50/80',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-700'
  }
]

const ACTIVE_PREFS_KEY = 'sppg_kader3b_last_selection_v2'

function isAllowedPosyandu(name: string): boolean {
  return (OFFICIAL_POSYANDU_OPTIONS as readonly string[]).includes(name)
}

export default function PortalKader3BPage() {
  // ─── Stepper Selection State (Strictly 5 Posyandu Options)
  const [selectedPosyandu, setSelectedPosyandu] = useState<string>(OFFICIAL_POSYANDU_OPTIONS[0])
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

  // ─── Restore Last Selection Preference (Strictly Within 5 Allowed Posyandu)
  useEffect(() => {
    setIsClientMounted(true)
    try {
      const savedPrefsRaw = localStorage.getItem(ACTIVE_PREFS_KEY)
      if (savedPrefsRaw) {
        const parsed = JSON.parse(savedPrefsRaw)
        if (parsed?.posyandu && isAllowedPosyandu(String(parsed.posyandu))) {
          setSelectedPosyandu(String(parsed.posyandu))
        }
        if (
          parsed?.subKat === 'POS - Ibu Hamil' ||
          parsed?.subKat === 'POS - Ibu Menyusui' ||
          parsed?.subKat === 'POS - Balita'
        ) {
          setActiveSubKat(parsed.subKat)
        }
      }
    } catch {}
  }, [])

  // Persist last selection preference
  useEffect(() => {
    if (!isClientMounted || typeof window === 'undefined') return
    try {
      localStorage.setItem(
        ACTIVE_PREFS_KEY,
        JSON.stringify({ posyandu: selectedPosyandu, subKat: activeSubKat })
      )
    } catch {}
  }, [isClientMounted, selectedPosyandu, activeSubKat])

  // ─── Load Draft From localStorage Whenever Posyandu + SubKategori Changes
  useEffect(() => {
    if (typeof window === 'undefined') return
    setHasLoadedDraft(false)
    const key = getDraftStorageKey(selectedPosyandu, activeSubKat)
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

    setRows([createEmptyKaderRow(activeSubKat)])
    setHasLoadedDraft(true)
    setLastSavedText('Draft baru siap diisi')
  }, [selectedPosyandu, activeSubKat])

  // ─── Auto-Save Draft to localStorage ─────────────────────
  useEffect(() => {
    if (!hasLoadedDraft || typeof window === 'undefined') return
    const key = getDraftStorageKey(selectedPosyandu, activeSubKat)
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
  }, [rows, hasLoadedDraft, selectedPosyandu, activeSubKat])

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

  // Live summary counts per Sub-Kategori card for the current Posyandu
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
          const raw = localStorage.getItem(getDraftStorageKey(selectedPosyandu, card.key))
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
  }, [
    isClientMounted,
    activeSubKat,
    selectedPosyandu,
    validatedRows,
    validRows.length,
    invalidRows.length,
    subKatStatsRefreshTick
  ])

  // ─── Row CRUD Handlers ───────────────────────────────────
  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyKaderRow(activeSubKat)])
    if (rowFilter === 'valid') setRowFilter('all')
    showToast('Baris data baru ditambahkan.', 'success')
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
        `Kosongkan semua ${rows.length} baris draft untuk ${selectedPosyandu} (${activeSubKat.replace('POS - ', '')})?`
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
        message: 'Perbaiki minimal 1 baris hingga berstatus Valid sebelum mengunduh Excel Siap Master.'
      })
      return
    }

    const filename = exportKaderExcelSiapMaster(
      validRows.map((v) => v.row),
      activeSubKat,
      selectedPosyandu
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

  // ─── Input Styling Helpers (Mobile h-11 / Desktop h-9) ──
  const getInputClass = (
    size: 'mobile' | 'desktop',
    field: Bnba3BFieldKey,
    fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
    fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>,
    extra = ''
  ) => {
    const heightAndRadius =
      size === 'mobile'
        ? 'w-full h-11 px-3.5 rounded-xl text-sm'
        : 'w-full h-9 px-2.5 rounded-lg text-xs'
    const base = `${heightAndRadius} border transition focus:outline-none focus:ring-2`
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
        <p className="mt-1 text-[11px] font-semibold text-rose-600 leading-snug whitespace-normal">
          {errs[0]}
        </p>
      )
    }
    const warns = fieldWarnings[field]
    if (warns && warns.length > 0) {
      return (
        <p className="mt-1 text-[11px] font-medium text-amber-700 leading-snug whitespace-normal">
          ⚠ {warns[0]}
        </p>
      )
    }
    return null
  }

  const isBumil = activeSubKat === 'POS - Ibu Hamil'
  const isBusui = activeSubKat === 'POS - Ibu Menyusui'
  const isBalita = activeSubKat === 'POS - Balita'
  const activeSubLabel = activeSubKat.replace('POS - ', '')

  return (
    <div className="w-full max-w-[1440px] mx-auto overflow-x-hidden space-y-4 md:space-y-6 pb-8 md:pb-14">
      {/* ─── TOP HEADER CARD ─────────────────────────────────── */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
              <ShieldCheck size={13} className="text-amber-700 shrink-0" />
              <span>Pra-Verifikasi Mandiri Kader Posyandu</span>
            </div>
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Portal Kader 3B — Cek NIK &amp; Tanggal Lahir
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
              Data tersimpan otomatis sebagai draft di HP/perangkat ini. Pastikan seluruh kartu/baris berstatus <strong className="text-emerald-700">Valid</strong> lalu unduh Excel Siap Master.
            </p>
          </div>

          <div className="shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600">
              <Save size={14} className="text-emerald-600 shrink-0" />
              <span>{lastSavedText || 'Draft otomatis aktif'}</span>
            </span>
          </div>
        </div>
      </section>

      {/* ─── STEP 1 & STEP 2: PILIH POSYANDU + SUB-KATEGORI ───── */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
          {/* Step 1: Pilih Posyandu (Strictly 5 Official Posyandu) */}
          <div className="md:col-span-7 min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-2">
            <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                1
              </span>
              <span>Pilih Posyandu</span>
            </label>

            <div className="relative">
              <MapPin
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-700 pointer-events-none"
              />
              <select
                value={selectedPosyandu}
                onChange={(e) => setSelectedPosyandu(e.target.value)}
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
              >
                {OFFICIAL_POSYANDU_OPTIONS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Jenis Data (Read-Only Locked: Data 3B) */}
          <div className="md:col-span-5 min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <Sparkles size={14} className="text-indigo-700 shrink-0" />
                <span>Jenis Data Sasaran</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                <Lock size={10} />
                <span>TERKUNCI</span>
              </span>
            </div>

            <div className="h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">Data 3B</span>
              <span className="text-[11px] font-medium text-slate-500">
                Bumil · Busui · Balita
              </span>
            </div>
          </div>
        </div>

        {/* Step 2: Pilih Sub-Kategori (grid-cols-1 di HP, grid-cols-3 di Desktop) */}
        <div className="space-y-2.5">
          <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
              2
            </span>
            <span>Pilih Sub-Kategori Sasaran</span>
          </span>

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
                  className={`w-full text-left rounded-2xl border p-4 transition-all active:scale-[0.99] cursor-pointer flex items-start gap-3.5 ${
                    selected
                      ? `${card.accentBg} ${card.accentRing} ring-2 shadow-xs`
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg} ${card.iconColor}`}
                  >
                    <IconComp size={24} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900">{card.title}</h3>
                      {selected && (
                        <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                      {card.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                        {stats.total} Data
                      </span>
                      {stats.valid > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          {stats.valid} Valid
                        </span>
                      )}
                      {stats.invalid > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[11px] font-bold">
                          {stats.invalid} Cek
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* ─── STEP 3: INPUT & PRE-VERIFIKASI DATA (MOBILE CARDS + DESKTOP TABLE) */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6 space-y-4">
        {/* Desktop Toolbar (Hidden on Mobile, replaced by Sticky Mobile Bar below) */}
        <div className="hidden md:flex md:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddRow}
              className="h-10 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Plus size={16} />
              <span>+ Tambah Data</span>
            </button>

            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              disabled={isImportingExcel}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <Upload size={15} className="text-blue-700" />
              <span>{isImportingExcel ? 'Membaca Excel...' : 'Impor Excel'}</span>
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
            className="h-11 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Download size={17} />
            <span>Download Excel Siap Master ({validRows.length} Valid)</span>
          </button>
        </div>

        {/* Shared Hidden File Input for Mobile & Desktop */}
        <input
          ref={excelInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleImportKaderExcel}
          className="hidden"
        />

        {/* Summary & Quick Filter Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-bold text-slate-800">
              {selectedPosyandu}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-bold text-indigo-900">
              3B · {activeSubLabel}
            </span>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="md:hidden text-[11px] font-semibold text-rose-600 hover:underline ml-auto cursor-pointer"
              >
                Bersihkan Draft
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setRowFilter('all')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                rowFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              Semua ({validatedRows.length})
            </button>
            <button
              type="button"
              onClick={() => setRowFilter('valid')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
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
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                rowFilter === 'invalid'
                  ? 'bg-rose-700 text-white'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              Perlu Cek ({invalidRows.length})
            </button>
          </div>
        </div>

        {/* ─── EMPTY STATE (SHARED) ───────────────────────────── */}
        {filteredValidatedRows.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
            <FileSpreadsheet size={30} className="mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-800">
              {rows.length === 0
                ? 'Belum ada data warga pada draft ini'
                : 'Tidak ada data pada filter ini'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tekan tombol <strong>+ Tambah Data</strong> untuk mengisi manual atau <strong>Impor Excel</strong> untuk mengecek file Excel kader.
            </p>
          </div>
        ) : (
          <>
            {/* ─── MOBILE VIEW: KARTU VERTIKAL (block md:hidden) ─ */}
            <div className="block md:hidden space-y-3.5">
              {filteredValidatedRows.map(({ row, rowNumber, validation }) => {
                const fErr = validation.fieldErrors || {}
                const fWarn = validation.fieldWarnings || {}
                const isRowValid = validation.isValid

                return (
                  <article
                    key={`mobile-${row.id}`}
                    className={`rounded-2xl border p-4 space-y-3.5 shadow-2xs transition-colors ${
                      isRowValid
                        ? 'bg-white border-slate-200'
                        : 'bg-rose-50 border-rose-300'
                    }`}
                  >
                    {/* Card Header: Kartu #N + Status + Hapus */}
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          Kartu #{rowNumber}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {activeSubLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isRowValid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold">
                            <CheckCircle2 size={12} />
                            <span>Valid</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-bold">
                            <AlertTriangle size={12} />
                            <span>Perlu Cek</span>
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          aria-label={`Hapus Kartu #${rowNumber}`}
                          className="h-8 px-2.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    {/* Vertical Full-Width Inputs */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Nama Lengkap <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          value={row.nama_lengkap}
                          onChange={(e) =>
                            handleUpdateCell(row.id, {
                              nama_lengkap: e.target.value.toUpperCase()
                            })
                          }
                          placeholder="Ketik nama sesuai KTP/KK"
                          className={getInputClass(
                            'mobile',
                            'nama_lengkap',
                            fErr,
                            fWarn,
                            'uppercase font-semibold'
                          )}
                        />
                        {renderFieldError('nama_lengkap', fErr, fWarn)}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Tanggal Lahir <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="date"
                            value={row.tanggal_lahir}
                            onChange={(e) =>
                              handleUpdateCell(row.id, { tanggal_lahir: e.target.value })
                            }
                            className={getInputClass(
                              'mobile',
                              'tanggal_lahir',
                              fErr,
                              fWarn,
                              'font-mono'
                            )}
                          />
                          {renderFieldError('tanggal_lahir', fErr, fWarn)}
                          {!fErr.tanggal_lahir && validation.recipientAgeIndicator && (
                            <p
                              className={`mt-1 text-[11px] font-semibold ${
                                validation.recipientAgeIndicator.isValid
                                  ? 'text-emerald-700'
                                  : 'text-rose-600'
                              }`}
                            >
                              {validation.recipientAgeIndicator.text}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Jenis Kelamin <span className="text-rose-600">*</span>
                          </label>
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
                            className={getInputClass('mobile', 'gender', fErr, fWarn)}
                          >
                            <option value="">-- Pilih Jenis Kelamin --</option>
                            <option value="L">L (Laki-laki)</option>
                            <option value="P">P (Perempuan)</option>
                          </select>
                          {renderFieldError('gender', fErr, fWarn)}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Jenis Identitas <span className="text-rose-600">*</span>
                        </label>
                        <select
                          value={row.type || 'nik'}
                          onChange={(e) => handleUpdateCell(row.id, { type: e.target.value })}
                          className={getInputClass('mobile', 'type', fErr, fWarn)}
                        >
                          {IDENTITY_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {renderFieldError('type', fErr, fWarn)}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          NIK (16 Digit) <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={16}
                          value={row.identity_code}
                          onChange={(e) =>
                            handleUpdateCell(row.id, {
                              identity_code: e.target.value.replace(/\s+/g, '')
                            })
                          }
                          placeholder="Contoh: 351401..."
                          className={getInputClass(
                            'mobile',
                            'identity_code',
                            fErr,
                            fWarn,
                            'font-mono'
                          )}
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
                              className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-800 cursor-pointer"
                            >
                              Pakai TTL dari NIK ({validation.nikInfo.extractedBirthDisplay})
                            </button>
                          )}
                      </div>

                      {/* Conditional Mobile Fields: Ibu Hamil */}
                      {isBumil && (
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Tanggal HPHT <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="date"
                            value={row.hpht}
                            onChange={(e) => handleUpdateCell(row.id, { hpht: e.target.value })}
                            className={getInputClass('mobile', 'hpht', fErr, fWarn, 'font-mono')}
                          />
                          {renderFieldError('hpht', fErr, fWarn)}
                          {!fErr.hpht && validation.hphtIndicator && (
                            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                              {validation.hphtIndicator.text}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Conditional Mobile Fields: Ibu Menyusui */}
                      {isBusui && (
                        <>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Nama Anak <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              value={row.nama_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  nama_anak: e.target.value.toUpperCase()
                                })
                              }
                              placeholder="Nama lengkap anak"
                              className={getInputClass(
                                'mobile',
                                'nama_anak',
                                fErr,
                                fWarn,
                                'uppercase font-medium'
                              )}
                            />
                            {renderFieldError('nama_anak', fErr, fWarn)}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Jenis Identitas Anak <span className="text-rose-600">*</span>
                            </label>
                            <select
                              value={row.type_identity_anak || 'nik'}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  type_identity_anak: e.target.value
                                })
                              }
                              className={getInputClass(
                                'mobile',
                                'type_identity_anak',
                                fErr,
                                fWarn
                              )}
                            >
                              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {renderFieldError('type_identity_anak', fErr, fWarn)}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              NIK Anak (16 Digit) <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={16}
                              value={row.identity_code_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  identity_code_anak: e.target.value.replace(/\s+/g, '')
                                })
                              }
                              placeholder="16 digit NIK anak"
                              className={getInputClass(
                                'mobile',
                                'identity_code_anak',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('identity_code_anak', fErr, fWarn)}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Tanggal Lahir Anak <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="date"
                              value={row.tanggal_lahir_anak}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  tanggal_lahir_anak: e.target.value
                                })
                              }
                              className={getInputClass(
                                'mobile',
                                'tanggal_lahir_anak',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('tanggal_lahir_anak', fErr, fWarn)}
                            {!fErr.tanggal_lahir_anak && validation.childAgeIndicator && (
                              <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                                {validation.childAgeIndicator.text}
                              </p>
                            )}
                          </div>
                        </>
                      )}

                      {/* Conditional Mobile Fields: Balita */}
                      {isBalita && (
                        <>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Nama Ibu Kandung <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              value={row.nama_ibu}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  nama_ibu: e.target.value.toUpperCase()
                                })
                              }
                              placeholder="Nama lengkap ibu kandung"
                              className={getInputClass(
                                'mobile',
                                'nama_ibu',
                                fErr,
                                fWarn,
                                'uppercase font-medium'
                              )}
                            />
                            {renderFieldError('nama_ibu', fErr, fWarn)}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Jenis Identitas Ibu <span className="text-rose-600">*</span>
                            </label>
                            <select
                              value={row.type_identity_ibu || 'nik'}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  type_identity_ibu: e.target.value
                                })
                              }
                              className={getInputClass(
                                'mobile',
                                'type_identity_ibu',
                                fErr,
                                fWarn
                              )}
                            >
                              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {renderFieldError('type_identity_ibu', fErr, fWarn)}
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              NIK Ibu (16 Digit) <span className="text-rose-600">*</span>
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={16}
                              value={row.identity_code_ibu}
                              onChange={(e) =>
                                handleUpdateCell(row.id, {
                                  identity_code_ibu: e.target.value.replace(/\s+/g, '')
                                })
                              }
                              placeholder="16 digit NIK ibu"
                              className={getInputClass(
                                'mobile',
                                'identity_code_ibu',
                                fErr,
                                fWarn,
                                'font-mono'
                              )}
                            />
                            {renderFieldError('identity_code_ibu', fErr, fWarn)}
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>

            {/* ─── DESKTOP VIEW: TABEL RAPI (hidden md:block) ──── */}
            <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[60vh] bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-3 text-center w-24">No / Status</th>
                    <th className="py-3 px-2.5 min-w-[195px]">
                      Nama Lengkap <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[150px]">
                      Tanggal Lahir <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[130px]">
                      Jenis Kelamin <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[115px]">
                      Jenis Identitas <span className="text-rose-600">*</span>
                    </th>
                    <th className="py-3 px-2.5 min-w-[175px]">
                      NIK (16 Digit) <span className="text-rose-600">*</span>
                    </th>

                    {isBumil && (
                      <th className="py-3 px-2.5 min-w-[150px]">
                        Tanggal HPHT <span className="text-rose-600">*</span>
                      </th>
                    )}

                    {isBusui && (
                      <>
                        <th className="py-3 px-2.5 min-w-[170px]">
                          Nama Anak <span className="text-rose-600">*</span>
                        </th>
                        <th className="py-3 px-2.5 min-w-[135px]">
                          Jenis Identitas Anak <span className="text-rose-600">*</span>
                        </th>
                        <th className="py-3 px-2.5 min-w-[175px]">
                          NIK Anak (16 Digit) <span className="text-rose-600">*</span>
                        </th>
                        <th className="py-3 px-2.5 min-w-[150px]">
                          Tanggal Lahir Anak <span className="text-rose-600">*</span>
                        </th>
                      </>
                    )}

                    {isBalita && (
                      <>
                        <th className="py-3 px-2.5 min-w-[175px]">
                          Nama Ibu Kandung <span className="text-rose-600">*</span>
                        </th>
                        <th className="py-3 px-2.5 min-w-[135px]">
                          Jenis Identitas Ibu <span className="text-rose-600">*</span>
                        </th>
                        <th className="py-3 px-2.5 min-w-[175px]">
                          NIK Ibu (16 Digit) <span className="text-rose-600">*</span>
                        </th>
                      </>
                    )}

                    <th className="py-3 px-2.5 text-center w-20">Kategori</th>
                    <th className="py-3 px-2.5 text-center min-w-[120px]">Sub-Kategori</th>
                    <th className="py-3 px-3 text-center sticky right-0 bg-slate-100 border-l border-slate-200 w-24">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredValidatedRows.map(({ row, rowNumber, validation }) => {
                    const fErr = validation.fieldErrors || {}
                    const fWarn = validation.fieldWarnings || {}
                    const isRowValid = validation.isValid

                    return (
                      <tr
                        key={`desktop-${row.id}`}
                        className={
                          isRowValid
                            ? 'bg-white hover:bg-slate-50/70 transition-colors'
                            : 'bg-rose-50 transition-colors'
                        }
                      >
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
                                <span>Perlu Cek</span>
                              </span>
                            )}
                          </div>
                        </td>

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
                            className={getInputClass(
                              'desktop',
                              'nama_lengkap',
                              fErr,
                              fWarn,
                              'uppercase font-semibold'
                            )}
                          />
                          {renderFieldError('nama_lengkap', fErr, fWarn)}
                        </td>

                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="date"
                            value={row.tanggal_lahir}
                            onChange={(e) =>
                              handleUpdateCell(row.id, { tanggal_lahir: e.target.value })
                            }
                            className={getInputClass(
                              'desktop',
                              'tanggal_lahir',
                              fErr,
                              fWarn,
                              'font-mono'
                            )}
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
                            className={getInputClass('desktop', 'gender', fErr, fWarn)}
                          >
                            <option value="">-- Pilih --</option>
                            <option value="L">L (Laki-laki)</option>
                            <option value="P">P (Perempuan)</option>
                          </select>
                          {renderFieldError('gender', fErr, fWarn)}
                        </td>

                        <td className="py-2.5 px-2 align-top">
                          <select
                            value={row.type || 'nik'}
                            onChange={(e) => handleUpdateCell(row.id, { type: e.target.value })}
                            className={getInputClass('desktop', 'type', fErr, fWarn, 'font-mono')}
                          >
                            {IDENTITY_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {renderFieldError('type', fErr, fWarn)}
                        </td>

                        <td className="py-2.5 px-2 align-top">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={16}
                            value={row.identity_code}
                            onChange={(e) =>
                              handleUpdateCell(row.id, {
                                identity_code: e.target.value.replace(/\s+/g, '')
                              })
                            }
                            placeholder="16 digit angka NIK"
                            className={getInputClass(
                              'desktop',
                              'identity_code',
                              fErr,
                              fWarn,
                              'font-mono'
                            )}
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
                                Pakai TTL NIK ({validation.nikInfo.extractedBirthDisplay})
                              </button>
                            )}
                        </td>

                        {isBumil && (
                          <td className="py-2.5 px-2 align-top">
                            <input
                              type="date"
                              value={row.hpht}
                              onChange={(e) => handleUpdateCell(row.id, { hpht: e.target.value })}
                              className={getInputClass('desktop', 'hpht', fErr, fWarn, 'font-mono')}
                            />
                            {renderFieldError('hpht', fErr, fWarn)}
                            {!fErr.hpht && validation.hphtIndicator && (
                              <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                                {validation.hphtIndicator.text}
                              </p>
                            )}
                          </td>
                        )}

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
                                className={getInputClass(
                                  'desktop',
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
                                className={getInputClass(
                                  'desktop',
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
                                pattern="[0-9]*"
                                maxLength={16}
                                value={row.identity_code_anak}
                                onChange={(e) =>
                                  handleUpdateCell(row.id, {
                                    identity_code_anak: e.target.value.replace(/\s+/g, '')
                                  })
                                }
                                placeholder="16 digit NIK anak"
                                className={getInputClass(
                                  'desktop',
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
                                className={getInputClass(
                                  'desktop',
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
                                className={getInputClass(
                                  'desktop',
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
                                className={getInputClass(
                                  'desktop',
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
                                pattern="[0-9]*"
                                maxLength={16}
                                value={row.identity_code_ibu}
                                onChange={(e) =>
                                  handleUpdateCell(row.id, {
                                    identity_code_ibu: e.target.value.replace(/\s+/g, '')
                                  })
                                }
                                placeholder="16 digit NIK ibu"
                                className={getInputClass(
                                  'desktop',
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

                        <td className="py-2.5 px-2 text-center align-top pt-3.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-[11px] text-slate-700">
                            3B
                          </span>
                        </td>

                        <td className="py-2.5 px-2 text-center align-top pt-3.5">
                          <span className="inline-block px-2.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-bold text-[11px] text-indigo-800 whitespace-nowrap">
                            {activeSubLabel}
                          </span>
                        </td>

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
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Helpful Footer Legend */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="space-y-0.5">
            <p className="font-bold text-slate-800">Panduan Pra-Verifikasi Cepat Kader:</p>
            <p>
              Digit ke-7 s/d 12 NIK (`DDMMYY`, +40 untuk perempuan) dicocokkan langsung dengan Tanggal Lahir &amp; Jenis Kelamin. Hanya baris berstatus <strong>Valid</strong> yang akan diekspor.
            </p>
          </div>
          {invalidRows.length > 0 && (
            <span className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold self-start sm:self-auto">
              {invalidRows.length} data masih perlu dicek
            </span>
          )}
        </div>
      </section>

      {/* ─── MOBILE STICKY THUMB-FRIENDLY ACTION BAR (md:hidden) ─ */}
      <div className="md:hidden sticky bottom-2 z-30 w-full max-w-full bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.12)] space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleAddRow}
            className="h-11 px-3 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <Plus size={16} />
            <span>+ Tambah Data</span>
          </button>

          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            disabled={isImportingExcel}
            className="h-11 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <Upload size={15} className="text-blue-700" />
            <span>{isImportingExcel ? 'Membaca...' : 'Impor Excel'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportSiapMaster}
          disabled={validRows.length === 0}
          className="w-full h-11 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 active:scale-[0.99] text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
        >
          <Download size={16} />
          <span>Download Excel Siap Master ({validRows.length} Valid)</span>
        </button>
      </div>
    </div>
  )
}
