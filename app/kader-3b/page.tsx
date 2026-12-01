'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  Plus,
  Download,
  Trash2,
  Users,
  FileText,
  UploadCloud,
  AlertTriangle,
  Loader2,
  ShieldCheck
} from 'lucide-react'
import { showToast } from '@/components/toast'
import { supabase } from '@/lib/supabase'
import KaderStickyTopBar, {
  type StickyTabCounts
} from '@/components/kader3b/KaderStickyTopBar'
import KaderCompactList from '@/components/kader3b/KaderCompactList'
import KaderFormDrawerModal from '@/components/kader3b/KaderFormDrawerModal'
import DownloadExcelModal from '@/components/kader3b/DownloadExcelModal'
import KaderPdfPreviewModal from '@/components/kader3b/KaderPdfPreviewModal'
import AdminPinModal from '@/components/kader3b/AdminPinModal'
import AdminPushMasterModal from '@/components/kader3b/AdminPushMasterModal'
import KaderMultiPosyanduMonitoringModal from '@/components/kader3b/KaderMultiPosyanduMonitoringModal'
import {
  OFFICIAL_POSYANDU_OPTIONS,
  type KaderSubKategoriKey,
  type KaderTabKey,
  type KaderDraftRow,
  type KaderThreeBuckets,
  type ValidatedKaderRow,
  validateAll3BBuckets,
  parseRawKaderExcelFile,
  exportKaderExcelSiapMaster
} from '@/lib/kader3b'
import {
  KADER_STAGING_TABLE,
  createEmptyKaderBuckets,
  fetchKaderStagingByPosyandu,
  insertKaderStagingRow,
  bulkInsertKaderStagingRows,
  updateKaderStagingRow,
  deleteKaderStagingRow,
  clearKaderStagingByTab,
  markKaderStagingSyncedToMaster,
  pushValidKaderRowsToMaster
} from '@/lib/kader3bSupabase'

export const dynamic = 'force-dynamic'

const ADMIN_SESSION_KEY = 'sppg_kader3b_admin_unlocked_v1'

