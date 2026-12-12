'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  FileEdit,
  Loader2,
  Lock,
  Search,
  Trash2,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  ARSIP_MENU_TABLE,
  ArsipMenuGiziRecord,
  deleteArsipMenuGiziRow,
  downloadPosterUrlAsPng,
  fetchArsipMenuGiziList,
  formatFullTanggalIndonesia,
  getRecordDraftProgress,
  getTodayJakartaIso,
  hasUploadedFoodPhoto,
} from '@/lib/arsip-menu-gizi'
import { useToast } from '@/components/toast'
import { CloudStorageStatusBar } from '@/components/CloudStorageStatusBar'

const ADMIN_DELETE_PIN = '1922'

const BULAN_NAMA = [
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

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-')
  const monthIdx = Number(m) - 1
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${BULAN_NAMA[monthIdx]} ${y}`
  }
  return ym
}

interface ArsipMenuSectionProps {
  onContinueDraft?: (record: ArsipMenuGiziRecord) => void
}

export default function ArsipMenuSection({
  onContinueDraft,
}: ArsipMenuSectionProps) {
  const { showToast } = useToast()
  const [records, setRecords] = useState<ArsipMenuGiziRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [cloudReady, setCloudReady] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'published' | 'draft'>('ALL')
  const [deletingDraftDate, setDeletingDraftDate] = useState<string | null>(null)

  const [zoomRecord, setZoomRecord] = useState<ArsipMenuGiziRecord | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ArsipMenuGiziRecord | null>(
    null
  )
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const todayIso = getTodayJakartaIso()

  const loadArchive = useCallback(async () => {
    const res = await fetchArsipMenuGiziList()
    setRecords(res.records)
    setCloudReady(res.cloudReady)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadArchive()

    // Listen to local archive saves as well
    const handleLocalUpdate = () => {
      loadArchive()
    }
    window.addEventListener('sppg-arsip-menu-updated', handleLocalUpdate)

    // Subscribe to Supabase Realtime on public.arsip_menu_gizi
    const channel = supabase
      .channel('arsip-menu-gizi-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: ARSIP_MENU_TABLE },
        () => {
          loadArchive()
        }
      )
      .subscribe()

    return () => {
      window.removeEventListener('sppg-arsip-menu-updated', handleLocalUpdate)
      supabase.removeChannel(channel)
    }
  }, [loadArchive])

  useEffect(() => {
    if (!zoomRecord && !deleteTarget) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomRecord(null)
        setDeleteTarget(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [zoomRecord, deleteTarget])

  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    for (const r of records) {
      if (r.tanggal_menu && r.tanggal_menu.length >= 7) {
        set.add(r.tanggal_menu.slice(0, 7))
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [records])

  const publishedCount = useMemo(
    () => records.filter((r) => r.status === 'published').length,
    [records]
  )
  const draftCount = useMemo(
    () => records.filter((r) => r.status === 'draft').length,
    [records]
  )

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return records.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) {
        return false
      }
      if (
        selectedMonth !== 'ALL' &&
        !r.tanggal_menu.startsWith(selectedMonth)
      ) {
        return false
      }
      if (!q) return true
      const haystack = [
        r.tanggal_menu,
        r.hari_tanggal_label,
        ...(r.items || []),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [records, searchQuery, selectedMonth, statusFilter])

  const handleQuickDeleteDraft = async (rec: ArsipMenuGiziRecord) => {
    setDeletingDraftDate(rec.tanggal_menu)
    try {
      await deleteArsipMenuGiziRow(rec)
      setRecords((prev) => prev.filter((r) => r.tanggal_menu !== rec.tanggal_menu))
      showToast('Draft menu berhasil dihapus', 'success')
      window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
    } finally {
      setDeletingDraftDate(null)
    }
  }

  const handleDownloadArchivePng = async (rec: ArsipMenuGiziRecord) => {
    const filename = `Menu_SPPG_${rec.tanggal_menu}.png`
    try {
      await downloadPosterUrlAsPng(rec.poster_url, filename)
      showToast(`Mengunduh ${filename}`, 'success')
    } catch {
      window.open(rec.poster_url, '_blank', 'noopener,noreferrer')
    }
  }

  const handleCopyCaptionWa = async (rec: ArsipMenuGiziRecord) => {
    if (!rec.caption_wa) {
      showToast('Caption WhatsApp belum tersedia pada arsip ini', 'warning')
      return
    }
    try {
      await navigator.clipboard.writeText(rec.caption_wa)
      showToast('Caption WhatsApp berhasil disalin!', 'success')
    } catch {
      showToast('Gagal menyalin ke clipboard', 'error')
    }
  }

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deleteTarget) return
    if (pinInput.trim() !== ADMIN_DELETE_PIN) {
      setPinError('PIN Admin tidak valid. Hubungi Admin/Kepala SPPG.')
      return
    }
    setIsDeleting(true)
    try {
      const res = await deleteArsipMenuGiziRow(deleteTarget)
      setRecords((prev) =>
        prev.filter((r) => r.tanggal_menu !== deleteTarget.tanggal_menu)
      )
      setDeleteTarget(null)
      setPinInput('')
      setPinError('')
      showToast(
        res.error
          ? `Arsip lokal dihapus (${res.error})`
          : 'Arsip menu berhasil dihapus',
        res.error ? 'warning' : 'success'
      )
      window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <section
      id="arsip-menu"
      className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
            <Archive size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                Arsip Dokumentasi Menu Gizi
              </h2>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  cloudReady
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <Cloud size={11} />
                {cloudReady ? 'Cloud & Realtime Aktif' : 'Cache Lokal Browser'}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Riwayat pamflet menu yang telah dibagikan ke Grup WA &amp; terpublikasi di Beranda
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari menu atau tanggal..."
              className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
            />
          </div>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
          >
            <option value="ALL">Semua Bulan ({records.length})</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {formatMonthLabel(ym)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Status Filter Tabs (Semua / Terbit / Draft) */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'ALL', label: `Semua (${records.length})`, tone: 'slate' },
            {
              id: 'published',
              label: `Terbit (Published) (${publishedCount})`,
              tone: 'emerald',
            },
            {
              id: 'draft',
              label: `Draft (Belum Terbit) (${draftCount})`,
              tone: 'amber',
            },
          ] as const
        ).map((tab) => {
          const active = statusFilter === tab.id
          const activeStyle =
            tab.tone === 'emerald'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : tab.tone === 'amber'
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-[#0F294A] text-white border-[#0F294A]'
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? activeStyle
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Archive Grid */}
      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 size={24} className="animate-spin text-emerald-600" />
          <span className="text-xs font-semibold">
            Memuat arsip dokumentasi menu...
          </span>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="py-12 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto">
            <Utensils size={20} />
          </div>
          <p className="text-sm font-bold text-slate-800">
            {records.length === 0
              ? 'Belum ada pamflet menu yang tersimpan di arsip.'
              : 'Tidak ada arsip yang cocok dengan filter pencarian.'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Klik tombol <strong>Bagikan ke Grup WA</strong> atau{' '}
            <strong>Simpan ke Arsip Tanpa Share</strong> di atas agar pamflet otomatis tersimpan dan tayang di Beranda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.map((rec) => {
            const isDraft = rec.status === 'draft'
            const isTodayOnHome = !isDraft && rec.tanggal_menu === todayIso
            const draftProgress = getRecordDraftProgress(rec)
            const draftPreviewPhoto = rec.draft_payload?.foodPhotoUrl
            const hasDraftThumb = hasUploadedFoodPhoto(draftPreviewPhoto)
            const displayDate =
              rec.hari_tanggal_label || formatFullTanggalIndonesia(rec.tanggal_menu)

            return (
              <article
                key={rec.tanggal_menu}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all bg-white ${
                  isDraft
                    ? 'border-amber-300 ring-1 ring-amber-200/70 shadow-2xs'
                    : isTodayOnHome
                      ? 'border-emerald-300 ring-1 ring-emerald-200/80 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 shadow-2xs'
                }`}
              >
                <div>
                  {/* Poster / Draft Thumbnail */}
                  {isDraft ? (
                    <div className="relative bg-gradient-to-br from-amber-50 via-white to-slate-50 p-3 border-b border-amber-100">
                      {hasDraftThumb && draftPreviewPhoto ? (
                        <div className="relative rounded-xl overflow-hidden border border-amber-200 aspect-[4/3] bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={draftPreviewPhoto}
                            alt={`Foto Draft ${displayDate}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2 left-2 bg-amber-500 text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shadow-xs">
                            Draft (Belum Terbit)
                          </span>
                        </div>
                      ) : (
                        <div className="aspect-[4/3] rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/50 flex flex-col items-center justify-center text-center px-4">
                          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-2">
                            <Clock size={20} />
                          </div>
                          <p className="text-xs font-extrabold text-amber-950">
                            Draft Cicilan Menu
                          </p>
                          <p className="text-[11px] text-amber-800/90 mt-0.5">
                            Belum ada foto ompreng — Lanjutkan besok pagi
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setZoomRecord(rec)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setZoomRecord(rec)
                        }
                      }}
                      className="relative group bg-slate-100 p-2.5 cursor-zoom-in border-b border-slate-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rec.poster_url}
                        alt={`Pamflet Menu ${displayDate}`}
                        className="w-full aspect-[4/5] object-cover rounded-xl border border-slate-200/80"
                      />
                      <span className="absolute bottom-4 right-4 bg-slate-900/80 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                        <ZoomIn size={12} />
                        Perbesar
                      </span>
                    </div>
                  )}

                  {/* Metadata */}
                  <div className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-full border border-slate-200">
                        <Calendar size={12} className="text-slate-600" />
                        {displayDate}
                      </span>

                      {isDraft ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
                          <Clock size={11} />
                          Draft (Belum Terbit)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full border border-emerald-300">
                          <CheckCircle2 size={12} />
                          {isTodayOnHome ? 'Terbit • Tayang Beranda' : 'Terbit (Published)'}
                        </span>
                      )}
                    </div>

                    {isDraft ? (
                      <div className="flex flex-wrap gap-1.5">
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${
                            draftProgress.hasItems
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {draftProgress.hasItems ? '✓ Daftar Lauk' : '○ Lauk Kosong'}
                        </span>
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${
                            draftProgress.hasNutrition
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {draftProgress.hasNutrition ? '✓ Nilai Gizi' : '○ Gizi Kosong'}
                        </span>
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${
                            draftProgress.hasFoodPhoto
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {draftProgress.hasFoodPhoto ? '✓ Foto Ompreng' : '⏳ Belum Ada Foto'}
                        </span>
                      </div>
                    ) : null}

                    {/* Menu Summary */}
                    <div className="text-xs text-slate-700 leading-relaxed">
                      <span className="font-bold text-slate-900">Menu: </span>
                      {rec.items.length > 0
                        ? rec.items.join(', ')
                        : 'Belum ada daftar lauk'}
                    </div>

                    {/* Calorie Summary */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-2.5 py-1.5">
                        <div className="text-[10px] font-bold text-amber-800 uppercase">
                          Porsi Kecil
                        </div>
                        <div className="text-xs font-extrabold text-slate-900">
                          {rec.porsi_kecil.energi || '0'} kkal
                        </div>
                      </div>
                      <div className="rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-1.5">
                        <div className="text-[10px] font-bold text-slate-600 uppercase">
                          Porsi Besar
                        </div>
                        <div className="text-xs font-extrabold text-slate-900">
                          {rec.porsi_besar.energi || '0'} kkal
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quick Card Actions */}
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  {isDraft ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onContinueDraft?.(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F294A] hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <FileEdit size={13} />
                        Lanjutkan
                      </button>
                      <button
                        type="button"
                        disabled={deletingDraftDate === rec.tanggal_menu}
                        onClick={() => handleQuickDeleteDraft(rec)}
                        title="Hapus Draft"
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 disabled:opacity-60 text-red-700 border border-red-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        {deletingDraftDate === rec.tanggal_menu ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                        Hapus
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDownloadArchivePng(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Download size={13} />
                        Unduh PNG
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyCaptionWa(rec)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Copy size={13} />
                        Salin Caption WA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(rec)
                          setPinInput('')
                          setPinError('')
                        }}
                        title="Hapus Arsip (PIN Admin 1922)"
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <CloudStorageStatusBar
        pamfletCountHint={records.length}
        className="mt-2"
      />

      {/* Lightbox Modal for Archived Poster */}
      {zoomRecord ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xs flex flex-col"
          onClick={() => setZoomRecord(null)}
        >
          <div
            className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-900/95 border-b border-slate-800 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold">
                Arsip Pamflet Menu — {zoomRecord.hari_tanggal_label}
              </p>
              <p className="text-[11px] text-slate-400">
                Tanggal Menu: {zoomRecord.tanggal_menu}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadArchivePng(zoomRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Download size={14} />
                Unduh PNG
              </button>
              <button
                type="button"
                onClick={() => setZoomRecord(null)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-200 text-xs font-bold cursor-pointer"
              >
                <X size={15} />
                Tutup
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto p-3 sm:p-6 flex items-center justify-center"
            style={{ touchAction: 'pinch-zoom pan-x pan-y' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={zoomRecord.poster_url}
              alt={`Arsip Pamflet ${zoomRecord.hari_tanggal_label}`}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full w-auto h-auto rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}

      {/* Admin PIN Confirmation Modal for Deleting Archive */}
      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <form
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
                  <Lock size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Konfirmasi Hapus Arsip Menu
                  </h3>
                  <p className="text-xs text-slate-500">
                    {deleteTarget.hari_tanggal_label} ({deleteTarget.tanggal_menu})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Masukkan PIN Admin untuk Menghapus Arsip:
              </label>
              <input
                type="password"
                inputMode="numeric"
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value)
                  if (pinError) setPinError('')
                }}
                placeholder="PIN Admin (contoh: ••••)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
              />
              {pinError ? (
                <p className="text-xs font-semibold text-red-600">{pinError}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Menghapus...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Hapus Permanen
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  )
}
