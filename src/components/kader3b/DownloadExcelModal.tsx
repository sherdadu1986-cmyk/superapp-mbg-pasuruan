'use client'

import React from 'react'
import { Download, X, FileSpreadsheet } from 'lucide-react'
import type { KaderTabKey } from '@/lib/kader3b'

interface DownloadExcelModalProps {
  isOpen: boolean
  onClose: () => void
  selectedPosyandu: string
  activeTab: KaderTabKey
  singleValidCount: number
  allValidCount: number
  onDownloadSingle: () => void
  onDownloadAll: () => void
}

export default function DownloadExcelModal({
  isOpen,
  onClose,
  selectedPosyandu,
  activeTab,
  singleValidCount,
  allValidCount,
  onDownloadSingle,
  onDownloadAll
}: DownloadExcelModalProps) {
  if (!isOpen) return null

  const isAllMode = activeTab === 'ALL_3B'
  const activeShortLabel =
    activeTab === 'POS - Ibu Hamil'
      ? 'Bumil'
      : activeTab === 'POS - Ibu Menyusui'
        ? 'Busui'
        : 'Balita'

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Opsi Download Excel"
    >
      <div
        className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet size={16} className="text-emerald-600 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900">Download Excel</h3>
              <p className="text-[11px] text-slate-500 truncate">{selectedPosyandu}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {!isAllMode && (
            <button
              type="button"
              onClick={() => {
                onDownloadSingle()
                onClose()
              }}
              disabled={singleValidCount === 0}
              className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:bg-slate-50 disabled:opacity-50 flex items-center justify-between gap-2 text-left transition cursor-pointer disabled:cursor-not-allowed"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Download Kategori {activeShortLabel}
                </p>
                <p className="text-[11px] text-slate-500">
                  Hanya data berstatus Valid di tab aktif
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
                <Download size={13} />
                {singleValidCount}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onDownloadAll()
              onClose()
            }}
            disabled={allValidCount === 0}
            className="w-full p-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-between gap-2 text-left transition cursor-pointer disabled:cursor-not-allowed"
          >
            <div>
              <p className="text-xs font-semibold">Download Semua 3B Valid</p>
              <p className="text-[11px] opacity-75">
                Gabungan Bumil + Busui + Balita siap Master
              </p>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 text-xs font-semibold">
              <Download size={13} />
              {allValidCount}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