export default function PortalKader3BPage() {
  // ─── Navigation & Admin PIN State ────────────────────────
  const [selectedPosyandu, setSelectedPosyandu] = useState<string>(OFFICIAL_POSYANDU_OPTIONS[0])
  const [activeTab, setActiveTab] = useState<KaderTabKey>('POS - Balita')
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(false)
  const [showPinModal, setShowPinModal] = useState<boolean>(false)

  // ─── Cloud Staging State (`kader_3b_staging` Supabase) ──
  const [buckets, setBuckets] = useState<KaderThreeBuckets>(createEmptyKaderBuckets)
  const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(true)
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false)
  const [cloudError, setCloudError] = useState<string>('')
  const [lastSavedText, setLastSavedText] = useState<string>(
    'Tersimpan di Cloud • Bisa diakses semua kader'
  )
  const [rowFilter, setRowFilter] = useState<'all' | 'valid' | 'invalid'>('all')
  const [isImportingExcel, setIsImportingExcel] = useState<boolean>(false)

  // ─── Modals ──────────────────────────────────────────────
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
  const [showPushMasterModal, setShowPushMasterModal] = useState<boolean>(false)
  const [showMultiMonitorModal, setShowMultiMonitorModal] = useState<boolean>(false)
  const [isAdminRoleAllowed, setIsAdminRoleAllowed] = useState<boolean>(false)

  const excelInputRef = useRef<HTMLInputElement>(null)

  // Restore Admin session unlock (PIN 1922) & check Admin / Kepala SPPG role
  useEffect(() => {
    let active = true
    const initRoleAndSession = async () => {
      try {
        const unlocked = sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
        if (active) setIsAdminUnlocked(unlocked)
      } catch {}

      try {
        const storedRole = (
          sessionStorage.getItem('sppg_user_role') ||
          localStorage.getItem('sppg_user_role') ||
          ''
        )
          .trim()
          .toLowerCase()

        if (storedRole) {
          if (active) {
            setIsAdminRoleAllowed(['admin', 'kepala_sppg', 'superadmin'].includes(storedRole))
          }
          return
        }

        const { data } = await supabase.auth.getSession()
        const sessionRole = String(
          data?.session?.user?.user_metadata?.role ||
            data?.session?.user?.app_metadata?.role ||
            ''
        )
          .trim()
          .toLowerCase()

        if (sessionRole) {
          if (active) {
            setIsAdminRoleAllowed(['admin', 'kepala_sppg', 'superadmin'].includes(sessionRole))
          }
          return
        }

        // Default institutional SPPG dashboard profile is Kepala SPPG
        if (active) setIsAdminRoleAllowed(true)
      } catch {
        if (active) setIsAdminRoleAllowed(true)
      }
    }

    initRoleAndSession()
    return () => {
      active = false
    }
  }, [])

  // Fetch staging rows directly from Supabase `kader_3b_staging`
  const loadPosyanduStaging = useCallback(
    async (posyandu: string, opts?: { silent?: boolean }) => {
      if (!opts?.silent) {
        setIsLoadingCloud(true)
      } else {
        setIsSyncingCloud(true)
      }

      try {
        const fetched = await fetchKaderStagingByPosyandu(posyandu)
        setBuckets(fetched)
        setCloudError('')
        setLastSavedText('Tersimpan di Cloud • Bisa diakses semua kader')
      } catch (err: any) {
        console.error('Supabase fetch kader_3b_staging error:', err)
        const msg = String(err?.message || '')
        if (
          msg.toLowerCase().includes('does not exist') ||
          msg.toLowerCase().includes('schema cache') ||
          err?.code === '42P01' ||
          err?.code === 'PGRST205'
        ) {
          setCloudError(
            'Tabel Supabase `kader_3b_staging` belum dibuat. Jalankan SQL migration `supabase/migration_kader_3b_staging.sql` di SQL Editor Supabase.'
          )
        } else {
          setCloudError(msg || 'Gagal memuat data dari Supabase Cloud.')
        }
        setBuckets(createEmptyKaderBuckets())
      } finally {
        setIsLoadingCloud(false)
        setIsSyncingCloud(false)
      }
    },
    []
  )

  // Initial load + Supabase Realtime subscription per Posyandu
  useEffect(() => {
    loadPosyanduStaging(selectedPosyandu)

    const channel = supabase
      .channel(`kader-3b-staging-${selectedPosyandu.replace(/[^a-zA-Z0-9]/g, '_')}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: KADER_STAGING_TABLE
        },
        (payload: any) => {
          const changedPosyandu =
            payload?.new?.posyandu || payload?.old?.posyandu || ''
          if (!changedPosyandu || changedPosyandu === selectedPosyandu) {
            loadPosyanduStaging(selectedPosyandu, { silent: true })
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedPosyandu, loadPosyanduStaging])

  // ─── Unified Cross-Category Validation via useMemo (A–Z) ─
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
    setSelectedPosyandu(nextPosyandu)
    setRowFilter('all')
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

  // ─── Cloud CRUD Handlers (Supabase `kader_3b_staging`) ───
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
    async (
      savedRow: KaderDraftRow,
      targetSubKat: KaderSubKategoriKey
    ) => {
      setIsSyncingCloud(true)
      try {
        if (formModalState.mode === 'add') {
          await insertKaderStagingRow(selectedPosyandu, targetSubKat, savedRow)
        } else {
          await updateKaderStagingRow(selectedPosyandu, targetSubKat, savedRow)
        }
        await loadPosyanduStaging(selectedPosyandu, { silent: true })
        setFormModalState((prev) => ({ ...prev, isOpen: false }))
        showToast('Data tersimpan di Cloud Supabase.', 'success')
      } catch (err: any) {
        console.error('Supabase save kader_3b_staging error:', err)
        showToast({
          type: 'error',
          title: 'Gagal Simpan ke Cloud',
          message: err?.message || 'Periksa koneksi internet atau skema tabel Supabase.'
        })
      } finally {
        setIsSyncingCloud(false)
      }
    },
    [formModalState.mode, selectedPosyandu, loadPosyanduStaging]
  )

  const handleDeleteItem = useCallback(
    async (_subKat: KaderSubKategoriKey, rowId: string) => {
      setIsSyncingCloud(true)
      try {
        await deleteKaderStagingRow(rowId)
        await loadPosyanduStaging(selectedPosyandu, { silent: true })
        showToast('Data dihapus dari Cloud.', 'success')
      } catch (err: any) {
        console.error('Delete kader_3b_staging error:', err)
        showToast({
          type: 'error',
          title: 'Gagal Menghapus Data',
          message: err?.message || 'Coba ulangi beberapa saat lagi.'
        })
      } finally {
        setIsSyncingCloud(false)
      }
    },
    [selectedPosyandu, loadPosyanduStaging]
  )

  const handleClearDraft = async () => {
    if (activeValidatedRows.length === 0) return
    const label =
      activeTab === 'ALL_3B'
        ? `SELURUH (${activeValidatedRows.length}) data 3B di ${selectedPosyandu}`
        : `${activeValidatedRows.length} data ${activeTab.replace('POS - ', '')} di ${selectedPosyandu}`
    if (!confirm(`Hapus ${label} dari Cloud?`)) return

    setIsSyncingCloud(true)
    try {
      await clearKaderStagingByTab(selectedPosyandu, activeTab)
      await loadPosyanduStaging(selectedPosyandu, { silent: true })
      setRowFilter('all')
      showToast('Daftar berhasil dikosongkan dari Cloud.', 'success')
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Gagal Mengosongkan Daftar',
        message: err?.message || 'Terjadi kesalahan saat menghapus.'
      })
    } finally {
      setIsSyncingCloud(false)
    }
  }

  // ─── Raw Kader Excel Import -> Bulk Insert to Supabase ───
  const handleImportKaderExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setIsImportingExcel(true)
    setIsSyncingCloud(true)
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

      const insertedCount = await bulkInsertKaderStagingRows(
        selectedPosyandu,
        result.rowsBySubKat
      )
      await loadPosyanduStaging(selectedPosyandu, { silent: true })
      setRowFilter('all')

      showToast({
        type: 'success',
        title: `Impor ${insertedCount} Data ke Cloud`,
        message: `Seluruh data Excel tersimpan online di ${selectedPosyandu} dan dapat dicek semua kader.`
      })
    } catch (err: any) {
      console.error('Import Excel Kader error:', err)
      showToast({
        type: 'error',
        title: 'Gagal Impor Excel ke Cloud',
        message: err?.message || 'Periksa format file Excel atau tabel Supabase Anda.'
      })
    } finally {
      setIsImportingExcel(false)
      setIsSyncingCloud(false)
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

  // ─── Admin Bulk Push Valid Rows to Master KPM/BNBA ───────
  const handleExecutePushMaster = async () => {
    const result = await pushValidKaderRowsToMaster(
      selectedPosyandu,
      allValidItemsForExport
    )
    return result
  }

  const handleMarkStagingSynced = async (ids: string[]) => {
    const res = await markKaderStagingSyncedToMaster(ids)
    await loadPosyanduStaging(selectedPosyandu, { silent: true })
    if (res.supported) {
      showToast('Data staging ditandai sudah masuk Master.', 'success')
    } else {
      showToast({
        type: 'warning',
        title: 'Disimpan Sebagai Arsip',
        message: 'Data sudah masuk Master. Jalankan SQL migration terbaru bila ingin menyimpan badge status_master.'
      })
    }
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
        isSyncingCloud={isSyncingCloud || isLoadingCloud}
        showMonitorButton={isAdminRoleAllowed}
        onTriggerImport={() => excelInputRef.current?.click()}
        onOpenDownload={() => setShowDownloadModal(true)}
        onOpenPdfPreview={() => setShowPdfPreviewModal(true)}
        onOpenMultiMonitor={() => setShowMultiMonitorModal(true)}
        lastSavedText={lastSavedText}
        tabCounts={tabCounts}
      />

      {/* Main Content Body on Clean Slate-50 */}
      <div className="no-print -mx-4 -mb-4 md:-mx-6 md:-mb-6 lg:-mx-8 lg:-mb-8 px-3 sm:px-4 md:px-6 lg:px-8 pt-3 pb-24 md:pb-10 bg-slate-50 min-h-[calc(100vh-8rem)]">
        <div className="max-w-3xl mx-auto space-y-3">
          {/* Cloud Table Migration Alert if table is missing */}
          {cloudError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
              <div className="space-y-0.5">
                <p className="font-bold">Koneksi Staging Cloud Perlu Disiapkan</p>
                <p className="text-[11px] leading-relaxed">{cloudError}</p>
              </div>
            </div>
          )}

          {/* Admin Mode Action Bar: Bulk Push Valid Data to Master + Download Excel Siap Master */}
          {isAll3BMode && isAdminUnlocked && (
            <div className="rounded-xl border border-emerald-200 bg-white p-3 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                  <p className="text-xs font-bold text-slate-900 truncate">
                    Panel Admin 3B Semua · {selectedPosyandu}
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 shrink-0 tabular-nums">
                  {validStats.allValid} siap Master
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => setShowPushMasterModal(true)}
                  disabled={allValidItemsForExport.length === 0 || isLoadingCloud}
                  className="flex-1 h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <UploadCloud size={15} className="shrink-0" />
                  <span className="truncate">
                    Upload {allValidItemsForExport.length} Data Valid ke Kelompok Penerima Manfaat
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportAll3B}
                  disabled={allValidItemsForExport.length === 0}
                  className="h-10 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  <Download size={14} className="text-emerald-600 shrink-0" />
                  <span>Download Excel Siap Master</span>
                </button>
              </div>
            </div>
          )}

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

          {/* Loading State, Empty State, or Compact List */}
          {isLoadingCloud ? (
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-12 text-center space-y-2">
              <Loader2 size={24} className="mx-auto text-blue-600 animate-spin" />
              <p className="text-xs font-medium text-slate-500">
                Memuat data Cloud {selectedPosyandu}...
              </p>
            </div>
          ) : filteredValidatedRows.length === 0 ? (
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
                    ? 'Tekan "Tambah Data" untuk mengisi ke Cloud atau "Impor Excel".'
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

      {/* Admin Bulk Push to Master Modal */}
      <AdminPushMasterModal
        isOpen={showPushMasterModal}
        onClose={() => setShowPushMasterModal(false)}
        posyanduName={selectedPosyandu}
        counts={{
          bumilValid: validStats.bumilValid,
          busuiValid: validStats.busuiValid,
          balitaValid: validStats.balitaValid,
          totalValid: validStats.allValid,
          totalInvalid: validStats.allTotal - validStats.allValid
        }}
        onExecuteUpload={handleExecutePushMaster}
        onMarkSynced={handleMarkStagingSynced}
      />

      {/* Admin PIN Modal (PIN: 1922) */}
      <AdminPinModal
        isOpen={showPinModal}
        onClose={() => setShowPinModal(false)}
        onVerified={handlePinVerified}
      />

      {/* Admin-Only On-Demand Multi-Posyandu Monitoring Modal */}
      {isAdminRoleAllowed && showMultiMonitorModal && (
        <KaderMultiPosyanduMonitoringModal
          isOpen={showMultiMonitorModal}
          onClose={() => setShowMultiMonitorModal(false)}
          currentPosyandu={selectedPosyandu}
          onSelectPosyandu={(posName) => {
            handleChangePosyandu(posName)
          }}
        />
      )}
    </div>
  )
}
