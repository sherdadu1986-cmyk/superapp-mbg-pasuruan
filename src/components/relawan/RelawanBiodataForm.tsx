'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Home,
  Loader2,
  Save,
  User,
} from 'lucide-react'
import {
  checkDuplicateRelawanNik,
  digitsOnly,
  DIVISI_RELAWAN,
  formatNamaKapitalRapi,
  getSectionCompletionStats,
  GOLONGAN_DARAH_OPTIONS,
  isValidRelawanEmail,
  isValidRelawanPhotoUrl,
  JENIS_KELAMIN_OPTIONS,
  PENDIDIKAN_TERAKHIR_OPTIONS,
  RELAWAN_EMAIL_ERROR,
  STANDARD_PENDIDIKAN_OPTIONS,
  STATUS_KEAKTIFAN_OPTIONS,
  STATUS_PERKAWINAN_OPTIONS,
  validateRelawanFieldErrors,
  type RelawanBiodata,
} from '@/lib/relawan-sppg'
import { uploadRelawanProfilePhotoStrict } from '@/lib/relawan-photo'
import RelawanPhotoUploader from '@/components/relawan/RelawanPhotoUploader'

const STANDARD_EDU_SET = new Set<string>(STANDARD_PENDIDIKAN_OPTIONS)

interface RelawanBiodataFormProps {
  value: RelawanBiodata
  onChange: (next: RelawanBiodata) => void
  onSubmit: (validated: RelawanBiodata) => Promise<void>
  submitting?: boolean
  submitLabel?: string
  editingId?: string
  mode?: 'admin' | 'self-service'
  onCancel?: () => void
  externalError?: string | null
}

