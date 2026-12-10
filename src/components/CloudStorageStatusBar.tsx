'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { HardDrive, RefreshCw, ShieldCheck } from 'lucide-react'
import {
  CloudStorageSummary,
  fetchCloudStorageSummary,
  formatStorageBytes,
} from '@/lib/storage-monitor'

interface CloudStorageStatusBarProps {
  laporanCountHint?: number
  pamfletCountHint?: number
  retentionCleanedCount?: number
  className?: string
}

export function CloudStorageStatusBar({
  laporanCountHint,
  pamfletCountHint,
  retentionCleanedCount = 0,
  className = '',
}: CloudStorageStatusBarProps) {
  const [summary, setSummary] = useState<CloudStorageSummary | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUsage = useCallback(async () => {
    setLoading(true)
    const res = await fetchCloudStorageSummary({
      laporanCount: laporanCountHint,
      pamfletCount: pamfletCountHint,
    })
    setSummary(res)
    setLoading(false)
  }, [laporanCountHint, pamfletCountHint])

  useEffect(() => {
    refreshUsage()

    const handleRefreshEvent = () => {
      refreshUsage()
    }
    window.addEventListener('sppg-arsip-menu-updated', handleRefreshEvent)
    return () => {
      window.removeEventListener('sppg-arsip-menu-updated', handleRefreshEvent)
    }
  }, [refreshUsage])

  const percentDisplay = summary
    ? summary.usagePercent < 0.01 && summary.totalBytes > 0
      ? '<0.01'
      : summary.usagePercent.toFixed(2)
    : '0.00'

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-slate-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
          <HardDrive size={15} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-900">
              Status Penyimpanan Cloud
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              <ShieldCheck size={10} />
              WebP Hemat Ruang + Auto-Cleanup &gt;60 Hari
            </span>
            {retentionCleanedCount > 0 ? (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {retentionCleanedCount} foto lama (&gt;60 hr) dibersihkan
              </span>
            ) : null}
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            {loading && !summary ? (
              'Menghitung penggunaan storage cloud...'
            ) : summary ? (
              <>
                Estimasi terpakai:{' '}
                <strong className="text-slate-900">
                  {formatStorageBytes(summary.totalBytes)}
                </strong>{' '}
                dari kuota <strong>1 GB</strong> ({percentDisplay}%) •{' '}
                <span>
                  {summary.laporanFiles} foto relawan (
                  {formatStorageBytes(summary.laporanBytes)})
                </span>{' '}
                &amp;{' '}
                <span>
                  {summary.pamfletFiles} pamflet menu (
                  {formatStorageBytes(summary.pamfletBytes)})
                </span>
              </>
            ) : (
              'Status penyimpanan cloud siap dipantau.'
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-28 h-2 rounded-full bg-slate-200 overflow-hidden">
          <div
            style={{
              width: `${Math.max(summary && summary.totalBytes > 0 ? 2 : 0, Math.min(100, summary?.usagePercent || 0))}%`,
            }}
            className="h-full rounded-full bg-emerald-600 transition-all"
          />
        </div>
        <button
          type="button"
          onClick={refreshUsage}
          disabled={loading}
          title="Muat ulang estimasi storage"
          className="p-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  )
}
