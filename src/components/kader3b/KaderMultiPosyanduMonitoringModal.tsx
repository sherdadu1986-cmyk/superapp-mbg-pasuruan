'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  X,
  BarChart3,
  ShieldCheck,
  RefreshCw,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Clock,
  Utensils,
  Users,
  UploadCloud,
  ArrowRight,
  Loader2,
  AlertTriangle
} from 'lucide-react'
import { showToast } from '@/components/toast'
import {
  fetchAllPosyanduStaging,
  fetchMasterPosyanduNikSets
} from '@/lib/kader3bSupabase'
import {
  computeMultiPosyanduMonitoringSummary,
  exportMultiPosyanduMonitoringExcel,
  type MultiPosyanduMonitoringSummary,
  type PosyanduMonitorRow
} from '@/lib/kader3bMultiPosyanduAudit'
import type { KaderThreeBuckets } from '@/lib/kader3b'

interface KaderMultiPosyanduMonitoringModalProps {
  isOpen: boolean
  onClose: () => void
  currentPosyandu: string
  onSelectPosyandu: (posyanduName: string) => void
}

type PosyanduFilterTab = 'all' | 'valid' | 'error' | 'empty'

export default function KaderMultiPosyanduMonitoringModal({
  isOpen,
  onClose,
  currentPosyandu,
  onSelectPosyandu
}: KaderMultiPosyanduMonitoringModalProps) {
  const [mounted, setMounted] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [stagingMap, setStagingMap] = useState<Record<string, KaderThreeBuckets>>({})
  const [masterNiksMap, setMasterNiksMap] = useState<Record<string, Set<string>>>({})
  const [masterCountMap, setMasterCountMap] = useState<Record<string, number>>({})
  const [statusFilter, setStatusFilter] = useState<PosyanduFilterTab>('all')

  useEffect(() => {
    setMounted(true)
  }, [])

  const loadAllPosyanduAudit = useCallback(async () => {
    setIsLoading(true)
    setErrorMsg('')
    try {
      const [allStaging, masterSync] = await Promise.all([
        fetchAllPosyanduStaging(),
        fetchMasterPosyanduNikSets()
      ])
      setStagingMap(allStaging)
      setMasterNiksMap(masterSync.masterNiksByPosyandu)
      setMasterCountMap(masterSync.masterCountByPosyandu)
    } catch (err: any) {
      console.error('Multi-Posyandu monitoring load error:', err)
      setErrorMsg(
        err?.message ||
          'Gagal menarik data pra-verifikasi seluruh Posyandu dari Supabase.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    setStatusFilter('all')
    loadAllPosyanduAudit()
  }, [isOpen, loadAllPosyanduAudit])

  const summary: MultiPosyanduMonitoringSummary | null = useMemo(() => {
    if (!isOpen) return null
    return computeMultiPosyanduMonitoringSummary(
      stagingMap,
      masterNiksMap,
      masterCountMap
    )
  }, [isOpen, stagingMap, masterNiksMap, masterCountMap])

  const filteredRows = useMemo(() => {
    if (!summary) return []
    if (statusFilter === 'all') return summary.rows
    return summary.rows.filter((r) => r.status === statusFilter)
  }, [summary, statusFilter])

  if (!isOpen || !mounted || typeof document === 'undefined') return null

  const handleExportExcel = () => {
    if (!summary) return
    const filename = exportMultiPosyanduMonitoringExcel(summary)
    showToast({
      type: 'success',
      title: 'Rekap Pra-Verifikasi Diunduh',
      message: `${summary.totalPosyandu} Posyandu (${summary.totalPmAll} PM) diekspor ke ${filename}.`
    })
  }

  const renderStatusBadge = (row: PosyanduMonitorRow) => {
    if (row.status === 'valid') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 size={11} />
          <span>Sudah Valid 100%</span>
        </span>
      )
    }
    if (row.status === 'error') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
          <AlertCircle size={11} />
          <span>{row.invalidCount} Perlu Cek</span>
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

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Monitor Rekap Semua Posyandu Pra-Verifikasi"
    >
      <div
        className="w-full max-w-6xl bg-slate-50 rounded-2xl border border-slate-200 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
              <BarChart3 size={20} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Monitor Rekap Semua Posyandu (Pra-Verifikasi)
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-white">
                  <ShieldCheck size={10} />
                  <span>Admin / Kepala SPPG</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Monitoring data cloud staging (`kader_3b_staging`) lintas Posyandu, kebutuhan porsi, &amp; progres upload Master.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAllPosyanduAudit}
              disabled={isLoading}
              className="h-9 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 size={14} className="animate-spin text-blue-600" />
              ) : (
                <RefreshCw size={14} />
              )}
              <span>{isLoading ? 'Memuat...' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!summary || isLoading}
              className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              <span>Ekspor Rekap Pra-Verifikasi (Excel)</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel monitor"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs text-rose-800">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading && (!summary || summary.totalPmAll === 0) ? (
            <div className="bg-white rounded-xl border border-slate-200 py-14 text-center space-y-2">
              <Loader2 size={26} className="mx-auto text-blue-600 animate-spin" />
              <p className="text-xs font-medium text-slate-600">
                Menarik &amp; mengaudit data seluruh Posyandu dari Supabase...
              </p>
            </div>
          ) : (
            summary && (
              <>
                {/* 4 Blok Ringkasan Utama */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Blok 1: Status Posyandu */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                        1. Status Posyandu
                      </h3>
                      <span className="text-xs font-semibold text-slate-600 tabular-nums">
                        {summary.totalPosyandu} Titik Terdaftar
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <p className="text-[10.5px] text-slate-500 font-medium">Terdaftar</p>
                        <p className="text-lg font-bold text-slate-900 tabular-nums">
                          {summary.totalPosyandu}
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5">
                        <p className="text-[10.5px] text-emerald-700 font-medium">Valid 100%</p>
                        <p className="text-lg font-bold text-emerald-800 tabular-nums">
                          {summary.posyanduValid100}
                        </p>
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5">
                        <p className="text-[10.5px] text-rose-700 font-medium">Ada Error</p>
                        <p className="text-lg font-bold text-rose-800 tabular-nums">
                          {summary.posyanduWithError}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-100/80 p-2.5">
                        <p className="text-[10.5px] text-slate-600 font-medium">Belum Input</p>
                        <p className="text-lg font-bold text-slate-700 tabular-nums">
                          {summary.posyanduEmpty}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Blok 2: Total Penerima Manfaat (PM) Pra-Verifikasi */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Users size={15} className="text-blue-600" />
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          2. Total PM Pra-Verifikasi
                        </h3>
                      </div>
                      <div className="text-xs tabular-nums">
                        <span className="font-bold text-emerald-700">
                          {summary.totalValidAll} Valid
                        </span>
                        <span className="text-slate-300 mx-1">·</span>
                        <span className="font-bold text-rose-600">
                          {summary.totalInvalidAll} Perlu Cek
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-sky-200 bg-sky-50/50 px-3 py-2">
                        <p className="text-[10.5px] text-sky-800 font-medium">Balita</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                          {summary.totalBalitaAll}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {summary.totalBalitaValid} valid
                        </p>
                      </div>
                      <div className="rounded-lg border border-rose-200 bg-rose-50/50 px-3 py-2">
                        <p className="text-[10.5px] text-rose-800 font-medium">Ibu Hamil</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                          {summary.totalBumilAll}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {summary.totalBumilValid} valid
                        </p>
                      </div>
                      <div className="rounded-lg border border-violet-200 bg-violet-50/50 px-3 py-2">
                        <p className="text-[10.5px] text-violet-800 font-medium">Ibu Menyusui</p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                          {summary.totalBusuiAll}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          {summary.totalBusuiValid} valid
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Blok 3: Rekapitulasi Kebutuhan Porsi (Otomatis Terhitung) */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Utensils size={15} className="text-emerald-600" />
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          3. Rekapitulasi Kebutuhan Porsi (Valid)
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-slate-700 tabular-nums">
                        Total: {(summary.totalPorsiKecil + summary.totalPorsiBesar).toLocaleString('id-ID')} Porsi
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                        <p className="text-[11px] font-bold text-sky-900">
                          TOTAL PORSI KECIL
                        </p>
                        <p className="text-2xl font-extrabold text-sky-950 tabular-nums mt-0.5">
                          {summary.totalPorsiKecil.toLocaleString('id-ID')}
                        </p>
                        <p className="text-[10.5px] text-sky-800 mt-0.5">
                          Balita (6–59 bulan) berstatus Valid
                        </p>
                      </div>

                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
                        <p className="text-[11px] font-bold text-indigo-900">
                          TOTAL PORSI BESAR
                        </p>
                        <p className="text-2xl font-extrabold text-indigo-950 tabular-nums mt-0.5">
                          {summary.totalPorsiBesar.toLocaleString('id-ID')}
                        </p>
                        <p className="text-[10.5px] text-indigo-800 mt-0.5">
                          Bumil ({summary.totalBumilValid}) + Busui ({summary.totalBusuiValid}) Valid
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Blok 4: Progres Upload ke Master KPM */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <UploadCloud size={15} className="text-indigo-600" />
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          4. Progres Upload ke Master KPM
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-indigo-700 tabular-nums">
                        {summary.masterUploadProgressPercent}%
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 px-2.5 py-2">
                        <p className="text-[10.5px] text-indigo-800 font-medium">
                          Posyandu Masuk Master
                        </p>
                        <p className="text-base font-bold text-slate-900 tabular-nums">
                          {summary.posyanduUploadedCount} / {summary.totalPosyandu}
                        </p>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-2">
                        <p className="text-[10.5px] text-emerald-800 font-medium">
                          PM Sudah Upload
                        </p>
                        <p className="text-base font-bold text-emerald-800 tabular-nums">
                          {summary.totalUploadedToMasterPm}
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-2.5 py-2">
                        <p className="text-[10.5px] text-amber-800 font-medium">
                          Tertahan Staging
                        </p>
                        <p className="text-base font-bold text-amber-900 tabular-nums">
                          {summary.totalPendingStagingPm}
                        </p>
                      </div>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 transition-all duration-300"
                        style={{ width: `${summary.masterUploadProgressPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Tabel Rincian Per Posyandu */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
                  {/* Filter Strip */}
                  <div className="p-3 sm:p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setStatusFilter('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          statusFilter === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Semua Posyandu ({summary.totalPosyandu})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusFilter('valid')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          statusFilter === 'valid'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Sudah Valid ({summary.posyanduValid100})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusFilter('error')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          statusFilter === 'error'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Perlu Cek ({summary.posyanduWithError})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatusFilter('empty')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          statusFilter === 'empty'
                            ? 'bg-slate-700 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Belum Input ({summary.posyanduEmpty})
                      </button>
                    </div>
                  </div>

                  {/* 11-Column Comparison Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs text-left">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                          <th className="py-2.5 px-3 text-center w-10">No</th>
                          <th className="py-2.5 px-3 min-w-[180px]">Nama Posyandu</th>
                          <th className="py-2.5 px-3 text-right">Balita</th>
                          <th className="py-2.5 px-3 text-right">Bumil</th>
                          <th className="py-2.5 px-3 text-right">Busui</th>
                          <th className="py-2.5 px-3 text-right">Total PM</th>
                          <th className="py-2.5 px-3 text-center">Valid / Perlu Cek</th>
                          <th className="py-2.5 px-3 text-right">Porsi Kecil</th>
                          <th className="py-2.5 px-3 text-right">Porsi Besar</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.length === 0 ? (
                          <tr>
                            <td colSpan={11} className="py-10 px-4 text-center text-slate-500">
                              Tidak ada Posyandu pada filter ini.
                            </td>
                          </tr>
                        ) : (
                          filteredRows.map((row, idx) => {
                            const isCurrent = row.posyanduName === currentPosyandu
                            return (
                              <tr
                                key={row.posyanduName}
                                className={`hover:bg-slate-50/80 transition ${
                                  isCurrent ? 'bg-blue-50/40' : ''
                                }`}
                              >
                                <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-slate-900">
                                      {row.posyanduName}
                                    </span>
                                    {isCurrent && (
                                      <span className="px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 text-[10px] font-semibold">
                                        Aktif
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[10px] text-slate-500 mt-0.5">
                                    Master: {row.uploadedToMasterCount}/{row.totalPm} tersinkron
                                  </p>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {row.balitaTotal}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {row.bumilTotal}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                  {row.busuiTotal}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                                  {row.totalPm}
                                </td>
                                <td className="py-2.5 px-3 text-center tabular-nums whitespace-nowrap">
                                  <span className="font-bold text-emerald-700">
                                    {row.validCount}
                                  </span>
                                  <span className="text-slate-300 mx-1">/</span>
                                  <span
                                    className={`font-bold ${
                                      row.invalidCount > 0
                                        ? 'text-rose-600'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {row.invalidCount}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-semibold text-sky-700 tabular-nums">
                                  {row.porsiKecil}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono font-semibold text-indigo-700 tabular-nums">
                                  {row.porsiBesar}
                                </td>
                                <td className="py-2.5 px-3">{renderStatusBadge(row)}</td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSelectPosyandu(row.posyanduName)
                                      onClose()
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                                  >
                                    <span>Pilih Posyandu</span>
                                    <ArrowRight size={11} />
                                  </button>
                                </td>
                              </tr>
                            )
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
