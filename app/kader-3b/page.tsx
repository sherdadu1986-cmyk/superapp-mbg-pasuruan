'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Plus, Download, Trash2, Users, FileText } from 'lucide-react'
import { showToast } from '@/components/toast'
import KaderStickyTopBar, {
  type StickyTabCounts
} from '@/components/kader3b/KaderStickyTopBar'
import KaderCompactList from '@/components/kader3b/KaderCompactList'
import KaderFormDrawerModal from '@/components/kader3b/KaderFormDrawerModal'
import DownloadExcelModal from '@/components/kader3b/DownloadExcelModal'
import KaderPdfPreviewModal from '@/components/kader3b/KaderPdfPreviewModal'
import AdminPinModal from '@/components/kader3b/AdminPinModal'
import {
  ALL_SUB_KATEGORI_KEYS,
  OFFICIAL_POSYANDU_OPTIONS,
  type KaderSubKategoriKey,
  type KaderTabKey,
  type KaderDraftRow,
  type KaderThreeBuckets,
  type ValidatedKaderRow,
  getDraftStorageKey,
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
  // ─── Navigation & Admin PIN State ────────────────────────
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

  // ─── Focused Drawer / Modal Form & Download Picker ───────
  const [formModalState, setFormModalState] = useState<{
    isOpen: boolean
    mode: 'add' | 'edit'
    row: KaderDraftRow | null
    subKat: KaderSubKategoriKey
  }>({
    isOpen: false,
    mode: 'add',
    row: null,
    subKat: 'POS - Balita'
  })
  const [showDownloadModal, setShowDownloadModal] = useState<boolean>(false)
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState<boolean>(false)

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

    draftSnapshotRef.current = {
      posyandu: selectedPosyandu,
      buckets: loaded,
      loaded: true
    }
    setBuckets(loaded)
    setHasLoadedDraft(true)
    setLastSavedText(hasAnyExistingKey ? 'Draft dimuat' : 'Siap diisi')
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
      setLastSavedText(`Tersimpan ${nowJam}`)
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

  const validStats = useMemo(() => {
    const bumil = validationSummary.bySubKat['POS - Ibu Hamil']
    const busui = validationSummary.bySubKat['POS - Ibu Menyusui']
    const balita = validationSummary.bySubKat['POS - Balita']
    const all = validationSummary.combined

    const bumilValid = bumil.filter((r) => r.validation.isValid).length
    const busuiValid = busui.filter((r) => r.validation.isValid).length
    const balitaValid = balita.filter((r) => r.validation.isValid).length
    const allValid = all.filter((r) => r.validation.isValid).length

    return {
      bumilValid,
      bumilTotal: bumil.length,
      busuiValid,
      busuiTotal: busui.length,
      balitaValid,
      balitaTotal: balita.length,
      allValid,
      allTotal: all.length
    }
  }, [validationSummary])

  const tabCounts = useMemo<StickyTabCounts>(
    () => ({
      bumil: validStats.bumilTotal,
      busui: validStats.busuiTotal,
      balita: validStats.balitaTotal,
      all: validStats.allTotal
    }),
    [validStats]
  )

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
    showToast('Mode Admin (Semua 3B) dibuka!', 'success')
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

  // ─── Modal Form Add / Edit / Save / Delete Handlers ──────
  const handleOpenAddModal = useCallback(() => {
    const defaultSubKat: KaderSubKategoriKey =
      activeTab === 'ALL_3B' ? 'POS - Balita' : activeTab
    setFormModalState({
      isOpen: true,
      mode: 'add',
      row: null,
      subKat: defaultSubKat
    })
  }, [activeTab])

  const handleOpenEditModal = useCallback((item: ValidatedKaderRow) => {
    setFormModalState({
      isOpen: true,
      mode: 'edit',
      row: item.row,
      subKat: item.subKat
    })
  }, [])

  const handleSaveFromModal = useCallback(
    (
      savedRow: KaderDraftRow,
      targetSubKat: KaderSubKategoriKey,
      originalSubKat: KaderSubKategoriKey
    ) => {
      setBuckets((prev) => {
        if (formModalState.mode === 'add') {
          return {
            ...prev,
            [targetSubKat]: [...(prev[targetSubKat] || []), savedRow]
          }
        }

        // Edit mode: same bucket vs moved across buckets in ALL_3B mode
        if (targetSubKat === originalSubKat) {
          return {
            ...prev,
            [targetSubKat]: (prev[targetSubKat] || []).map((r) =>
              r.id === savedRow.id ? savedRow : r
            )
          }
        }

        const converted = convertRowSubKategori(savedRow, targetSubKat)
        return {
          ...prev,
          [originalSubKat]: (prev[originalSubKat] || []).filter(
            (r) => r.id !== savedRow.id
          ),
          [targetSubKat]: [...(prev[targetSubKat] || []), converted]
        }
      })

      setFormModalState((prev) => ({ ...prev, isOpen: false }))
      showToast('Data berhasil disimpan.', 'success')
    },
    [formModalState.mode]
  )

  const handleDeleteItem = useCallback(
    (subKat: KaderSubKategoriKey, rowId: string) => {
      setBuckets((prev) => ({
        ...prev,
        [subKat]: (prev[subKat] || []).filter((r) => r.id !== rowId)
      }))
      showToast('Data dihapus.', 'success')
    },
    []
  )

  const handleClearDraft = () => {
    if (activeValidatedRows.length === 0) return
    const label =
      activeTab === 'ALL_3B'
        ? `SELURUH (${activeValidatedRows.length}) data 3B di ${selectedPosyandu}`
        : `${activeValidatedRows.length} data ${activeTab.replace('POS - ', '')} di ${selectedPosyandu}`
    if (!confirm(`Hapus ${label}?`)) return

    if (activeTab === 'ALL_3B') {
      setBuckets(createEmptyBuckets())
    } else {
      setBuckets((prev) => ({
        ...prev,
        [activeTab]: []
      }))
    }
    setRowFilter('all')
    showToast('Daftar berhasil dikosongkan.', 'success')
  }

  // ─── Raw Kader Excel Import ──────────────────────────────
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
        nextBuckets[subKat] = [...nextBuckets[subKat], ...incoming]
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
        title: `Impor ${result.totalCount} Data Selesai`,
        message:
          inv > 0
            ? `${val} valid, ${inv} data perlu dicek.`
            : `Seluruh ${val} data valid dan siap ekspor.`
      })
    } catch (err: any) {
      console.error('Import Excel Kader error:', err)
      showToast({
        type: 'error',
        title: 'Gagal Membaca Excel',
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
        title: 'Belum Ada Data Valid',
        message: 'Lengkapi minimal 1 data hingga berstatus Valid.'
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
      title: 'Excel Kategori Diunduh',
      message: `${items.length} data valid diekspor ke ${filename}.`
    })
  }

  const handleExportAll3B = () => {
    if (allValidItemsForExport.length === 0) {
      showToast({
        type: 'warning',
        title: 'Belum Ada Data 3B Valid',
        message: 'Minimal 1 data harus berstatus Valid.'
      })
      return
    }

    const filename = exportKaderExcelSiapMaster(allValidItemsForExport, {
      posyanduName: selectedPosyandu,
      mode: 'all'
    })

    showToast({
      type: 'success',
      title: 'Excel Semua 3B Diunduh',
      message: `${allValidItemsForExport.length} data valid diekspor ke ${filename}.`
    })
  }

  const isAll3BMode = activeTab === 'ALL_3B'
  const singleValidCount = isAll3BMode ? 0 : validRows.length

  return (
    <div className="w-full overflow-x-clip print:overflow-visible">
      {/* Hidden File Input for Excel Import */}
      <input
        ref={excelInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleImportKaderExcel}
        className="hidden"
      />

      {/* Sticky Compact Top Bar */}
      <KaderStickyTopBar
        selectedPosyandu={selectedPosyandu}
        onChangePosyandu={handleChangePosyandu}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        isAdminUnlocked={isAdminUnlocked}
        onLockAdmin={handleLockAdmin}
        isImportingExcel={isImportingExcel}
        onTriggerImport={() => excelInputRef.current?.click()}
        onOpenDownload={() => setShowDownloadModal(true)}
        onOpenPdfPreview={() => setShowPdfPreviewModal(true)}
        lastSavedText={lastSavedText}
        tabCounts={tabCounts}
      />

      {/* Main Content Body on Clean Slate-50 */}
      <div className="no-print -mx-4 -mb-4 md:-mx-6 md:-mb-6 lg:-mx-8 lg:-mb-8 px-3 sm:px-4 md:px-6 lg:px-8 pt-3 pb-24 md:pb-10 bg-slate-50 min-h-[calc(100vh-8rem)]">
        <div className="max-w-3xl mx-auto space-y-3">
          {/* Compact Valid Count Breakdown per Category */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">Bumil Valid</span>
              <span className="text-xs font-semibold tabular-nums text-emerald-700">
                {validStats.bumilValid}
                <span className="text-slate-400 font-normal"> / {validStats.bumilTotal}</span>
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">Busui Valid</span>
              <span className="text-xs font-semibold tabular-nums text-emerald-700">
                {validStats.busuiValid}
                <span className="text-slate-400 font-normal"> / {validStats.busuiTotal}</span>
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">Balita Valid</span>
              <span className="text-xs font-semibold tabular-nums text-emerald-700">
                {validStats.balitaValid}
                <span className="text-slate-400 font-normal"> / {validStats.balitaTotal}</span>
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-1.5">
              <span className="text-[11px] text-emerald-800 font-semibold">Total Valid</span>
              <span className="text-xs font-bold tabular-nums text-emerald-700">
                {validStats.allValid}
                <span className="text-emerald-600/70 font-normal"> / {validStats.allTotal}</span>
              </span>
            </div>
          </div>

          {/* Compact Filter Strip & Desktop Add Button */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 flex-1 sm:flex-initial">
              <button
                type="button"
                onClick={() => setRowFilter('all')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  rowFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Semua ({activeValidatedRows.length})
              </button>
              <button
                type="button"
                onClick={() => setRowFilter('valid')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  rowFilter === 'valid'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Valid ({validRows.length})
              </button>
              <button
                type="button"
                onClick={() => setRowFilter('invalid')}
                className={`flex-1 sm:flex-initial px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  rowFilter === 'invalid'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Perlu Cek ({invalidRows.length})
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {activeValidatedRows.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearDraft}
                  title="Kosongkan daftar ini"
                  className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 text-slate-500 text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span className="hidden sm:inline">Kosongkan</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="hidden md:inline-flex h-9 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium items-center gap-1.5 shadow-2xs transition cursor-pointer"
              >
                <Plus size={15} />
                <span>Tambah Data</span>
              </button>
            </div>
          </div>

          {/* Compact List or Minimalist Empty State */}
          {filteredValidatedRows.length === 0 ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Users size={18} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-800">
                  {activeValidatedRows.length === 0
                    ? 'Belum ada data di kategori ini'
                    : 'Tidak ada data sesuai filter'}
                </p>
                <p className="text-xs text-slate-500">
                  {activeValidatedRows.length === 0
                    ? 'Tekan "+ Tambah Data" untuk mengisi atau "Impor Excel".'
                    : 'Pilih filter "Semua" untuk melihat seluruh daftar.'}
                </p>
              </div>
              {activeValidatedRows.length === 0 && (
                <button
                  type="button"
                  onClick={handleOpenAddModal}
                  className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Tambah Data</span>
                </button>
              )}
            </div>
          ) : (
            <KaderCompactList
              items={filteredValidatedRows}
              showSubKatBadge={isAll3BMode}
              onSelectItem={handleOpenEditModal}
              onDeleteItem={handleDeleteItem}
            />
          )}
        </div>
      </div>

      {/* Sticky Bottom Action Bar di HP */}
      <div className="no-print md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 p-3 flex gap-2 z-30">
        <button
          type="button"
          onClick={() => setShowDownloadModal(true)}
          className="flex-1 h-11 px-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Download size={15} className="text-emerald-600 shrink-0" />
          <span className="truncate">Excel</span>
        </button>

        <button
          type="button"
          onClick={() => setShowPdfPreviewModal(true)}
          className="flex-1 h-11 px-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <FileText size={15} className="text-rose-600 shrink-0" />
          <span className="truncate">PDF</span>
        </button>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="flex-[1.3] h-11 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
        >
          <Plus size={16} className="shrink-0" />
          <span className="truncate">Tambah Data</span>
        </button>
      </div>

      {/* Focused Add / Edit Form Modal / Bottom Sheet */}
      <KaderFormDrawerModal
        isOpen={formModalState.isOpen}
        mode={formModalState.mode}
        initialRow={formModalState.row}
        initialSubKat={formModalState.subKat}
        allowSubKatSwitch={isAll3BMode}
        buckets={buckets}
        onClose={() => setFormModalState((prev) => ({ ...prev, isOpen: false }))}
        onSave={handleSaveFromModal}
      />

      {/* Download Excel Options Modal / Bottom Sheet */}
      <DownloadExcelModal
        isOpen={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        selectedPosyandu={selectedPosyandu}
        activeTab={activeTab}
        singleValidCount={singleValidCount}
        allValidCount={allValidItemsForExport.length}
        onDownloadSingle={handleExportSingleCategory}
        onDownloadAll={handleExportAll3B}
      />

      {/* Printable A4 Lampiran PDF Preview & Direct Export Modal */}
      <KaderPdfPreviewModal
        isOpen={showPdfPreviewModal}
        onClose={() => setShowPdfPreviewModal(false)}
        posyanduName={selectedPosyandu}
        activeTab={activeTab}
        bySubKat={validationSummary.bySubKat}
      />

      {/* Admin PIN Modal (PIN: 1922) */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onVerified={handlePinVerified}
      />
    </div>
  )
}
