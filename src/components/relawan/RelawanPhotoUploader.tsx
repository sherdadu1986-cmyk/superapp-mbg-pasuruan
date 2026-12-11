'use client'

import React, { useRef, useState } from 'react'
import { AlertCircle, Camera, CheckCircle2, Loader2, RefreshCw, Trash2, Upload, User } from 'lucide-react'
import { uploadRelawanProfilePhoto } from '@/lib/relawan-photo'

interface RelawanPhotoUploaderProps {
  fotoUrl: string
  nik?: string
  onChangeUrl: (nextUrl: string) => void
  validationError?: string | null
  containerRef?: React.RefObject<HTMLDivElement | null>
}

export default function RelawanPhotoUploader({
  fotoUrl,
  nik,
  onChangeUrl,
  validationError,
  containerRef,
}: RelawanPhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [statusInfo, setStatusInfo] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Format file harus berupa gambar JPG, PNG, atau WebP')
      return
    }

    setUploading(true)
    setErrorMsg(null)
    setStatusInfo(null)
    try {
      const res = await uploadRelawanProfilePhoto(file, nik)
      onChangeUrl(res.url)
      if (res.uploadedToStorage) {
        setStatusInfo(`Foto diunggah (${res.sizeKB} KB · ${res.width}×${res.height}px)`)
      } else {
        setStatusInfo(
          res.warningMessage ||
            `Foto siap & terkompresi (${res.sizeKB} KB · ${res.width}×${res.height}px)`
        )
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal memproses pas foto relawan')
    } finally {
      setUploading(false)
    }
  }

  const handleRemovePhoto = () => {
    onChangeUrl('')
    setStatusInfo(null)
    setErrorMsg(null)
  }

  const activeError = errorMsg || (!fotoUrl && validationError ? validationError : null)

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className={`rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4 border transition-colors focus:outline-none ${
        activeError
          ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-500/20'
          : 'bg-slate-50/90 border-slate-200'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Preview Frame (w-28 h-28 rounded-2xl object-cover border-2 border-dashed) */}
      <button
        type="button"
        onClick={() => !uploading && inputRef.current?.click()}
        className={`relative w-28 h-28 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
          fotoUrl
            ? 'border-2 border-emerald-300 bg-white shadow-xs'
            : activeError
              ? 'border-2 border-dashed border-rose-400 bg-white hover:border-rose-500'
              : 'border-2 border-dashed border-slate-300 bg-white hover:border-blue-400'
        }`}
        title={fotoUrl ? 'Klik untuk ganti pas foto' : 'Klik untuk unggah pas foto'}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-1.5 text-[#0F294A]">
            <Loader2 size={24} className="animate-spin" />
            <span className="text-[10px] font-bold">Mengompresi...</span>
          </div>
        ) : fotoUrl ? (
          <img
            src={fotoUrl}
            alt="Pas Foto Relawan"
            className="w-28 h-28 rounded-2xl object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-slate-400 px-2 text-center">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
              <User size={20} />
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
              <Camera size={11} /> Pas Foto *
            </span>
          </div>
        )}
      </button>

      {/* Instructions & Action Buttons */}
      <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
        <div>
          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
            Pas Foto / Foto Profil Relawan <span className="text-rose-500">*</span>
          </h4>
          <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
            Wajib diunggah dari galeri HP atau kamera. Otomatis dikompresi ke maks. 600×600 px (JPG ringan) &amp; disimpan ke cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F294A] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            {fotoUrl ? <RefreshCw size={13} /> : <Upload size={13} />}
            <span>{fotoUrl ? 'Ganti Foto' : 'Pilih Foto / Kamera'}</span>
          </button>

          {fotoUrl ? (
            <button
              type="button"
              disabled={uploading}
              onClick={handleRemovePhoto}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Trash2 size={13} />
              <span>Hapus Foto</span>
            </button>
          ) : null}
        </div>

        {statusInfo ? (
          <p className="text-[11px] font-semibold text-emerald-700 flex items-center justify-center sm:justify-start gap-1">
            <CheckCircle2 size={12} className="shrink-0" />
            <span>{statusInfo}</span>
          </p>
        ) : null}

        {activeError ? (
          <p className="text-xs font-bold text-rose-600 flex items-center justify-center sm:justify-start gap-1">
            <AlertCircle size={13} className="shrink-0" />
            <span>{activeError}</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
