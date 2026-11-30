'use client'

import React from 'react'
import { Check, AlertCircle, Trash2, ChevronRight } from 'lucide-react'
import type { KaderSubKategoriKey, ValidatedKaderRow } from '@/lib/kader3b'

interface KaderCompactListProps {
  items: ValidatedKaderRow[]
  showSubKatBadge: boolean
  onSelectItem: (item: ValidatedKaderRow) => void
  onDeleteItem: (subKat: KaderSubKategoriKey, rowId: string) => void
}

const SUB_KAT_SHORT: Record<KaderSubKategoriKey, string> = {
  'POS - Ibu Hamil': 'Bumil',
  'POS - Ibu Menyusui': 'Busui',
  'POS - Balita': 'Balita'
}

const CompactRowCard = React.memo(function CompactRowCard({
  item,
  showSubKatBadge,
  onSelectItem,
  onDeleteItem
}: {
  item: ValidatedKaderRow
  showSubKatBadge: boolean
  onSelectItem: (item: ValidatedKaderRow) => void
  onDeleteItem: (subKat: KaderSubKategoriKey, rowId: string) => void
}) {
  const { row, rowNumber, subKat, validation } = item
  const isValid = validation.isValid

  // Gather concise error summary (from fieldErrors first, then global errors)
  const fieldErrorMessages = Object.values(validation.fieldErrors || {})
    .flat()
    .filter((msg): msg is string => Boolean(msg))
  const uniqueErrors = Array.from(
    new Set(
      fieldErrorMessages.length > 0 ? fieldErrorMessages : validation.errors || []
    )
  )
  const shortErrorSummary =
    uniqueErrors.length === 0
      ? 'Data belum lengkap'
      : uniqueErrors.length === 1
        ? uniqueErrors[0]
        : `${uniqueErrors[0]} (+${uniqueErrors.length - 1} lainnya)`

  return (
    <div className="flex items-start gap-2.5 px-3 py-3 sm:px-4 hover:bg-slate-50/80 transition-colors">
      {/* Tap row content to edit in focused modal */}
      <button
        type="button"
        onClick={() => onSelectItem(item)}
        className="flex-1 min-w-0 flex items-start gap-2.5 text-left cursor-pointer group"
      >
        <span className="mt-0.5 w-6 h-6 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums">
          {rowNumber}
        </span>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700 transition-colors">
              {row.nama_lengkap ? (
                row.nama_lengkap
              ) : (
                <span className="text-slate-400 italic font-normal">Belum ada nama</span>
              )}
            </p>

            <span
              className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                isValid
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {isValid ? <Check size={11} /> : <AlertCircle size={11} />}
              <span>{isValid ? 'Valid' : 'Perlu Cek'}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-mono tracking-tight">
              {row.identity_code ? (
                row.identity_code
              ) : (
                <span className="text-slate-400">NIK belum diisi</span>
              )}
            </span>
            {showSubKatBadge && (
              <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                {SUB_KAT_SHORT[subKat]}
              </span>
            )}
            {row.status_master === 'synced' && (
              <span className="px-1.5 py-0.2 rounded bg-sky-50 border border-sky-200 text-sky-700 text-[10px] font-semibold">
                ✓ Masuk Master
              </span>
            )}
          </div>

          {!isValid && (
            <p className="text-[11px] text-rose-600 leading-snug line-clamp-2">
              {shortErrorSummary}
            </p>
          )}
        </div>

        <ChevronRight
          size={16}
          className="mt-1 text-slate-300 group-hover:text-slate-500 shrink-0 transition-colors"
        />
      </button>

      {/* Small Delete Action */}
      <button
        type="button"
        onClick={() => onDeleteItem(subKat, row.id)}
        title="Hapus data"
        aria-label={`Hapus ${row.nama_lengkap || `baris ${rowNumber}`}`}
        className="mt-0.5 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 cursor-pointer"
      >
        <Trash2 size={15} />
      </button>
    </div>
  )
})

export default function KaderCompactList({
  items,
  showSubKatBadge,
  onSelectItem,
  onDeleteItem
}: KaderCompactListProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-2xs">
      {items.map((item) => (
        <CompactRowCard
          key={`${item.subKat}-${item.row.id}`}
          item={item}
          showSubKatBadge={showSubKatBadge}
          onSelectItem={onSelectItem}
          onDeleteItem={onDeleteItem}
        />
      ))}
    </div>
  )
}
