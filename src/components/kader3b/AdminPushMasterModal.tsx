'use client'

import React, { useState, useEffect } from 'react'
import {
  X,
  UploadCloud,
  CheckCircle2,
  Archive,
  BadgeCheck,
  AlertTriangle,
  Loader2
} from 'lucide-react'

interface AdminPushMasterModalProps {
  isOpen: boolean
  onClose: () => void
  posyanduName: string
  counts: {
    bumilValid: number
    busuiValid: number
    balitaValid: number
    totalValid: number
    totalInvalid: number
  }
  onExecuteUpload: () => Promise<{
    kelompokNama: string
    insertedCount: number
    updatedCount: number
    uploadedRowIds: string[]
  }>
  onMarkSynced: (ids: string[]) => Promise<void>
}

export default function AdminPushMasterModal({
  isOpen,
  onClose,
  posyanduName,
  counts,
  onExecuteUpload,
  onMarkSynced
}: AdminPushMasterModalProps) {
  const [step, setStep] = useState<'confirm' | 'done'>('confirm')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isMarkingSynced, setIsMarkingSynced] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [uploadResult, setUploadResult] = useState<{
    kelompokNama: string
    insertedCount: number
    updatedCount: number
    uploadedRowIds: string[]
  } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setStep('confirm')
    setIsSubmitting(false)
    setIsMarkingSynced(false)
    setErrorMsg('')
    setUploadResult(null)
  }, [isOpen])

  if (!isOpen) return null

  const handleConfirmUpload = async () => {
    setIsSubmitting(true)
    setErrorMsg('')
    try {
      const res = await onExecuteUpload()
      setUploadResult(res)
      setStep('done')
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengupload data ke Master.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChooseMarkSynced = async () => {
    if (!uploadResult) {
      onClose()
      return
    }
    setIsMarkingSynced(true)
    try {
      await onMarkSynced(uploadResult.uploadedRowIds)
      onClose()
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menandai status staging.')
    } finally {
      setIsMarkingSynced(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => {
        if (!isSubmitting && !isMarkingSynced) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Upload Data Valid ke Kelompok Penerima Manfaat"
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              {step === 'confirm' ? <UploadCloud size={18} /> : <CheckCircle2 size={18} />}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 truncate">
                {step === 'confirm'
                  ? 'Upload ke Kelompok Penerima Manfaat'
                  : 'Upload ke Master Berhasil'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{posyanduName}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting || isMarkingSynced}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        {step === 'confirm' ? (
          <div className="p-4 space-y-3.5">
            <p className="text-xs text-slate-600 leading-relaxed">
              Hanya data berstatus <strong className="text-emerald-700">Valid</strong> dari{' '}
              <strong>{posyanduName}</strong> yang akan dimasukkan/diperbarui (upsert NIK) ke tabel
              Master <strong>Kelompok Penerima Manfaat</strong>.
            </p>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Ibu Hamil Valid</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {counts.bumilValid} data
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Ibu Menyusui Valid</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {counts.busuiValid} data
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Balita Valid</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {counts.balitaValid} data
                </span>
              </div>
              <div className="pt-1.5 border-t border-emerald-200 flex items-center justify-between text-xs font-bold text-emerald-800">
                <span>Total Siap Upload</span>
                <span className="tabular-nums">{counts.totalValid} Data Valid</span>
              </div>
            </div>

            {counts.totalInvalid > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 flex items-start gap-2 text-[11px] text-amber-800">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-600" />
                <span>
                  {counts.totalInvalid} data berstatus <strong>Perlu Cek</strong> akan dilewati dan
                  tetap tersimpan di staging untuk diperbaiki kader.
                </span>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting || counts.totalValid === 0}
                onClick={handleConfirmUpload}
                className="flex-1 h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Mengupload ke Master...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud size={15} />
                    <span>Upload {counts.totalValid} Data Valid</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 space-y-1">
              <p className="text-xs font-bold text-emerald-900">
                Data berhasil masuk ke Master: {uploadResult?.kelompokNama}
              </p>
              <p className="text-xs text-emerald-800">
                <strong>{uploadResult?.insertedCount ?? 0}</strong> data baru ditambahkan ·{' '}
                <strong>{uploadResult?.updatedCount ?? 0}</strong> data eksisting diperbarui.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Pilih perlakuan data pada tabel staging Kader 3B:
              </p>

              <button
                type="button"
                disabled={isMarkingSynced}
                onClick={handleChooseMarkSynced}
                className="w-full p-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-3 text-left transition cursor-pointer disabled:opacity-60"
              >
                <BadgeCheck size={18} className="shrink-0" />
                <div>
                  <p className="text-xs font-bold">Tandai Sudah Masuk Master</p>
                  <p className="text-[11px] opacity-90">
                    Data tetap tampil dengan badge &ldquo;Masuk Master&rdquo; sebagai penanda selesai.
                  </p>
                </div>
              </button>

              <button
                type="button"
                disabled={isMarkingSynced}
                onClick={onClose}
                className="w-full p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 flex items-center gap-3 text-left transition cursor-pointer disabled:opacity-60"
              >
                <Archive size={18} className="text-slate-500 shrink-0" />
                <div>
                  <p className="text-xs font-bold">Tetap Simpan Sebagai Arsip</p>
                  <p className="text-[11px] text-slate-500">
                    Biarkan daftar staging seperti semula tanpa mengubah status arsip kader.
                  </p>
                </div>
              </button>
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
