'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Plus, Upload, Download, Trash2, FileSpreadsheet } from 'lucide-react'
import { showToast } from '@/components/toast'
import KaderStepperHeader, {
  type SubKategoriStatsMap
} from '@/components/kader3b/KaderStepperHeader'
import KaderMobileCardList from '@/components/kader3b/KaderMobileCardList'
import KaderDesktopTable from '@/components/kader3b/KaderDesktopTable'
import AdminPinModal from '@/components/kader3b/AdminPinModal'
import {
  ALL_SUB_KATEGORI_KEYS,
  OFFICIAL_POSYANDU_OPTIONS,
  type KaderSubKategoriKey,
  type KaderTabKey,
  type KaderDraftRow,
  type KaderThreeBuckets,
  getDraftStorageKey,
  createEmptyKaderRow,
  convertRowSubKategori,
  validateAll3BBuckets,
  parseRawKaderExcelFile,
  exportKaderExcelSiapMaster
} from '@/lib/kader3b'

export const dynamic = 'force-dynamic'

const ACTIVE_PREFS_KEY = 'sppg_kader3b_last_selection_v2'
const ADMIN_SESSION_KEY = 'sppg_kader3b_admin_unlocked_v1'

function isAllowedPosyandu(name: string): boolean {
  return (OFFICIAL_POSYANDU_OPTIONS as readonly string[]).includes(name)
}

function createEmptyBuckets(): KaderThreeBuckets {
  return {
    'POS - Ibu Hamil': [],
    'POS - Ibu Menyusui': [],
    'POS - Balita': []
  }
}

function flushBucketsToStorage(posyandu: string, buckets: KaderThreeBuckets) {
  if (typeof window === 'undefined' || !posyandu) return
  for (const subKat of ALL_SUB_KATEGORI_KEYS) {
    try {
      const key = getDraftStorageKey(posyandu, subKat)
      localStorage.setItem(key, JSON.stringify(buckets[subKat] || []))
    } catch (err) {
      console.warn('Gagal simpan draft localStorage:', err)
    }
  }
}

