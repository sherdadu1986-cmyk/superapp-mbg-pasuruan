'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import { uploadRelawanProfilePhotoStrict } from '@/lib/relawan-photo'
import { isValidRelawanPhotoUrl } from '@/lib/relawan-sppg'

interface RelawanPhotoUploaderProps {
  fotoUrl: string
  photoFile: File | null
  nik?: string
  onPhotoChange: (nextUrl: string, nextFile: File | null) => void
  validationError?: string | null
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export default function RelawanPhotoUploader({
  fotoUrl,
  photoFile,
  nik,
  onPhotoChange,
  validationError,
  containerRef,
}: RelawanPhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [localPreview, setLocalPreview] = useState<string>('')
  const [statusInfo, setStatusInfo] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!fotoUrl && !photoFile) {
      setLocalPreview('')
      setStatusInfo(null)
    }
  }, [fotoUrl, photoFile])

  const attemptUploadFile = async (file: File) => {
    setUploading(true)
    setErrorMsg(null)
    setStatusInfo(null)
    try {
      const res = await uploadRelawanProfilePhotoStrict(file, nik)
      setLocalPreview(res.previewDataUrl)

      if (res.success && isValidRelawanPhotoUrl(res.url)) {
        onPhotoChange(res.url, file)
        setStatusInfo(`Foto terunggah ke cloud (${res.sizeKB} KB · ${res.width}×${res.height}px)`)
      } else {
        // Keep selected file for retry, never store non-http fallback into foto_url
        onPhotoChange('', file)
        setErrorMsg(
          res.errorMessage ||
            'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.'
        )
      }
    } catch {
      onPhotoChange('', file)
      setErrorMsg(
        'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.'
      )
    } finally {
      setUploading(false)
    }
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Format file harus berupa gambar JPG, PNG, atau WebP')
      return
    }

    await attemptUploadFile(file)
  }

  const handleRemovePhoto = () => {
    setLocalPreview('')
    setStatusInfo(null)
    setErrorMsg(null)
    onPhotoChange('', null)
  }

  const hasValidCloudUrl = isValidRelawanPhotoUrl(fotoUrl)
  const displayPreview = hasValidCloudUrl ? fotoUrl : localPreview
  const missingPhotoWarning = !hasValidCloudUrl && !photoFile

  const activeError =
    errorMsg ||
    (!hasValidCloudUrl && validationError ? validationError : null)

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className={`rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4 border transition-colors focus:outline-none ${
        activeError || missingPhotoWarning
          ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-500/15'
          : 'bg-slate-50/90 border-emerald-300'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Preview Frame */}
      <button
        type="button"
        onClick={() => !uploading && inputRef.current?.click()}
        className={`relative w-28 h-28 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
          displayPreview && hasValidCloudUrl
            ? 'border-2 border-emerald-400 bg-white shadow-xs'
            : 'border-2 border-dashed border-rose-400 bg-white hover:border-rose-500'
        }`}
        title={displayPreview ? 'Klik untuk ganti pas foto' : 'Klik untuk unggah pas foto'}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-1.5 text-[#0F294A]">
            <Loader2 size={24} className="animate-spin" />
            <span className="text-[10px] font-bold">Mengunggah...</span>
          </div>
        ) : displayPreview ? (
          <img
            src={displayPreview}
            alt="Pas Foto Relawan"
            className="w-28 h-28 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-rose-500 px-2 text-center">
            <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
              <User size={20} />
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600">
              <Camera size={11} /> Pas Foto *
            </span>
          </div>
        )}
      </button>

      {/* Instructions, Warning Banner & Actions */}
      <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
        <div>
          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
            Pas Foto / Foto Profil Relawan <span className="text-rose-500">*</span>
          </h4>
          <p className="text-[11px] text-slate-600 leading-snug mt-0.5">
            Otomatis dikompresi ke maks. 600×600 px (JPG) dan wajib berhasil terunggah ke server sebelum formulir dapat dikirim.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            {displayPreview ? <RefreshCw size={13} /> : <Upload size={13} />}
            <span>{displayPreview ? 'Ganti Foto' : 'Pilih Foto / Kamera'}</span>
          </button>

          {photoFile && !hasValidCloudUrl ? (
            <button
              type="button"
              disabled={uploading}
              onClick={() => attemptUploadFile(photoFile)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <RefreshCw size={13} />
              <span>Coba Unggah Ulang</span>
            </button>
          ) : null}

          {displayPreview ? (
            <button
              type="button"
              disabled={uploading}
              onClick={handleRemovePhoto}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              <span>Hapus Foto</span>
            </button>
          ) : null}
        </div>

        {statusInfo && hasValidCloudUrl ? (
          <p className="text-[11px] font-bold text-emerald-700 flex items-center justify-center sm:justify-start gap-1">
            <CheckCircle2 size={13} className="shrink-0" />
            <span>{statusInfo}</span>
          </p>
        ) : null}

        {activeError ? (
          <div className="bg-rose-100/90 border border-rose-300 rounded-xl px-3 py-2 text-[11.5px] font-bold text-rose-800 flex items-start gap-1.5 text-left">
            <AlertCircle size={14} className="text-rose-600 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        ) : missingPhotoWarning ? (
          <div className="bg-rose-100/80 border border-rose-300 rounded-xl px-3 py-2 text-[11.5px] font-bold text-rose-800 flex items-start gap-1.5 text-left">
            <AlertCircle size={14} className="text-rose-600 shrink-0 mt-0.5" />
            <span>Wajib mengunggah Pas Foto / Foto Profil sebelum mengirim formulir.</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}
