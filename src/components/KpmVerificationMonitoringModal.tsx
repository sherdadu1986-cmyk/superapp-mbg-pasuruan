'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  X,
  ShieldCheck,
  RefreshCw,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  Utensils,
  Users,
  School,
  Baby,
  Search,
  ExternalLink,
  Loader2
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  fetchAllBnbaRecordsFromSupabase,
  fetchKelompokPenerimaManfaatList,
  type PenerimaManfaatBnba
} from '@/lib/data-helpers'
import {
  runKpmVerificationAudit,
  exportKpmMonitoringExcel,
  type MonitoringGroupItem,
  type KpmVerificationAuditSummary,
  type AuditedGroupRow,
  type SchoolJenjangKey
} from '@/lib/kpmVerificationAudit'
import { showToast } from '@/components/toast'

interface KpmVerificationMonitoringModalProps {
  isOpen: boolean
  onClose: () => void
  initialGroups: MonitoringGroupItem[]
  initialBnbaRecords: PenerimaManfaatBnba[]
  onOpenGroupBnba: (groupId: string, fallbackGroup: any) => void
}

type CategoryFilterTab = 'all' | '3b' | 'school'
type StatusFilterOption = 'all' | 'valid' | 'incomplete'

const JENJANG_ORDER: SchoolJenjangKey[] = [
  'PAUD/TK',
  'SD',
  'SMP',
  'SMA/SMK',
  'Pesantren',
  'Lainnya'
]

function mapRawKpmToMonitoringGroup(kpm: any, idx: number): MonitoringGroupItem {
  const is3B =
    kpm.kategori === 'POSYANDU_3B' ||
    kpm.kategori === 'POSYANDU 3B' ||
    kpm.kategori === 'POSYANDU' ||
    kpm.kategori === '3B (balita,busui,bumil)' ||
    String(kpm.nama || '').toUpperCase().includes('POSYANDU')

  let jenisLabel = String(kpm.kategori || '')
  if (is3B) {
    jenisLabel =
      kpm.sub_kategori === 'Bumil'
        ? 'Ibu Hamil'
        : kpm.sub_kategori === 'Busui'
          ? 'Ibu Menyusui'
          : '3B (balita,busui,bumil)'
  }

  let sd13Laki: number | undefined
  let sd13Perem: number | undefined
  let sd46Laki: number | undefined
  let sd46Perem: number | undefined
  if (
    kpm.sub_kategori &&
    typeof kpm.sub_kategori === 'string' &&
    kpm.sub_kategori.trim().startsWith('{')
  ) {
    try {
      const parsed = JSON.parse(kpm.sub_kategori)
      sd13Laki = parsed.sd13Laki
      sd13Perem = parsed.sd13Perem
      sd46Laki = parsed.sd46Laki
      sd46Perem = parsed.sd46Perem
    } catch {}
  }

  const totalTarget =
    kpm.jumlah_penerima ||
    (kpm.target_pria || 0) +
      (kpm.target_wanita || 0) +
      (kpm.target_guru || 0) +
      (kpm.target_tendik || 0) ||
    0

  return {
    id: kpm.id || kpm.kode || `kpm-${idx + 1}`,
    nama: kpm.nama || '-',
    jenis: jenisLabel,
    npsnReg: kpm.identitas_npsn_tmp || kpm.kode || '',
    kecamatan: kpm.kecamatan || '-',
    kelDesa: kpm.kel_desa || '-',
    totalTarget,
    status: kpm.status || 'Aktif',
    subKategoriRaw: typeof kpm.sub_kategori === 'string' ? kpm.sub_kategori : undefined,
    sd13Laki,
    sd13Perem,
    sd46Laki,
    sd46Perem,
    pria: kpm.target_pria ?? 0,
    wanita: kpm.target_wanita ?? 0,
    guru: kpm.target_guru ?? 0,
    tendik: kpm.target_tendik ?? 0,
    rawKpm: kpm
  }
}