export default function PortalKader3BPage() {
  // ─── Stepper & Admin PIN State ───────────────────────────
  const [selectedPosyandu, setSelectedPosyandu] = useState<string>(OFFICIAL_POSYANDU_OPTIONS[0])
  const [activeTab, setActiveTab] = useState<KaderTabKey>('POS - Balita')
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(false)
  const [showPinModal, setShowPinModal] = useState<boolean>(false)

  // ─── Single Source of Truth: 3 Buckets per Posyandu ──────
  const [buckets, setBuckets] = useState<KaderThreeBuckets>(createEmptyBuckets)
  const [hasLoadedDraft, setHasLoadedDraft] = useState<boolean>(false)
  const [lastSavedText, setLastSavedText] = useState<string>('')
  const [rowFilter, setRowFilter] = useState<'all' | 'valid' | 'invalid'>('all')
  const [isImportingExcel, setIsImportingExcel] = useState<boolean>(false)

  const excelInputRef = useRef<HTMLInputElement>(null)
  const draftSnapshotRef = useRef<{
    posyandu: string
    buckets: KaderThreeBuckets
    loaded: boolean
  }>({
    posyandu: '',
    buckets: createEmptyBuckets(),
    loaded: false
  })

  // ─── 1. Restore Preferences & Admin Session on Mount ─────
  useEffect(() => {
    try {
      const adminSession = sessionStorage.getItem(ADMIN_SESSION_KEY)
      const unlocked = adminSession === 'true'
      setIsAdminUnlocked(unlocked)

      const raw = localStorage.getItem(ACTIVE_PREFS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (parsed?.posyandu && isAllowedPosyandu(String(parsed.posyandu))) {
        setSelectedPosyandu(String(parsed.posyandu))
      }
      if (
        parsed?.subKat === 'POS - Ibu Hamil' ||
        parsed?.subKat === 'POS - Ibu Menyusui' ||
        parsed?.subKat === 'POS - Balita' ||
        (parsed?.subKat === 'ALL_3B' && unlocked)
      ) {
        setActiveTab(parsed.subKat)
      }
    } catch {}
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      localStorage.setItem(
        ACTIVE_PREFS_KEY,
        JSON.stringify({ posyandu: selectedPosyandu, subKat: activeTab })
      )
    } catch {}
  }, [selectedPosyandu, activeTab])

  // ─── 2. Load All 3 Buckets From localStorage on Posyandu Change
  useEffect(() => {
    if (typeof window === 'undefined') return
    setHasLoadedDraft(false)

    const loaded: KaderThreeBuckets = createEmptyBuckets()
    let hasAnyExistingKey = false

    for (const subKat of ALL_SUB_KATEGORI_KEYS) {
      try {
        const raw = localStorage.getItem(getDraftStorageKey(selectedPosyandu, subKat))
        if (raw !== null) {
          hasAnyExistingKey = true
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) {
            loaded[subKat] = parsed
          }
        }
      } catch {}
    }

    // Seed 1 starter row for Balita only when Posyandu has never had any draft
    if (!hasAnyExistingKey) {
      loaded['POS - Balita'] = [createEmptyKaderRow('POS - Balita')]
    }

    draftSnapshotRef.current = {
      posyandu: selectedPosyandu,
      buckets: loaded,
      loaded: true
    }
    setBuckets(loaded)
    setHasLoadedDraft(true)
    setLastSavedText(hasAnyExistingKey ? 'Draft lokal dimuat' : 'Draft baru siap diisi')
  }, [selectedPosyandu])

  // ─── 3. Debounced Auto-Save All 3 Buckets (450ms) + Flush
  useEffect(() => {
    if (!hasLoadedDraft || typeof window === 'undefined') return
    draftSnapshotRef.current = {
      posyandu: selectedPosyandu,
      buckets,
      loaded: true
    }

    const timer = setTimeout(() => {
      flushBucketsToStorage(selectedPosyandu, buckets)
      const nowJam = new Date().toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit'
      })
      setLastSavedText(`Tersimpan otomatis ${nowJam} WIB`)
    }, 450)

    return () => clearTimeout(timer)
  }, [buckets, hasLoadedDraft, selectedPosyandu])

  useEffect(() => {
    const flushNow = () => {
      const snap = draftSnapshotRef.current
      if (!snap.loaded || !snap.posyandu) return
      flushBucketsToStorage(snap.posyandu, snap.buckets)
    }
    window.addEventListener('pagehide', flushNow)
    return () => {
      window.removeEventListener('pagehide', flushNow)
      flushNow()
    }
  }, [])

  // ─── 4. Unified Cross-Category Validation via useMemo ────
  const validationSummary = useMemo(() => validateAll3BBuckets(buckets), [buckets])

  const subKategoriCounts = useMemo<SubKategoriStatsMap>(() => {
    const counts: SubKategoriStatsMap = {}
    for (const subKat of ALL_SUB_KATEGORI_KEYS) {
      const list = validationSummary.bySubKat[subKat] || []
      const valid = list.filter((r) => r.validation.isValid).length
      counts[subKat] = {
        total: list.length,
        valid,
        invalid: list.length - valid
      }
    }
    return counts
  }, [validationSummary])

  const all3BStats = useMemo(() => {
    const combined = validationSummary.combined
    const valid = combined.filter((r) => r.validation.isValid).length
    return {
      total: combined.length,
      valid,
      invalid: combined.length - valid
    }
  }, [validationSummary])

  // Active rows shown in table / mobile cards
  const activeValidatedRows = useMemo(() => {
    if (activeTab === 'ALL_3B') return validationSummary.combined
    return validationSummary.bySubKat[activeTab] || []
  }, [activeTab, validationSummary])

  const validRows = useMemo(
    () => activeValidatedRows.filter((v) => v.validation.isValid),
    [activeValidatedRows]
  )
  const invalidRows = useMemo(
    () => activeValidatedRows.filter((v) => !v.validation.isValid),
    [activeValidatedRows]
  )

  const filteredValidatedRows = useMemo(() => {
    if (rowFilter === 'valid') return validRows
    if (rowFilter === 'invalid') return invalidRows
    return activeValidatedRows
  }, [activeValidatedRows, validRows, invalidRows, rowFilter])

  const allValidItemsForExport = useMemo(
    () =>
      validationSummary.combined
        .filter((r) => r.validation.isValid)
        .map((r) => ({ row: r.row, subKat: r.subKat })),
    [validationSummary]
  )

  // ─── Navigation & Admin PIN Handlers ─────────────────────
  const handleChangePosyandu = useCallback((nextPosyandu: string) => {
    // Flush current Posyandu buckets before switching so zero edits are lost
    const snap = draftSnapshotRef.current
    if (snap.loaded && snap.posyandu) {
      flushBucketsToStorage(snap.posyandu, snap.buckets)
    }
    setSelectedPosyandu(nextPosyandu)
  }, [])

  const handleSelectTab = useCallback(
    (tab: KaderTabKey) => {
      if (tab === 'ALL_3B' && !isAdminUnlocked) {
        setShowPinModal(true)
        return
      }
      setActiveTab(tab)
      setRowFilter('all')
    },
    [isAdminUnlocked]
  )

  const handlePinVerified = useCallback(() => {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
    } catch {}
    setIsAdminUnlocked(true)
    setShowPinModal(false)
    setActiveTab('ALL_3B')
    setRowFilter('all')
    showToast('Mode Admin (3B Semua) dibuka!', 'success')
  }, [])

  const handleLockAdmin = useCallback(() => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY)
    } catch {}
    setIsAdminUnlocked(false)
    if (activeTab === 'ALL_3B') {
      setActiveTab('POS - Balita')
      setRowFilter('all')
    }
    showToast('Mode Admin dikunci kembali.', 'success')
  }, [activeTab])

  // ─── Two-Way Sync CRUD Handlers (Directly Mutate Buckets) ─
  const handleAddRow = useCallback(() => {
    const targetSub: KaderSubKategoriKey =
      activeTab === 'ALL_3B' ? 'POS - Balita' : activeTab
    setBuckets((prev) => ({
      ...prev,
      [targetSub]: [...(prev[targetSub] || []), createEmptyKaderRow(targetSub)]
    }))
    setRowFilter((prev) => (prev === 'valid' ? 'all' : prev))
    showToast(
      `Baris baru ditambahkan (${targetSub.replace('POS - ', '')}).`,
      'success'
    )
  }, [activeTab])

  const handleUpdateCell = useCallback(
    (subKat: KaderSubKategoriKey, rowId: string, patch: Partial<KaderDraftRow>) => {
      setBuckets((prev) => ({
        ...prev,
        [subKat]: (prev[subKat] || []).map((r) => (r.id === rowId ? { ...r, ...patch } : r))
      }))
    },
    []
  )

  const handleChangeRowSubKat = useCallback(
    (fromSubKat: KaderSubKategoriKey, rowId: string, toSubKat: KaderSubKategoriKey) => {
      if (fromSubKat === toSubKat) return
      setBuckets((prev) => {
        const sourceList = prev[fromSubKat] || []
        const targetRow = sourceList.find((r) => r.id === rowId)
        if (!targetRow) return prev
        const converted = convertRowSubKategori(targetRow, toSubKat)
        return {
          ...prev,
          [fromSubKat]: sourceList.filter((r) => r.id !== rowId),
          [toSubKat]: [...(prev[toSubKat] || []), converted]
        }
      })
      showToast(
        `Baris dipindahkan ke ${toSubKat.replace('POS - ', '')}.`,
        'success'
      )
    },
    []
  )

  const handleDeleteRow = useCallback((subKat: KaderSubKategoriKey, rowId: string) => {
    setBuckets((prev) => ({
      ...prev,
      [subKat]: (prev[subKat] || []).filter((r) => r.id !== rowId)
    }))
  }, [])

  const handleClearDraft = () => {
    if (activeValidatedRows.length === 0) return
    const label =
      activeTab === 'ALL_3B'
        ? `SELURUH (${activeValidatedRows.length}) data 3B di ${selectedPosyandu}`
        : `${activeValidatedRows.length} baris ${activeTab.replace('POS - ', '')} di ${selectedPosyandu}`
    if (!confirm(`Kosongkan ${label}?`)) return

    if (activeTab === 'ALL_3B') {
      setBuckets(createEmptyBuckets())
    } else {
      setBuckets((prev) => ({
        ...prev,
        [activeTab]: [createEmptyKaderRow(activeTab)]
      }))
    }
    setRowFilter('all')
    showToast('Draft berhasil dikosongkan.', 'success')
  }

  // ─── Raw Kader Excel Import (Supports Single Tab & ALL_3B) ─
  const handleImportKaderExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setIsImportingExcel(true)
    try {
      const result = await parseRawKaderExcelFile(file, activeTab)
      if (result.totalCount === 0) {
        showToast({
          type: 'warning',
          title: 'Data Tidak Ditemukan',
          message: 'Pastikan file Excel memiliki kolom Nama / NIK / Tanggal Lahir.'
        })
        return
      }

      const nextBuckets: KaderThreeBuckets = {
        'POS - Ibu Hamil': [...buckets['POS - Ibu Hamil']],
        'POS - Ibu Menyusui': [...buckets['POS - Ibu Menyusui']],
        'POS - Balita': [...buckets['POS - Balita']]
      }

      for (const subKat of ALL_SUB_KATEGORI_KEYS) {
        const incoming = result.rowsBySubKat[subKat] || []
        if (incoming.length === 0) continue

        const curr = nextBuckets[subKat]
        const hasOnlyBlankRow =
          curr.length === 1 &&
          !curr[0].nama_lengkap.trim() &&
          !curr[0].identity_code.trim() &&
          !curr[0].tanggal_lahir

        nextBuckets[subKat] = hasOnlyBlankRow ? incoming : [...curr, ...incoming]
      }

      setBuckets(nextBuckets)
      setRowFilter('all')

      const revalidated = validateAll3BBuckets(nextBuckets)
      const targetChecked =
        activeTab === 'ALL_3B' ? revalidated.combined : revalidated.bySubKat[activeTab]
      const inv = targetChecked.filter((r) => !r.validation.isValid).length
      const val = targetChecked.length - inv

      showToast({
        type: inv > 0 ? 'warning' : 'success',
        title: `Impor ${result.totalCount} Baris Selesai`,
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

  // ─── Dual Excel Export Handlers ──────────────────────────
  const handleExportSingleCategory = () => {
    if (activeTab === 'ALL_3B') return
    const items = validRows.map((v) => ({ row: v.row, subKat: activeTab }))
    if (items.length === 0) {
      showToast({
        type: 'warning',
        title: 'Belum Ada Baris Valid',
        message: `Perbaiki minimal 1 baris di ${activeTab.replace('POS - ', '')} hingga berstatus Valid.`
      })
      return
    }

    const filename = exportKaderExcelSiapMaster(items, {
      posyanduName: selectedPosyandu,
      mode: 'single',
      subKat: activeTab
    })

    showToast({
      type: 'success',
      title: 'Excel Kategori Diunduh!',
      message: `${items.length} data valid diekspor ke ${filename}.`
    })
  }

  const handleExportAll3B = () => {
    if (allValidItemsForExport.length === 0) {
      showToast({
        type: 'warning',
        title: 'Belum Ada Data 3B Valid',
        message: 'Minimal 1 data di Ibu Hamil, Ibu Menyusui, atau Balita harus berstatus Valid.'
      })
      return
    }

    const filename = exportKaderExcelSiapMaster(allValidItemsForExport, {
      posyanduName: selectedPosyandu,
      mode: 'all'
    })

    showToast({
      type: 'success',
      title: 'Excel Semua 3B Diunduh!',
      message:
        all3BStats.invalid > 0
          ? `${allValidItemsForExport.length} data valid gabungan diekspor ke ${filename} (${all3BStats.invalid} baris belum valid dilewati).`
          : `${allValidItemsForExport.length} data valid gabungan diekspor ke ${filename}.`
    })
  }

  const isAll3BMode = activeTab === 'ALL_3B'
  const activeTabLabel = isAll3BMode ? '3B Semua (Gabungan Admin)' : activeTab.replace('POS - ', '')
  const singleValidCount = isAll3BMode ? 0 : validRows.length

  return (
    <div className="w-full max-w-[1440px] mx-auto overflow-x-hidden space-y-4 md:space-y-6 pb-8 md:pb-14">
      {/* Header + Step 1 (5 Posyandu) + Step 2 (4 Sub-Kategori Cards inc. Admin 3B Semua) */}
      <KaderStepperHeader
        selectedPosyandu={selectedPosyandu}
        onChangePosyandu={handleChangePosyandu}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isAdminUnlocked={isAdminUnlocked}
        onLockAdmin={handleLockAdmin}
        lastSavedText={lastSavedText}
        subKategoriCounts={subKategoriCounts}
        all3BStats={all3BStats}
      />

      {/* Step 3: Workspace Pre-Verifikasi (Mobile Cards + Desktop Table) */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6 space-y-4">
        {/* Desktop Toolbar with Dual Excel Download Buttons */}
        <div className="hidden md:flex md:flex-wrap md:items-center justify-between gap-3 pb-4 border-b border-slate-200">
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

            {activeValidatedRows.length > 0 && (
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

          {/* Dual Download Excel Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {!isAll3BMode && (
              <button
                type="button"
                onClick={handleExportSingleCategory}
                disabled={singleValidCount === 0}
                className="h-10 px-4 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <Download size={15} />
                <span>
                  Download Excel Kategori Ini ({activeTabLabel}: {singleValidCount})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportAll3B}
              disabled={allValidItemsForExport.length === 0}
              className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Download size={15} />
              <span>
                Download Excel Semua 3B ({allValidItemsForExport.length} Total Valid)
              </span>
            </button>
          </div>
        </div>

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
            <span
              className={`px-2.5 py-1 rounded-lg border font-bold ${
                isAll3BMode
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-900'
              }`}
            >
              3B · {activeTabLabel}
            </span>
            {activeValidatedRows.length > 0 && (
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
              Semua ({activeValidatedRows.length})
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

        {/* Empty State or Split Mobile/Desktop Views */}
        {filteredValidatedRows.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
            <FileSpreadsheet size={30} className="mx-auto text-slate-400" />
            <p className="text-sm font-bold text-slate-800">
              {activeValidatedRows.length === 0
                ? 'Belum ada data warga pada tampilan ini'
                : 'Tidak ada data pada filter ini'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Tekan tombol <strong>+ Tambah Data</strong> untuk mengisi manual atau{' '}
              <strong>Impor Excel</strong> untuk mengecek file Excel kader.
            </p>
          </div>
        ) : (
          <>
            <KaderMobileCardList
              items={filteredValidatedRows}
              isAll3BMode={isAll3BMode}
              onUpdateCell={handleUpdateCell}
              onChangeRowSubKat={handleChangeRowSubKat}
              onDeleteRow={handleDeleteRow}
            />
            <KaderDesktopTable
              items={filteredValidatedRows}
              activeTab={activeTab}
              onUpdateCell={handleUpdateCell}
              onChangeRowSubKat={handleChangeRowSubKat}
              onDeleteRow={handleDeleteRow}
            />
          </>
        )}

        {/* Helpful Footer Legend */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
          <div className="space-y-0.5">
            <p className="font-bold text-slate-800">Panduan Pra-Verifikasi Cepat Kader &amp; Admin:</p>
            <p>
              Digit ke-7 s/d 12 NIK (`DDMMYY`, +40 untuk perempuan) dicocokkan langsung dengan Tanggal Lahir &amp; Jenis Kelamin. Perubahan di mode <strong>3B Semua</strong> otomatis tersinkron ke kategori masing-masing.
            </p>
          </div>
          {invalidRows.length > 0 && (
            <span className="shrink-0 px-3 py-1.5 rounded-lg bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold self-start sm:self-auto">
              {invalidRows.length} data masih perlu dicek
            </span>
          )}
        </div>
      </section>

      {/* Mobile Sticky Bottom Action Bar with Dual Download Options */}
      <div className="md:hidden sticky bottom-2 z-30 w-full max-w-full bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-2.5 shadow-[0_8px_24px_rgba(15,23,42,0.12)] space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleAddRow}
            className="h-10 px-3 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <Plus size={15} />
            <span>+ Tambah Data</span>
          </button>

          <button
            type="button"
            onClick={() => excelInputRef.current?.click()}
            disabled={isImportingExcel}
            className="h-10 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <Upload size={14} className="text-blue-700" />
            <span>{isImportingExcel ? 'Membaca...' : 'Impor Excel'}</span>
          </button>
        </div>

        <div className={`grid gap-2 ${!isAll3BMode ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {!isAll3BMode && (
            <button
              type="button"
              onClick={handleExportSingleCategory}
              disabled={singleValidCount === 0}
              className="h-11 px-2.5 rounded-xl border border-emerald-600 bg-emerald-50 hover:bg-emerald-100 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 text-emerald-900 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <Download size={14} className="shrink-0" />
              <span className="truncate">
                {activeTabLabel} ({singleValidCount})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportAll3B}
            disabled={allValidItemsForExport.length === 0}
            className="h-11 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 active:scale-[0.99] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Download size={15} className="shrink-0" />
            <span className="truncate">
              Semua 3B ({allValidItemsForExport.length} Valid)
            </span>
          </button>
        </div>
      </div>

      {/* Admin PIN Modal (PIN: 1922) */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onVerified={handlePinVerified}
      />
    </div>
  )
}
