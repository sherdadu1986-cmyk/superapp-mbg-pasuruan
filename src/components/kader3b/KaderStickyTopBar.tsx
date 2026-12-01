'use client'

import React from 'react'
import { MapPin, Upload, Download, Lock, LockOpen, FileText, Cloud, Loader2, BarChart3 } from 'lucide-react'
import { OFFICIAL_POSYANDU_OPTIONS, type KaderTabKey } from '@/lib/kader3b'

export interface StickyTabCounts {
  bumil: number
  busui: number
  balita: number
  all: number
}

interface KaderStickyTopBarProps {
  selectedPosyandu: string
  onChangePosyandu: (posyandu: string) => void
  activeTab: KaderTabKey
  onSelectTab: (tab: KaderTabKey) => void
  isAdminUnlocked: boolean
  onLockAdmin: () => void
  isImportingExcel: boolean
  isSyncingCloud?: boolean
  showMonitorButton?: boolean
  onTriggerImport: () => void
  onOpenDownload: () => void
  onOpenPdfPreview: () => void
  onOpenMultiMonitor?: () => void
  lastSavedText: string
  tabCounts: StickyTabCounts
}

const PILL_TABS: ReadonlyArray<{
  key: KaderTabKey
  label: string
  countKey: keyof StickyTabCounts
}> = [
  { key: 'POS - Ibu Hamil', label: 'Bumil', countKey: 'bumil' },
  { key: 'POS - Ibu Menyusui', label: 'Busui', countKey: 'busui' },
  { key: 'POS - Balita', label: 'Balita', countKey: 'balita' },
  { key: 'ALL_3B', label: 'Semua', countKey: 'all' }
]

export default function KaderStickyTopBar({
  selectedPosyandu,
  onChangePosyandu,
  activeTab,
  onSelectTab,
  isAdminUnlocked,
  onLockAdmin,
  isImportingExcel,
  isSyncingCloud = false,
  showMonitorButton = false,
  onTriggerImport,
  onOpenDownload,
  onOpenPdfPreview,
  onOpenMultiMonitor,
  lastSavedText,
  tabCounts
}: KaderStickyTopBarProps) {
  return (
    <header className="no-print sticky top-16 z-30 -mx-4 -mt-4 md:-mx-6 md:-mt-6 lg:-mx-8 lg:-mt-8 px-3 sm:px-4 md:px-6 lg:px-8 pt-2.5 pb-2.5 bg-white/95 backdrop-blur border-b border-slate-200 space-y-2">
      {/* Baris 1: Dropdown Posyandu di kiri + Status Cloud & Tombol Aksi di kanan */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1 max-w-xs">
          <div className="relative flex-1 min-w-0">
            <MapPin
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <select
              value={selectedPosyandu}
              onChange={(e) => onChangePosyandu(e.target.value)}
              aria-label="Pilih Posyandu"
              className="w-full h-9 pl-7 pr-6 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white text-xs sm:text-sm font-semibold text-slate-800 truncate focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 cursor-pointer"
            >
              {OFFICIAL_POSYANDU_OPTIONS.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            title={lastSavedText || 'Tersimpan di Cloud • Bisa diakses semua kader'}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium mr-0.5"
          >
            {isSyncingCloud ? (
              <Loader2 size={11} className="animate-spin shrink-0" />
            ) : (
              <Cloud size={11} className="shrink-0" />
            )}
            <span>
              {isSyncingCloud
                ? 'Menyinkronkan ke Cloud...'
                : 'Tersimpan di Cloud • Bisa diakses semua kader'}
            </span>
          </span>

          {isAdminUnlocked && (
            <button
              type="button"
              onClick={onLockAdmin}
              title="Kunci Mode Admin"
              className="h-9 px-2.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium inline-flex items-center gap-1 transition cursor-pointer"
            >
              <LockOpen size={13} />
              <span className="hidden sm:inline">Kunci</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTriggerImport}
            disabled={isImportingExcel}
            title="Impor Excel Kader"
            className="h-9 px-2 sm:px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <Upload size={14} className="text-slate-600 shrink-0" />
            <span className="hidden sm:inline">{isImportingExcel ? 'Impor...' : 'Impor Excel'}</span>
            <span className="sm:hidden">{isImportingExcel ? '...' : 'Impor'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDownload}
            title="Download Excel Siap Master"
            className="h-9 px-2 sm:px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Download size={14} className="text-emerald-600 shrink-0" />
            <span className="hidden sm:inline">Download Excel</span>
            <span className="sm:hidden">Excel</span>
          </button>

          <button
            type="button"
            onClick={onOpenPdfPreview}
            title="Preview & Download PDF Cetak A4"
            className="h-9 px-2 sm:px-3 rounded-lg border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 text-rose-700 text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileText size={14} className="text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Preview PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>

          {showMonitorButton && onOpenMultiMonitor && (
            <button
              type="button"
              onClick={onOpenMultiMonitor}
              title="Monitor Rekap Semua Posyandu (Khusus Admin / Kepala SPPG)"
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <BarChart3 size={14} className="text-blue-300 shrink-0" />
              <span className="hidden md:inline">Monitor Semua Posyandu</span>
              <span className="md:hidden">Monitor</span>
            </button>
          )}
        </div>
      </div>

      {/* Baris 2: Horizontal Pill Tabs + Compact Cloud Status Indicator */}
      <div className="flex items-center justify-between gap-2">
        <nav
          aria-label="Sub-Kategori Sasaran 3B"
          className="overflow-x-auto flex items-center gap-1.5 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {PILL_TABS.map((tab) => {
            const isActive = activeTab === tab.key
            const isAllTab = tab.key === 'ALL_3B'
            const count = tabCounts[tab.countKey]

            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                className={`shrink-0 h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {isAllTab && (
                  <Lock
                    size={12}
                    className={isActive ? 'text-amber-300' : 'text-slate-500'}
                  />
                )}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </nav>

        <span className="xl:hidden shrink-0 inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-700">
          {isSyncingCloud ? (
            <Loader2 size={11} className="animate-spin" />
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          )}
          <span className="hidden sm:inline">
            {isSyncingCloud ? 'Sinkronisasi...' : 'Tersimpan di Cloud • Bisa diakses semua kader'}
          </span>
          <span className="sm:hidden">{isSyncingCloud ? 'Sync...' : 'Cloud'}</span>
        </span>
      </div>
    </header>
  )
}