export default function KpmVerificationMonitoringModal({
  isOpen,
  onClose,
  initialGroups,
  initialBnbaRecords,
  onOpenGroupBnba
}: KpmVerificationMonitoringModalProps) {
  const [isLoadingFresh, setIsLoadingFresh] = useState(false)
  const [auditGroups, setAuditGroups] = useState<MonitoringGroupItem[]>([])
  const [auditBnbaRecords, setAuditBnbaRecords] = useState<PenerimaManfaatBnba[]>([])
  const [categoryTab, setCategoryTab] = useState<CategoryFilterTab>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('all')
  const [searchTerm, setSearchTerm] = useState('')

  const loadFreshAuditData = useCallback(async () => {
    setIsLoadingFresh(true)
    try {
      const [kpmRes, bnbaList] = await Promise.all([
        supabase.from('kelompok_penerima_manfaat').select('*').order('urutan', { ascending: true }),
        fetchAllBnbaRecordsFromSupabase()
      ])

      let rawKpmRows = kpmRes.data
      if (!rawKpmRows || rawKpmRows.length === 0) {
        rawKpmRows = await fetchKelompokPenerimaManfaatList()
      }

      if (rawKpmRows && rawKpmRows.length > 0) {
        setAuditGroups(rawKpmRows.map(mapRawKpmToMonitoringGroup))
      } else {
        setAuditGroups(initialGroups)
      }

      if (bnbaList && bnbaList.length > 0) {
        setAuditBnbaRecords(bnbaList)
      } else {
        setAuditBnbaRecords(initialBnbaRecords)
      }
    } catch (err) {
      console.warn('Monitoring fallback to page snapshot:', err)
      setAuditGroups(initialGroups)
      setAuditBnbaRecords(initialBnbaRecords)
    } finally {
      setIsLoadingFresh(false)
    }
  }, [initialGroups, initialBnbaRecords])

  // On-demand load only when opened
  useEffect(() => {
    if (!isOpen) return
    setAuditGroups(initialGroups)
    setAuditBnbaRecords(initialBnbaRecords)
    loadFreshAuditData()
  }, [isOpen, loadFreshAuditData, initialGroups, initialBnbaRecords])

  // Run verification & portion audit only when modal is open
  const summary: KpmVerificationAuditSummary | null = useMemo(() => {
    if (!isOpen) return null
    return runKpmVerificationAudit(auditGroups, auditBnbaRecords)
  }, [isOpen, auditGroups, auditBnbaRecords])

  const filteredRows = useMemo(() => {
    if (!summary) return []
    const q = searchTerm.trim().toLowerCase()
    return summary.rows.filter((r) => {
      if (categoryTab === '3b' && !r.is3B) return false
      if (categoryTab === 'school' && r.is3B) return false

      if (statusFilter === 'valid' && r.auditStatus !== 'valid') return false
      if (statusFilter === 'incomplete' && r.auditStatus === 'valid') return false

      if (q) {
        return (
          r.nama.toLowerCase().includes(q) ||
          r.kategoriLabel.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [summary, categoryTab, statusFilter, searchTerm])

  if (!isOpen || !summary) return null

  const formatDiffBadge = (valid: number, target: number) => {
    const diff = valid - target
    if (diff === 0) {
      return (
        <span className="text-[11px] font-semibold text-emerald-700">
          Sesuai target (0)
        </span>
      )
    }
    if (diff > 0) {
      return (
        <span className="text-[11px] font-semibold text-blue-700">
          +{diff.toLocaleString('id-ID')} di atas target
        </span>
      )
    }
    return (
      <span className="text-[11px] font-semibold text-amber-700">
        {diff.toLocaleString('id-ID')} vs target
      </span>
    )
  }

  const handleExportExcel = () => {
    const filename = exportKpmMonitoringExcel(summary)
    showToast({
      type: 'success',
      title: 'Laporan Verifikasi & Porsi Diunduh',
      message: `Rekap audit (${summary.rows.length} titik) diekspor ke ${filename}.`
    })
  }

  const renderStatusPill = (row: AuditedGroupRow) => {
    if (row.auditStatus === 'valid') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 size={11} />
          <span>{row.statusLabel}</span>
        </span>
      )
    }
    if (row.auditStatus === 'shortage') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
          <AlertTriangle size={11} />
          <span>{row.statusLabel}</span>
        </span>
      )
    }
    if (row.auditStatus === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
          <AlertCircle size={11} />
          <span>{row.statusLabel}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
        <Clock size={11} />
        <span>Belum Input</span>
      </span>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Panel Monitoring Verifikasi & Rekapitulasi Porsi"
    >
      <div
        className="w-full max-w-6xl bg-slate-50 rounded-2xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Panel Monitoring Verifikasi &amp; Rekapitulasi Porsi
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Admin / Kepala SPPG
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Audit real-time kelengkapan BNBA 3B, lembaga sekolah, dan rekap porsi kecil/besar dapur.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadFreshAuditData}
              disabled={isLoadingFresh}
              className="h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              {isLoadingFresh ? (
                <Loader2 size={14} className="animate-spin text-blue-600" />
              ) : (
                <RefreshCw size={14} className="text-slate-600" />
              )}
              <span>{isLoadingFresh ? 'Mengaudit...' : 'Refresh Audit'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              <span>Ekspor Laporan Verifikasi &amp; Porsi (Excel)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel monitoring"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Audit Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* SECTION 2A: Ringkasan Status Verifikasi Posyandu (3B) */}
          <section className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Baby size={16} className="text-rose-600" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  A. Ringkasan Status Verifikasi Posyandu (3B)
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                Kelengkapan Verifikasi 3B:{' '}
                <strong className="text-emerald-700">
                  {summary.posyanduCompletionPercent}%
                </strong>{' '}
                ({summary.posyanduValidBnbaTotal.toLocaleString('id-ID')} /{' '}
                {summary.posyanduTargetTotal.toLocaleString('id-ID')} BNBA Valid)
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  Total Titik Posyandu
                </p>
                <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {summary.posyanduTotalPoints}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-[11px] font-medium text-emerald-700">
                  Sudah Valid 100%
                </p>
                <p className="text-xl font-bold text-emerald-800 tabular-nums mt-0.5">
                  {summary.posyanduValid100Points}
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <p className="text-[11px] font-medium text-amber-800">
                  Belum Valid / Proses
                </p>
                <p className="text-xl font-bold text-amber-900 tabular-nums mt-0.5">
                  {summary.posyanduInProgressPoints}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-3">
                <p className="text-[11px] font-medium text-slate-600">
                  Belum Input (0 Data)
                </p>
                <p className="text-xl font-bold text-slate-700 tabular-nums mt-0.5">
                  {summary.posyanduEmptyPoints}
                </p>
              </div>
            </div>

            {/* Progress Bar Kelengkapan Verifikasi 3B */}
            <div className="space-y-1">
              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${summary.posyanduCompletionPercent}%` }}
                />
              </div>
            </div>
          </section>

          {/* SECTION 2B: Ringkasan PM & Rekap Porsi Kecil vs Besar */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 7 cols: Breakdown PM Global + 3B + Sekolah */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 space-y-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-blue-600" />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    B. Ringkasan Penerima Manfaat (Valid vs. Perlu Cek)
                  </h3>
                </div>
                <div className="text-xs tabular-nums">
                  <span className="font-bold text-emerald-700">
                    {summary.totalValidGlobal.toLocaleString('id-ID')} Valid
                  </span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-bold text-rose-600">
                    {summary.totalInvalidGlobal.toLocaleString('id-ID')} Perlu Cek
                  </span>
                </div>
              </div>

              {/* 3B Breakdown */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  Sasaran 3B Posyandu
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-lg border border-sky-200 bg-sky-50/50 px-3 py-2">
                    <p className="text-[11px] text-sky-800 font-medium">Balita (6–59 bln)</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {summary.totalBalitaValid.toLocaleString('id-ID')}
                      <span className="text-[11px] font-normal text-slate-500">
                        {' '}
                        / {summary.totalBalitaInput.toLocaleString('id-ID')}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2">
                    <p className="text-[11px] text-rose-800 font-medium">Ibu Hamil</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {summary.totalBumilValid.toLocaleString('id-ID')}
                      <span className="text-[11px] font-normal text-slate-500">
                        {' '}
                        / {summary.totalBumilInput.toLocaleString('id-ID')}
                      </span>
                    </p>
                  </div>
                  <div className="rounded-lg border border-violet-200 bg-violet-50/50 px-3 py-2">
                    <p className="text-[11px] text-violet-800 font-medium">Ibu Menyusui</p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                      {summary.totalBusuiValid.toLocaleString('id-ID')}
                      <span className="text-[11px] font-normal text-slate-500">
                        {' '}
                        / {summary.totalBusuiInput.toLocaleString('id-ID')}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Sekolah Breakdown per Jenjang */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <School size={13} className="text-slate-500" />
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    Lembaga Sekolah per Jenjang (BNBA Valid / Terinput)
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {JENJANG_ORDER.filter(
                    (j) => summary.schoolByJenjang[j].points > 0 || j !== 'Lainnya'
                  ).map((jenjang) => {
                    const stats = summary.schoolByJenjang[jenjang]
                    return (
                      <div
                        key={jenjang}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-800 truncate">
                            {jenjang}
                          </p>
                          <p className="text-[10px] text-slate-500">{stats.points} titik</p>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <p className="text-xs font-bold text-emerald-700">
                            {stats.valid.toLocaleString('id-ID')}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            / {stats.input.toLocaleString('id-ID')}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 cols: Kartu Rekap Porsi Dapur (Otomatis Terhitung) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center gap-2">
                <Utensils size={16} className="text-emerald-600" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  Rekap Porsi Dapur (Valid vs. Target Kuota)
                </h3>
              </div>

              <div className="space-y-2.5">
                {/* TOTAL PORSI KECIL */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-sky-900">
                      TOTAL PORSI KECIL
                    </span>
                    <span className="text-lg font-extrabold text-sky-900 tabular-nums">
                      {summary.porsiKecilValidTotal.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-sky-800/80">
                    Balita ({summary.porsiKecilFrom3BValid}) + PAUD/TK &amp; SD Kls 1–3 ({summary.porsiKecilFromSekolahValid})
                  </p>
                  <div className="flex items-center justify-between pt-1 border-t border-sky-200/70 text-[11px]">
                    <span className="text-slate-600">
                      Target Kuota: <strong>{summary.porsiKecilTargetTotal.toLocaleString('id-ID')}</strong>
                    </span>
                    {formatDiffBadge(
                      summary.porsiKecilValidTotal,
                      summary.porsiKecilTargetTotal
                    )}
                  </div>
                </div>

                {/* TOTAL PORSI BESAR */}
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-950">
                      TOTAL PORSI BESAR
                    </span>
                    <span className="text-lg font-extrabold text-indigo-950 tabular-nums">
                      {summary.porsiBesarValidTotal.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-indigo-900/80">
                    Bumil &amp; Busui ({summary.porsiBesarFrom3BValid}) + SD Kls 4–6/SMP/SMA/Santri/Tendik ({summary.porsiBesarFromSekolahValid})
                  </p>
                  <div className="flex items-center justify-between pt-1 border-t border-indigo-200/70 text-[11px]">
                    <span className="text-slate-600">
                      Target Kuota: <strong>{summary.porsiBesarTargetTotal.toLocaleString('id-ID')}</strong>
                    </span>
                    {formatDiffBadge(
                      summary.porsiBesarValidTotal,
                      summary.porsiBesarTargetTotal
                    )}
                  </div>
                </div>

                {/* Perbandingan Total Gabungan */}
                <div className="rounded-xl border border-slate-200 bg-slate-900 text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-300">
                      Total Porsi Valid vs Target Kuota
                    </p>
                    <p className="text-xs font-semibold tabular-nums">
                      {summary.porsiTotalValid.toLocaleString('id-ID')} Valid /{' '}
                      {summary.porsiTotalTarget.toLocaleString('id-ID')} Target
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-lg text-xs font-bold tabular-nums ${
                      summary.porsiTotalValid >= summary.porsiTotalTarget
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {summary.porsiTotalValid - summary.porsiTotalTarget >= 0 ? '+' : ''}
                    {(summary.porsiTotalValid - summary.porsiTotalTarget).toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: Tabel Rincian Audit Per Titik */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            {/* Table Filter Controls */}
            <div className="p-3.5 sm:p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryTab('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    categoryTab === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Semua Titik ({summary.rows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryTab('3b')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    categoryTab === '3b'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Khusus Posyandu 3B ({summary.posyanduTotalPoints})
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryTab('school')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    categoryTab === 'school'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Lembaga Sekolah ({summary.rows.length - summary.posyanduTotalPoints})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      statusFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('valid')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      statusFilter === 'valid'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sudah Valid
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('incomplete')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                      statusFilter === 'incomplete'
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Belum Valid
                  </button>
                </div>

                <div className="relative w-full sm:w-52">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama titik..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* 10-Column Audit Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs text-left">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                    <th className="py-2.5 px-3 text-center w-10">No</th>
                    <th className="py-2.5 px-3 min-w-[200px]">Nama Posyandu / Lembaga</th>
                    <th className="py-2.5 px-3 text-right">Target Kuota</th>
                    <th className="py-2.5 px-3 text-right">BNBA Terinput</th>
                    <th className="py-2.5 px-3 text-center">Valid vs Perlu Cek</th>
                    <th className="py-2.5 px-3">Rincian 3B / Jenjang</th>
                    <th className="py-2.5 px-3 text-right">Porsi Kecil</th>
                    <th className="py-2.5 px-3 text-right">Porsi Besar</th>
                    <th className="py-2.5 px-3">Status Verifikasi</th>
                    <th className="py-2.5 px-3 text-center">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 px-4 text-center text-slate-500">
                        Tidak ada titik yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, idx) => (
                      <tr key={row.groupId} className="hover:bg-slate-50/80 transition">
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-900 leading-snug">
                            {row.nama}
                          </p>
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                            {row.kategoriLabel}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                          {row.targetKuota.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                          {row.bnbaTerinput.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3 text-center tabular-nums whitespace-nowrap">
                          <span className="font-bold text-emerald-700">{row.validCount}</span>
                          <span className="text-slate-300 mx-1">/</span>
                          <span
                            className={`font-bold ${
                              row.invalidCount > 0 ? 'text-rose-600' : 'text-slate-400'
                            }`}
                          >
                            {row.invalidCount}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-slate-600 whitespace-nowrap">
                          {row.is3B ? (
                            <span>
                              Balita <strong>{row.balitaValid}</strong> · Bumil{' '}
                              <strong>{row.bumilValid}</strong> · Busui{' '}
                              <strong>{row.busuiValid}</strong>
                            </span>
                          ) : (
                            <span>Jenjang {row.schoolJenjang}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-sky-700">
                          {row.porsiKecilValid.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-700">
                          {row.porsiBesarValid.toLocaleString('id-ID')}
                        </td>
                        <td className="py-2.5 px-3">{renderStatusPill(row)}</td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              onClose()
                              onOpenGroupBnba(row.groupId, row.groupRef)
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                          >
                            <span>Buka Rincian</span>
                            <ExternalLink size={11} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
