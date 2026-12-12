'use client'

import React, { useState } from 'react'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileEdit,
  FolderOpen,
  Loader2,
  Rocket,
  Trash2,
  Utensils,
  X,
} from 'lucide-react'
import {
  ArsipMenuGiziRecord,
  formatFullTanggalIndonesia,
  getRecordDraftProgress,
} from '@/lib/arsip-menu-gizi'

interface MenuEntryGateModalProps {
  isOpen: boolean
  drafts: ArsipMenuGiziRecord[]
  loadingDrafts: boolean
  deletingDate: string | null
  onClose: () => void
  onSelectCreateDraft: () => void
  onSelectPublishDirect: () => void
  onContinueDraft: (record: ArsipMenuGiziRecord) => void
  onDeleteDraft: (record: ArsipMenuGiziRecord) => Promise<void>
}

export default function MenuEntryGateModal({
  isOpen,
  drafts,
  loadingDrafts,
  deletingDate,
  onClose,
  onSelectCreateDraft,
  onSelectPublishDirect,
  onContinueDraft,
  onDeleteDraft,
}: MenuEntryGateModalProps) {
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<string | null>(null)

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-entry-gate-title"
    >
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-3xl shadow-2xl overflow-hidden my-auto">
        {/* Top Modal Header */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 bg-gradient-to-r from-slate-50 via-white to-amber-50/40 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0F294A] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Utensils size={20} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-full mb-1">
                Gerbang Pengisian Menu Gizi SPPG
              </span>
              <h2
                id="menu-entry-gate-title"
                className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight"
              >
                Pilih Alur Kerja Pembuatan Menu &amp; Pamflet
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Cicil pengisian lauk &amp; gizi di malam hari sebagai Draft, atau isi lengkap &amp; terbitkan langsung.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Gerbang Pilihan"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-7 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* 2 Main Choice Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Kartu 1: Buat Draft Menu (Cicil Bertahap) */}
            <button
              type="button"
              onClick={onSelectCreateDraft}
              className="group text-left rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 hover:border-amber-500 hover:shadow-lg p-5 transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <FileEdit size={20} />
                  </div>
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                    Cicil Bertahap • Tanpa Foto Dulu
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-amber-900">
                    Buat Draft Menu (Cicil Bertahap)
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1.5">
                    Isi rencana tanggal tayang, daftar lauk, dan nilai gizi malam ini tanpa perlu upload foto dulu. Lanjutkan besok saat foto ompreng siap.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/70 flex items-center justify-between text-xs sm:text-sm font-extrabold text-amber-800">
                <span>Masuk ke Mode Draft</span>
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-1 transition-transform"
                />
              </div>
            </button>

            {/* Kartu 2: Isi & Terbitkan Langsung */}
            <button
              type="button"
              onClick={onSelectPublishDirect}
              className="group text-left rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50/85 via-white to-sky-50/60 hover:border-emerald-500 hover:shadow-lg p-5 transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#0F294A] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                    <Rocket size={20} />
                  </div>
                  <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                    Lengkap Sekaligus • Langsung Tayang
                  </span>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 group-hover:text-[#0F294A]">
                    Isi &amp; Terbitkan Langsung
                  </h3>
                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1.5">
                    Lengkapi daftar menu, nilai gizi, dan foto ompreng sekaligus untuk langsung diterbitkan menjadi pamflet aktif.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-emerald-200/70 flex items-center justify-between text-xs sm:text-sm font-extrabold text-emerald-800">
                <span>Masuk ke Mode Terbitkan Langsung</span>
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-1 transition-transform"
                />
              </div>
            </button>
          </div>

          {/* Saved Drafts List Inside Gate Modal */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
              <div className="flex items-center gap-2">
                <FolderOpen size={17} className="text-amber-600" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Daftar Draft Menu Tersimpan
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900 border border-amber-200">
                  {drafts.length} Draft
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                Belum tayang di Mode Layar TV &amp; Beranda sebelum diterbitkan
              </span>
            </div>

            {loadingDrafts ? (
              <div className="py-8 flex items-center justify-center gap-2 text-slate-500 text-xs font-semibold">
                <Loader2 size={18} className="animate-spin text-amber-600" />
                Memuat daftar draft menu...
              </div>
            ) : drafts.length === 0 ? (
              <div className="py-6 px-4 rounded-xl bg-white border border-dashed border-slate-300 text-center space-y-1">
                <p className="text-xs sm:text-sm font-bold text-slate-700">
                  Belum ada draft menu yang tersimpan saat ini.
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500">
                  Pilih kartu <strong>Buat Draft Menu (Cicil Bertahap)</strong> di atas untuk menyiapkan jadwal menu besok tanpa harus upload foto terlebih dahulu.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
                {drafts.map((draft) => {
                  const progress = getRecordDraftProgress(draft)
                  const isDeletingThis = deletingDate === draft.tanggal_menu
                  const isConfirming = confirmDeleteDate === draft.tanggal_menu
                  const fullDateLabel = formatFullTanggalIndonesia(draft.tanggal_menu)
                  const mainItemsLabel =
                    draft.items.length > 0
                      ? draft.items.join(', ')
                      : 'Daftar lauk belum diisi'

                  return (
                    <div
                      key={draft.tanggal_menu}
                      className="rounded-xl bg-white border border-slate-200 hover:border-amber-300 p-3.5 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
                            <Calendar size={14} className="text-amber-600 shrink-0" />
                            {fullDateLabel}
                          </span>
                          <span className="text-[10.5px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                            {draft.tanggal_menu}
                          </span>
                          {draft.isLocalFallback ? (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              Draft Browser
                            </span>
                          ) : null}
                        </div>

                        <p className="text-xs text-slate-700 font-medium truncate">
                          <span className="font-bold text-slate-900">Lauk: </span>
                          {mainItemsLabel}
                        </p>

                        {/* Progress Cicilan Badges */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              progress.hasItems
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {progress.hasItems ? (
                              <>
                                <CheckCircle2 size={11} /> Daftar Lauk
                              </>
                            ) : (
                              '○ Daftar Lauk Kosong'
                            )}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              progress.hasNutrition
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {progress.hasNutrition ? (
                              <>
                                <CheckCircle2 size={11} /> Nilai Gizi
                              </>
                            ) : (
                              '○ Nilai Gizi Belum Diisi'
                            )}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              progress.hasFoodPhoto
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-100 text-amber-900 border-amber-300'
                            }`}
                          >
                            {progress.hasFoodPhoto ? (
                              <>
                                <CheckCircle2 size={11} /> Foto Ompreng
                              </>
                            ) : (
                              <>
                                <Clock size={11} /> Belum Ada Foto
                              </>
                            )}
                          </span>
                        </div>
                      </div>

                      {/* Quick Actions */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onContinueDraft(draft)}
                          disabled={isDeletingThis}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                        >
                          <FileEdit size={13} />
                          Lanjutkan Draft
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeletingThis}
                              onClick={async () => {
                                await onDeleteDraft(draft)
                                setConfirmDeleteDate(null)
                              }}
                              className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isDeletingThis ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                'Hapus'
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isDeletingThis}
                              onClick={() => setConfirmDeleteDate(null)}
                              className="px-2 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDate(draft.tanggal_menu)}
                            title="Hapus Draft"
                            aria-label={`Hapus Draft ${draft.tanggal_menu}`}
                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors cursor-pointer"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