export default function RelawanBiodataForm({
  value,
  onChange,
  onSubmit,
  submitting = false,
  submitLabel = 'Simpan Biodata Relawan',
  editingId,
  mode = 'admin',
  onCancel,
  externalError,
}: RelawanBiodataFormProps) {
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [showErrors, setShowErrors] = useState(false)
  const [duplicateNikName, setDuplicateNikName] = useState<string | null>(null)
  const [checkingNik, setCheckingNik] = useState(false)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [uploadingAtSubmit, setUploadingAtSubmit] = useState(false)
  const [isLainnyaEdu, setIsLainnyaEdu] = useState<boolean>(() => {
    const trimmed = String(value.pendidikan_terakhir || '').trim()
    return Boolean(trimmed) && !STANDARD_EDU_SET.has(trimmed)
  })
  const photoContainerRef = useRef<HTMLDivElement | null>(null)

  const cleanNik = digitsOnly(value.nik)
  const cleanKk = digitsOnly(value.no_kk)
  const cleanBni = digitsOnly(value.no_rekening_bni)
  const cleanEmail = String(value.email || '').trim().toLowerCase()
  const isEmailValid = isValidRelawanEmail(cleanEmail)
  const emailInlineError = fieldErrors.email || (!isEmailValid ? RELAWAN_EMAIL_ERROR : null)
  const hasPhotoReady = Boolean(photoFile || isValidRelawanPhotoUrl(value.foto_url))

  useEffect(() => {
    if (!value.foto_url) {
      // keep photoFile if user selected a pending local file, only clear on editing target switch
    }
  }, [value.foto_url])

  useEffect(() => {
    setPhotoFile(null)
  }, [editingId])

  // Sync Lainnya state automatically when editing existing record with custom education
  useEffect(() => {
    const trimmed = String(value.pendidikan_terakhir || '').trim()
    if (trimmed && !STANDARD_EDU_SET.has(trimmed)) {
      setIsLainnyaEdu(true)
    } else if (STANDARD_EDU_SET.has(trimmed)) {
      setIsLainnyaEdu(false)
    }
  }, [editingId, value.pendidikan_terakhir])

  // Real-time anti-duplicate check when 16-digit NIK is entered
  useEffect(() => {
    let active = true
    if (!/^\d{16}$/.test(cleanNik)) {
      setDuplicateNikName(null)
      setCheckingNik(false)
      return
    }
    setCheckingNik(true)
    const timer = setTimeout(async () => {
      const res = await checkDuplicateRelawanNik(cleanNik, editingId)
      if (!active) return
      setDuplicateNikName(res.isDuplicate ? res.existingName || 'Relawan Terdaftar' : null)
      setCheckingNik(false)
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [cleanNik, editingId])

  const completion = useMemo(
    () => getSectionCompletionStats(value, { hasPendingPhotoFile: Boolean(photoFile) }),
    [value, photoFile]
  )

  const updateField = <K extends keyof RelawanBiodata>(key: K, val: RelawanBiodata[K]) => {
    onChange({ ...value, [key]: val })
    if (showErrors) {
      setFieldErrors((prev) => {
        const copy = { ...prev }
        delete copy[key as string]
        return copy
      })
    }
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // 1. Strict Fail-Fast Photo Check & Mandatory Upload BEFORE insert/update
    let finalFotoUrl = String(value.foto_url || '').trim()
    if (!isValidRelawanPhotoUrl(finalFotoUrl)) {
      if (!photoFile) {
        const msg = 'Wajib mengunggah Pas Foto / Foto Profil sebelum mengirim formulir.'
        setFieldErrors((prev) => ({ ...prev, foto_url: msg }))
        setShowErrors(true)
        photoContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        photoContainerRef.current?.focus()
        return
      }

      setUploadingAtSubmit(true)
      try {
        const uploadRes = await uploadRelawanProfilePhotoStrict(photoFile, cleanNik)
        if (!uploadRes.success || !isValidRelawanPhotoUrl(uploadRes.url)) {
          const errText =
            'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.'
          setFieldErrors((prev) => ({ ...prev, foto_url: errText }))
          setShowErrors(true)
          photoContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          photoContainerRef.current?.focus()
          return
        }
        finalFotoUrl = uploadRes.url
      } catch {
        const errText =
          'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.'
        setFieldErrors((prev) => ({ ...prev, foto_url: errText }))
        setShowErrors(true)
        photoContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        photoContainerRef.current?.focus()
        return
      } finally {
        setUploadingAtSubmit(false)
      }
    }

    // 2. Final duplicate check right before submit
    let dupName = duplicateNikName
    if (/^\d{16}$/.test(cleanNik)) {
      const check = await checkDuplicateRelawanNik(cleanNik, editingId)
      dupName = check.isDuplicate ? check.existingName || 'Relawan Terdaftar' : null
      setDuplicateNikName(dupName)
    }

    const formatted: RelawanBiodata = {
      ...value,
      foto_url: finalFotoUrl,
      nama_lengkap: formatNamaKapitalRapi(value.nama_lengkap),
      nik: digitsOnly(value.nik),
      no_kk: digitsOnly(value.no_kk),
      nama_ibu_kandung: formatNamaKapitalRapi(value.nama_ibu_kandung),
      email: String(value.email || '').trim().toLowerCase(),
      no_hp: digitsOnly(value.no_hp),
      kode_pos: digitsOnly(value.kode_pos),
      pendidikan_terakhir: value.pendidikan_terakhir.trim().replace(/\s+/g, ' '),
      no_rekening_bni: digitsOnly(value.no_rekening_bni),
    }
    onChange(formatted)

    const errors = validateRelawanFieldErrors(formatted, { duplicateNikName: dupName })
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      setShowErrors(true)
      if (errors.foto_url && photoContainerRef.current) {
        photoContainerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
        photoContainerRef.current.focus()
      }
      return
    }

    await onSubmit(formatted)
  }

  const inputBase =
    'w-full px-3.5 py-2.5 rounded-xl border bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 transition-colors'
  const normalBorder = 'border-slate-300 focus:ring-blue-500/25 focus:border-blue-500'
  const errorBorder = 'border-rose-400 bg-rose-50/40 focus:ring-rose-500/25 focus:border-rose-500'

  return (
    <form onSubmit={handleFormSubmit} className="space-y-5">
      {/* Progress Indicator 4 Bagian */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700">
            Kelengkapan Formulir 4 Bagian
          </span>
          <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-mono">
            {completion.completedCount}/4 Bagian ({completion.percent}%)
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { label: 'A. Identitas', done: completion.partADone },
            { label: 'B. Kependudukan', done: completion.partBDone },
            { label: 'C. Pendidikan', done: completion.partCDone },
            { label: 'D. Kepegawaian', done: completion.partDDone },
          ].map((part) => (
            <div
              key={part.label}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
                part.done
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              {part.done ? (
                <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
              ) : (
                <span className="w-3 h-3 rounded-full border-2 border-slate-300 shrink-0" />
              )}
              <span className="truncate">{part.label}</span>
            </div>
          ))}
        </div>
      </div>

      {externalError ? (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs font-semibold flex items-start gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <span>{externalError}</span>
        </div>
      ) : null}

      {/* BAGIAN A. DATA IDENTITAS PRIBADI */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
          <span className="w-7 h-7 rounded-lg bg-[#0F294A] text-white flex items-center justify-center shrink-0">
            <User size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Bagian A. Data Identitas Pribadi
            </h3>
            <p className="text-[11px] text-slate-500">
              Sesuai KTP dan Kartu Keluarga aktif.
            </p>
          </div>
        </div>

        <RelawanPhotoUploader
          fotoUrl={value.foto_url}
          photoFile={photoFile}
          nik={value.nik}
          onPhotoChange={(nextUrl, nextFile) => {
            setPhotoFile(nextFile)
            updateField('foto_url', nextUrl)
          }}
          validationError={fieldErrors.foto_url || null}
          containerRef={photoContainerRef}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* 1. Nama Lengkap */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              1. Nama Lengkap <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={value.nama_lengkap}
              onChange={(e) => updateField('nama_lengkap', e.target.value)}
              onBlur={() => updateField('nama_lengkap', formatNamaKapitalRapi(value.nama_lengkap))}
              placeholder="Contoh: BUDI SANTOSO"
              className={`${inputBase} uppercase ${fieldErrors.nama_lengkap ? errorBorder : normalBorder}`}
            />
            {fieldErrors.nama_lengkap ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.nama_lengkap}</p>
            ) : null}
          </div>

          {/* 2. NIK (16 Digit) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                2. NIK (16 Digit) <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[10.5px] font-mono font-bold ${
                  cleanNik.length === 16 ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {cleanNik.length}/16 digit
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={16}
              value={cleanNik}
              onChange={(e) => updateField('nik', digitsOnly(e.target.value).slice(0, 16))}
              placeholder="16 digit angka NIK KTP"
              className={`${inputBase} font-mono ${
                duplicateNikName || fieldErrors.nik ? errorBorder : normalBorder
              }`}
            />
            {checkingNik ? (
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <Loader2 size={11} className="animate-spin" /> Mengecek duplikasi NIK...
              </p>
            ) : duplicateNikName ? (
              <p className="text-[11px] text-rose-600 font-bold mt-1 flex items-center gap-1">
                <AlertCircle size={12} className="shrink-0" />
                NIK sudah terdaftar atas nama {duplicateNikName}
              </p>
            ) : fieldErrors.nik ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.nik}</p>
            ) : cleanNik.length === 16 ? (
              <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                <CheckCircle2 size={12} /> NIK 16 digit tersedia
              </p>
            ) : null}
          </div>

          {/* 3. Nomor Kartu Keluarga (No. KK) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">
                3. Nomor Kartu Keluarga (No. KK) <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[10.5px] font-mono font-bold ${
                  cleanKk.length === 16 ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {cleanKk.length}/16 digit
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={16}
              value={cleanKk}
              onChange={(e) => updateField('no_kk', digitsOnly(e.target.value).slice(0, 16))}
              placeholder="16 digit angka No. KK"
              className={`${inputBase} font-mono ${fieldErrors.no_kk ? errorBorder : normalBorder}`}
            />
            {fieldErrors.no_kk ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.no_kk}</p>
            ) : null}
          </div>

          {/* 4. Jenis Kelamin */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              4. Jenis Kelamin <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {JENIS_KELAMIN_OPTIONS.map((jk) => {
                const active = value.jenis_kelamin === jk
                return (
                  <button
                    key={jk}
                    type="button"
                    onClick={() => updateField('jenis_kelamin', jk)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0F294A] text-white border-[#0F294A]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {jk}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5. Tempat Lahir */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              5. Tempat Lahir <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={value.tempat_lahir}
              onChange={(e) => updateField('tempat_lahir', e.target.value)}
              placeholder="Contoh: Pasuruan"
              className={`${inputBase} ${fieldErrors.tempat_lahir ? errorBorder : normalBorder}`}
            />
            {fieldErrors.tempat_lahir ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.tempat_lahir}</p>
            ) : null}
          </div>

          {/* 6. Tanggal Lahir */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              6. Tanggal Lahir <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={value.tanggal_lahir}
              onChange={(e) => updateField('tanggal_lahir', e.target.value)}
              className={`${inputBase} ${fieldErrors.tanggal_lahir ? errorBorder : normalBorder}`}
            />
            {fieldErrors.tanggal_lahir ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.tanggal_lahir}</p>
            ) : null}
          </div>

          {/* 7. Nama Ibu Kandung */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              7. Nama Ibu Kandung <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={value.nama_ibu_kandung}
              onChange={(e) => updateField('nama_ibu_kandung', e.target.value)}
              onBlur={() =>
                updateField('nama_ibu_kandung', formatNamaKapitalRapi(value.nama_ibu_kandung))
              }
              placeholder="Contoh: SITI AMINAH"
              className={`${inputBase} uppercase ${
                fieldErrors.nama_ibu_kandung ? errorBorder : normalBorder
              }`}
            />
            {fieldErrors.nama_ibu_kandung ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                {fieldErrors.nama_ibu_kandung}
              </p>
            ) : null}
          </div>

          {/* 8. Alamat Email */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              8. Alamat Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              value={value.email}
              onChange={(e) => updateField('email', e.target.value)}
              onBlur={() => updateField('email', value.email.trim().toLowerCase())}
              placeholder="Contoh: nama.relawan@gmail.com"
              className={`${inputBase} ${emailInlineError ? errorBorder : normalBorder}`}
            />
            {emailInlineError ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1 flex items-center gap-1">
                <AlertCircle size={12} className="shrink-0" />
                <span>{emailInlineError}</span>
              </p>
            ) : (
              <p className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                <CheckCircle2 size={12} /> Format email valid
              </p>
            )}
          </div>

          {/* 9. Nomor HP / WhatsApp */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              9. Nomor HP / WhatsApp <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={digitsOnly(value.no_hp)}
              onChange={(e) => updateField('no_hp', digitsOnly(e.target.value).slice(0, 15))}
              placeholder="081234567890 atau 628..."
              className={`${inputBase} font-mono ${fieldErrors.no_hp ? errorBorder : normalBorder}`}
            />
            {fieldErrors.no_hp ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.no_hp}</p>
            ) : null}
          </div>
        </div>
      </section>

      {/* BAGIAN B. DATA KEPENDUDUKAN */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
          <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Home size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Bagian B. Data Kependudukan
            </h3>
            <p className="text-[11px] text-slate-500">
              Alamat domisili saat ini dan keterangan kependudukan.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* 1. Alamat Domisili Lengkap */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              1. Alamat Domisili Lengkap <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={value.alamat_domisili}
              onChange={(e) => updateField('alamat_domisili', e.target.value)}
              placeholder="Jalan / Dusun, RT/RW, Desa/Kelurahan, Kecamatan, Kabupaten/Kota"
              className={`${inputBase} resize-none ${fieldErrors.alamat_domisili ? errorBorder : normalBorder}`}
            />
            {fieldErrors.alamat_domisili ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.alamat_domisili}</p>
            ) : null}
          </div>

          {/* 2. Kode Pos */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              2. Kode Pos <span className="text-slate-400 font-normal">(5 digit, opsional)</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={5}
              value={digitsOnly(value.kode_pos)}
              onChange={(e) => updateField('kode_pos', digitsOnly(e.target.value).slice(0, 5))}
              placeholder="67173"
              className={`${inputBase} font-mono ${fieldErrors.kode_pos ? errorBorder : normalBorder}`}
            />
            {fieldErrors.kode_pos ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.kode_pos}</p>
            ) : null}
          </div>

          {/* 3. Status Perkawinan */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              3. Status Perkawinan <span className="text-rose-500">*</span>
            </label>
            <select
              value={value.status_perkawinan}
              onChange={(e) => updateField('status_perkawinan', e.target.value)}
              className={`${inputBase} ${normalBorder}`}
            >
              {STATUS_PERKAWINAN_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Golongan Darah */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              4. Golongan Darah
            </label>
            <div className="flex flex-wrap gap-1.5">
              {GOLONGAN_DARAH_OPTIONS.map((gd) => {
                const active = value.golongan_darah === gd
                return (
                  <button
                    key={gd}
                    type="button"
                    onClick={() => updateField('golongan_darah', gd)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {gd}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5. NPWP */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              5. NPWP <span className="text-slate-400 font-normal">(Jika ada, opsional)</span>
            </label>
            <input
              type="text"
              value={value.npwp}
              onChange={(e) => updateField('npwp', e.target.value)}
              placeholder="Contoh: 12.345.678.9-012.000"
              className={`${inputBase} font-mono ${normalBorder}`}
            />
          </div>
        </div>
      </section>

      {/* BAGIAN C. DATA PENDIDIKAN */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
          <span className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
            <GraduationCap size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Bagian C. Data Pendidikan <span className="text-rose-500">*</span>
            </h3>
            <p className="text-[11px] text-slate-500">Pilih jenjang pendidikan terakhir yang ditempuh.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {PENDIDIKAN_TERAKHIR_OPTIONS.map((edu) => {
            const active =
              edu === 'Lainnya'
                ? isLainnyaEdu
                : !isLainnyaEdu && value.pendidikan_terakhir === edu
            return (
              <button
                key={edu}
                type="button"
                onClick={() => {
                  if (edu === 'Lainnya') {
                    setIsLainnyaEdu(true)
                    if (
                      STANDARD_EDU_SET.has(value.pendidikan_terakhir.trim()) ||
                      value.pendidikan_terakhir.trim().toLowerCase() === 'lainnya'
                    ) {
                      updateField('pendidikan_terakhir', '')
                    }
                  } else {
                    setIsLainnyaEdu(false)
                    updateField('pendidikan_terakhir', edu)
                  }
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {edu}
              </button>
            )
          })}
        </div>

        {isLainnyaEdu ? (
          <div className="pt-1">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Jenjang / Jurusan Pendidikan Terakhir <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={value.pendidikan_terakhir === 'Lainnya' ? '' : value.pendidikan_terakhir}
              onChange={(e) => updateField('pendidikan_terakhir', e.target.value)}
              onBlur={() =>
                updateField(
                  'pendidikan_terakhir',
                  value.pendidikan_terakhir.trim().replace(/\s+/g, ' ')
                )
              }
              placeholder="Tuliskan jenjang/jurusan pendidikan terakhir (Contoh: D3 Gizi, D4 Tata Boga, S2)"
              className={`${inputBase} ${fieldErrors.pendidikan_terakhir ? errorBorder : normalBorder}`}
            />
          </div>
        ) : null}

        {fieldErrors.pendidikan_terakhir ? (
          <p className="text-[11px] text-rose-600 font-semibold">{fieldErrors.pendidikan_terakhir}</p>
        ) : null}
      </section>

      {/* BAGIAN D. DATA KEPEGAWAIAN */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-2.5">
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Briefcase size={15} />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Bagian D. Data Kepegawaian SPPG
            </h3>
            <p className="text-[11px] text-slate-500">
              Penempatan divisi resmi SPPG, status aktif, dan nomor rekening BNI.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* 1. Divisi Penugasan (20 divisi) */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">
              1. Divisi Penugasan (20 Divisi Resmi SPPG) <span className="text-rose-500">*</span>
            </label>
            <select
              value={value.divisi_penugasan}
              onChange={(e) => updateField('divisi_penugasan', e.target.value)}
              className={`${inputBase} font-semibold ${fieldErrors.divisi_penugasan ? errorBorder : normalBorder}`}
            >
              {DIVISI_RELAWAN.map((div) => (
                <option key={div} value={div}>
                  {div}
                </option>
              ))}
            </select>
            {fieldErrors.divisi_penugasan ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.divisi_penugasan}</p>
            ) : null}
          </div>

          {/* 2. Status Keaktifan */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              2. Status Keaktifan
            </label>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_KEAKTIFAN_OPTIONS.map((st) => {
                const active =
                  (value.status_keaktifan === 'Non-Aktif' ? 'Nonaktif' : value.status_keaktifan) === st
                const activeClass =
                  st === 'Aktif'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : st === 'Cuti'
                      ? 'bg-amber-500 text-white border-amber-500'
                      : 'bg-rose-600 text-white border-rose-600'
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateField('status_keaktifan', st)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? activeClass
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3. Tanggal Mulai Bekerja */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              3. Tanggal Mulai Bekerja <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              value={value.tanggal_mulai_bekerja}
              onChange={(e) => updateField('tanggal_mulai_bekerja', e.target.value)}
              className={`${inputBase} ${fieldErrors.tanggal_mulai_bekerja ? errorBorder : normalBorder}`}
            />
            {fieldErrors.tanggal_mulai_bekerja ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                {fieldErrors.tanggal_mulai_bekerja}
              </p>
            ) : null}
          </div>

          {/* 4. Nomor Rekening BNI */}
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <CreditCard size={13} className="text-amber-600" />
                <span>4. Nomor Rekening BNI</span>
                <span className="text-rose-500">*</span>
              </label>
              <span
                className={`text-[10.5px] font-mono font-bold ${
                  /^\d{8,16}$/.test(cleanBni) ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {cleanBni.length} digit (8–16)
              </span>
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={16}
              value={cleanBni}
              onChange={(e) =>
                updateField('no_rekening_bni', digitsOnly(e.target.value).slice(0, 16))
              }
              placeholder="Contoh: 1829301928 (hanya angka 8–16 digit)"
              className={`${inputBase} font-mono ${fieldErrors.no_rekening_bni ? errorBorder : normalBorder}`}
            />
            {fieldErrors.no_rekening_bni ? (
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                {fieldErrors.no_rekening_bni}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {showErrors && Object.keys(fieldErrors).length > 0 ? (
        <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl p-3 text-xs font-bold flex items-start gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <span>
            Lengkapi data wajib yang masih bertanda merah ({Object.values(fieldErrors)[0]}).
          </span>
        </div>
      ) : null}

      {/* Action Buttons */}
      <div
        className={`flex items-center gap-3 pt-1 ${
          mode === 'self-service' ? 'flex-col sm:flex-row' : 'justify-end'
        }`}
      >
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
          >
            Batal
          </button>
        ) : null}
        <button
          type="submit"
          disabled={
            submitting ||
            uploadingAtSubmit ||
            Boolean(duplicateNikName) ||
            !hasPhotoReady ||
            !isEmailValid
          }
          className={`${
            mode === 'self-service' ? 'w-full' : 'w-full sm:w-auto'
          } inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0F294A] hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer`}
        >
          {uploadingAtSubmit ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Mengunggah Pas Foto...</span>
            </>
          ) : submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Menyimpan Biodata...</span>
            </>
          ) : !hasPhotoReady ? (
            <span>Lengkapi Pas Foto &amp; Data Wajib untuk Mengirim</span>
          ) : !isEmailValid ? (
            <span>Lengkapi Alamat Email Aktif untuk Mengirim</span>
          ) : (
            <>
              <Save size={16} />
              <span>{submitLabel}</span>
            </>
          )}
        </button>
      </div>
    </form>
  )
}
