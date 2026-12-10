'use client'

import React from 'react'
import { ArrowDown, ArrowUp, Sparkles, Star, Trash2, X } from 'lucide-react'
import {
  getSlotBucketIndex,
  getSlotCategoryLabel,
  sortEntriesForDisplay,
  type MenuDictionaryMap,
} from '@/lib/menu-dictionary'

interface MenuItemQuickInputListProps {
  menuItems: string[]
  menuDict: MenuDictionaryMap
  onChangeItem: (index: number, value: string) => void
  onSelectChip: (index: number, chipName: string) => void
  onLearnItem: (index: number, value: string) => void
  onDeleteCustomChip: (index: number, chipName: string) => void
  onMoveItem: (index: number, direction: -1 | 1) => void
  onRemoveItem: (index: number) => void
}

export default function MenuItemQuickInputList({
  menuItems,
  menuDict,
  onChangeItem,
  onSelectChip,
  onLearnItem,
  onDeleteCustomChip,
  onMoveItem,
  onRemoveItem,
}: MenuItemQuickInputListProps) {
  return (
    <div className="space-y-3.5">
      {menuItems.map((item, idx) => {
        const bucket = getSlotBucketIndex(idx)
        const categoryLabel = getSlotCategoryLabel(idx)
        const entries = sortEntriesForDisplay(menuDict[bucket] || [])
        const normalizedCurrent = item.trim().toLowerCase()
        const hasClearableValue = item.trim() !== '' && item.trim() !== '-'

        return (
          <div
            key={idx}
            className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-2.5 sm:p-3 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Slot {idx + 1} · {categoryLabel}
              </span>
              <span className="text-[11px] text-slate-400">
                Ketuk chip atau ketik baru
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="w-7 h-7 rounded-full bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                {idx + 1}
              </span>

              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => onChangeItem(idx, e.target.value)}
                  onBlur={(e) => onLearnItem(idx, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      onLearnItem(idx, e.currentTarget.value)
                      e.currentTarget.blur()
                    }
                  }}
                  placeholder={`Item ${categoryLabel.toLowerCase()} ke-${idx + 1}`}
                  className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                />
                {hasClearableValue ? (
                  <button
                    type="button"
                    onClick={() => onChangeItem(idx, '-')}
                    title="Kosongkan baris ke -"
                    aria-label={`Kosongkan item menu ke-${idx + 1}`}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => onMoveItem(idx, -1)}
                disabled={idx === 0}
                title="Naikkan"
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                onClick={() => onMoveItem(idx, 1)}
                disabled={idx === menuItems.length - 1}
                title="Turunkan"
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                onClick={() => onRemoveItem(idx)}
                disabled={menuItems.length <= 1}
                title="Hapus baris"
                className="p-2 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>

            {/* Horizontal scrollable quick-pick template chips */}
            <div className="overflow-x-auto no-scrollbar flex items-center gap-1.5 py-1.5 pl-0.5">
              {entries.map((entry) => {
                const isSelected = normalizedCurrent === entry.name.trim().toLowerCase()
                const isHighlighted = entry.isCustom || entry.usageCount >= 2

                if (entry.isCustom) {
                  return (
                    <div
                      key={`${bucket}-${entry.name}`}
                      onContextMenu={(e) => {
                        e.preventDefault()
                        onDeleteCustomChip(idx, entry.name)
                      }}
                      title="Menu baru tersimpan otomatis. Klik kanan atau ketuk × untuk hapus dari kamus."
                      className={`inline-flex items-center rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                        isSelected
                          ? 'bg-amber-400 border border-amber-500 text-slate-950 font-bold'
                          : 'bg-emerald-50 border border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectChip(idx, entry.name)}
                        className="pl-3 pr-1.5 py-1.5 inline-flex items-center gap-1 active:scale-95 cursor-pointer"
                      >
                        <Sparkles
                          size={11}
                          className={isSelected ? 'text-slate-900 shrink-0' : 'text-emerald-600 shrink-0'}
                        />
                        <span>{entry.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onDeleteCustomChip(idx, entry.name)
                        }}
                        title={`Hapus "${entry.name}" dari kamus`}
                        aria-label={`Hapus ${entry.name} dari kamus`}
                        className={`mr-1.5 w-4 h-4 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-slate-800 hover:bg-amber-500/50'
                            : 'text-emerald-700/70 hover:bg-red-100 hover:text-red-600'
                        }`}
                      >
                        <X size={10} />
                      </button>
                    </div>
                  )
                }

                return (
                  <button
                    key={`${bucket}-${entry.name}`}
                    type="button"
                    onClick={() => onSelectChip(idx, entry.name)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold active:scale-95 whitespace-nowrap shrink-0 inline-flex items-center gap-1 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 border border-amber-500 text-slate-950 font-bold'
                        : isHighlighted
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-amber-50 border border-amber-200 text-slate-800 hover:bg-amber-100'
                    }`}
                  >
                    {isHighlighted ? (
                      <Star
                        size={11}
                        className={
                          isSelected
                            ? 'fill-slate-900 text-slate-900 shrink-0'
                            : 'fill-emerald-500 text-emerald-600 shrink-0'
                        }
                      />
                    ) : null}
                    <span>{entry.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
