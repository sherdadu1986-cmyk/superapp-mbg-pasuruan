'use client'

import React, { useState, useRef } from 'react'
import {
  Check,
  ArrowLeft,
  Upload,
  FileSpreadsheet,
  Download,
  RotateCw,
  AlertTriangle,
  CheckCircle2,
  Trash2
} from 'lucide-react'
import {
  type Parsed3BImportResult,
  type NormalizedBnba3B,
  type SubKategori3B,
  applySubKategoriChange3B
} from '@/lib/bnba3b'
import { type Bnba3BFieldKey, formatIsoDateToDDMMYYYY } from '@/lib/bnba3bValidator'

interface Bnba3BImportWizardProps {
  groupName: string
  audit: Parsed3BImportResult
  isImporting: boolean
  onUpdateRowField: (rowIndex: number, updater: (prev: NormalizedBnba3B) => NormalizedBnba3B) => void
  onDeleteRow: (rowIndex: number) => void
  onReplaceExcelFile: (file: File) => Promise<void>
  onDownloadTemplate: () => void
  onClose: () => void
  onConfirmSave: () => Promise<void>
}

export default function Bnba3BImportWizard({
  groupName,
  audit,
  isImporting,
  onUpdateRowField,
  onDeleteRow,
  onReplaceExcelFile,
  onDownloadTemplate,
  onClose,
  onConfirmSave
}: Bnba3BImportWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(2)
  const [isParsingNewFile, setIsParsingNewFile] = useState(false)
  const replaceInputRef = useRef<HTMLInputElement>(null)

  const canProceedToConfirm = audit.totalRows > 0 && audit.invalidCount === 0

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIsParsingNewFile(true)
    try {
      await onReplaceExcelFile(file)
      setStep(2)
    } finally {
      setIsParsingNewFile(false)
    }
  }

  const handleSubKategoriSelect = (rowIndex: number, rawVal: string) => {
    const nextSub: SubKategori3B | '' =
      rawVal === 'POS - Balita' || rawVal === 'POS - Ibu Hamil' || rawVal === 'POS - Ibu Menyusui'
        ? rawVal
        : ''
    onUpdateRowField(rowIndex, (prev) => applySubKategoriChange3B(prev, nextSub))
  }

  const renderErrorText = (msgs?: string[]) => {
    if (!msgs || msgs.length === 0) return null
    return (
      <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight whitespace-normal">
        {msgs[0]}
      </p>
    )
  }

  const renderWarningText = (errMsgs?: string[], warnMsgs?: string[]) => {
    if ((errMsgs && errMsgs.length > 0) || !warnMsgs || warnMsgs.length === 0) return null
    return (
      <p className="mt-1 text-[10.5px] font-medium text-amber-700 leading-tight whitespace-normal">
        ⚠ {warnMsgs[0]}
      </p>
    )
  }

  const getInputClass = (
    field: Bnba3BFieldKey,
    rowErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
    rowWarnings: Partial<Record<Bnba3BFieldKey, string[]>>,
    options?: { disabled?: boolean; isConditionalRequired?: boolean; extra?: string }
  ) => {
    const base =
      'w-full h-8 px-2.5 rounded-md border text-[11.5px] transition focus:outline-none focus:ring-2'
    const extra = options?.extra || ''
    if (options?.disabled) {
      return `${base} bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed ${extra}`
    }
    if (rowErrors[field] && rowErrors[field]!.length > 0) {
      return `${base} bg-white border-rose-500 text-slate-900 focus:border-rose-600 focus:ring-rose-500/20 ${extra}`
    }
    if (rowWarnings[field] && rowWarnings[field]!.length > 0) {
      return `${base} bg-white border-amber-400 text-slate-900 focus:border-amber-500 focus:ring-amber-500/20 ${extra}`
    }
    if (options?.isConditionalRequired) {
      return `${base} bg-white border-amber-300 text-slate-900 focus:border-slate-500 focus:ring-slate-400/20 ${extra}`
    }
    return `${base} bg-white border-slate-300 text-slate-900 focus:border-slate-500 focus:ring-slate-400/20 ${extra}`
  }

  const bumilCount = audit.rows.filter((r) => r.normalized.sub_kategori === 'POS - Ibu Hamil').length
  const busuiCount = audit.rows.filter((r) => r.normalized.sub_kategori === 'POS - Ibu Menyusui').length
  const balitaCount = audit.rows.filter((r) => r.normalized.sub_kategori === 'POS - Balita').length
  const warningRowsCount = audit.rows.filter((r) => r.validation.warnings.length > 0).length

  return (
    <div className="fixed inset-0 z-60 bg-slate-50 overflow-y-auto">
      <div className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-4">
        {/* 1. CLEAN LIGHT HEADER CARD */}
        <header className="bg-white rounded-xl border border-slate-200 shadow-2xs px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Tambah Penerima Manfaat Posyandu
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih metode input (Impor Excel), lalu lengkapi data untuk{' '}
              <span className="font-semibold text-slate-700">{groupName}</span> melalui langkah berikut.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke daftar</span>
          </button>
        </header>

        {/* MAIN CONTENT WHITE CARD WITH CENTER STEPPER */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 sm:p-6 space-y-5">
          {/* 3-STEP HORIZONTAL STEPPER */}
          <nav
            aria-label="Langkah Impor Excel BNBA"
            className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-1 pb-2"
          >
            {/* Step 1: Metode */}
            <button
              type="button"
              onClick={() => !isImporting && setStep(1)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                step === 1
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {step > 1 ? (
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
                  <Check size={12} strokeWidth={3} />
                </span>
              ) : (
                <span className="w-5 h-5 rounded-full bg-white text-slate-900 text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
              )}
              <span>Metode</span>
            </button>

            <span className="text-slate-300 text-xs select-none">/</span>

            {/* Step 2: Isi Data */}
            <button
              type="button"
              onClick={() => {
                if (!isImporting && audit.totalRows > 0) setStep(2)
              }}
              disabled={audit.totalRows === 0}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                step === 2
                  ? 'bg-slate-900 text-white shadow-xs'
                  : step > 2
                    ? 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
              }`}
            >
              {step > 2 ? (
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
                  <Check size={12} strokeWidth={3} />
                </span>
              ) : (
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 ${
                    step === 2 ? 'bg-white text-slate-900' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  2
                </span>
              )}
              <span>Isi Data</span>
            </button>

            <span className="text-slate-300 text-xs select-none">/</span>

            {/* Step 3: Konfirmasi */}
            <button
              type="button"
              onClick={() => {
                if (!isImporting && canProceedToConfirm) setStep(3)
              }}
              disabled={!canProceedToConfirm}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                step === 3
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-500 border border-slate-200 disabled:opacity-80'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 ${
                  step === 3 ? 'bg-white text-slate-900' : 'bg-slate-200 text-slate-600'
                }`}
              >
                3
              </span>
              <span>Konfirmasi</span>
            </button>
          </nav>

          {/* ─── STEP 1: METODE (UPLOAD / GANTI FILE EXCEL) ─────── */}
          {step === 1 && (
            <div className="max-w-2xl mx-auto py-4 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={20} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Metode Input: Impor File Excel 15 Kolom (Posyandu 3B)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Unduh template resmi terlebih dahulu atau unggah file Excel (`.xlsx`, `.xls`, `.csv`) untuk diaudit dan diedit langsung pada Langkah 2.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onDownloadTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    <Download size={14} />
                    <span>Download Template Excel Resmi (15 Kolom)</span>
                  </button>
                </div>

                <input
                  ref={replaceInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => replaceInputRef.current?.click()}
                  disabled={isParsingNewFile}
                  className="w-full py-8 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-500 bg-white hover:bg-slate-50 transition flex flex-col items-center justify-center gap-2 cursor-pointer"
                >
                  {isParsingNewFile ? (
                    <RotateCw size={24} className="animate-spin text-slate-700" />
                  ) : (
                    <Upload size={24} className="text-slate-700" />
                  )}
                  <span className="text-xs font-bold text-slate-800">
                    {isParsingNewFile
                      ? 'Membaca file Excel...'
                      : 'Klik untuk Pilih / Ganti File Excel BNBA 3B'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Format didukung: `.xlsx`, `.xls`, `.csv`
                  </span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={audit.totalRows === 0}
                  className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                >
                  Lanjut ke Isi Data ({audit.totalRows})
                </button>
              </div>
            </div>
          )}

          {/* ─── STEP 2: ISI DATA (INLINE-EDITABLE AUDIT TABLE) ───── */}
          {step === 2 && (
            <div className="space-y-3.5">
              {/* 2. BAR INFO & LEGENDA ATAS TABEL */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold">
                    Total data: <span className="ml-1 font-mono font-bold">{audit.totalRows}</span>
                  </span>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    <span className="text-rose-600 font-bold">*</span> wajib semua baris. Pilih Sub-Kategori untuk mengaktifkan kolom tambahan.{' '}
                    <span className="text-amber-700 font-medium">Border kuning = wajib untuk baris tersebut.</span>{' '}
                    Mengubah Sub-Kategori otomatis mengosongkan data yang tidak dipakai.
                  </p>
                </div>

                {audit.invalidCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold shrink-0">
                    <AlertTriangle size={12} />
                    <span>{audit.invalidCount} baris bermasalah</span>
                  </span>
                ) : audit.totalRows > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
                    <CheckCircle2 size={12} />
                    <span>Semua baris valid</span>
                  </span>
                ) : null}
              </div>

              {/* 3. TABEL INLINE-EDITABLE HORIZONTAL SCROLL (TANPA KOLOM STATUS VALIDASI) */}
              <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[54vh] bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-white border-b border-slate-200 text-slate-700 font-bold text-[11px] whitespace-nowrap">
                    <tr>
                      <th className="py-3 px-3 text-center w-12">No.</th>
                      <th className="py-3 px-2.5 min-w-[190px]">
                        Nama <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-2.5 min-w-[148px]">
                        Tgl Lahir <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-2.5 min-w-[138px]">
                        Gender <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-2.5 min-w-[115px]">
                        Jenis Identitas <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-2.5 min-w-[172px]">
                        Kode Identitas <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-2.5 min-w-[148px]">HPHT</th>
                      <th className="py-3 px-2.5 min-w-[165px]">Nama Anak</th>
                      <th className="py-3 px-2.5 min-w-[130px]">Jenis Identitas Anak</th>
                      <th className="py-3 px-2.5 min-w-[172px]">NIK Anak</th>
                      <th className="py-3 px-2.5 min-w-[148px]">Tgl Lahir Anak</th>
                      <th className="py-3 px-2.5 min-w-[165px]">Nama Ibu</th>
                      <th className="py-3 px-2.5 min-w-[130px]">Jenis Identitas Ibu</th>
                      <th className="py-3 px-2.5 min-w-[172px]">NIK Ibu</th>
                      <th className="py-3 px-2.5 min-w-[148px]">
                        Subkategori <span className="text-rose-600">*</span>
                      </th>
                      <th className="py-3 px-3 text-center sticky right-0 bg-white border-l border-slate-100">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {audit.rows.length === 0 ? (
                      <tr>
                        <td colSpan={16} className="py-10 text-center text-slate-400 font-medium">
                          Semua baris telah dihapus. Klik &ldquo;Sebelumnya&rdquo; untuk mengunggah file Excel baru.
                        </td>
                      </tr>
                    ) : (
                      audit.rows.map((r, idx) => {
                        const n = r.normalized
                        const fErr = r.validation.fieldErrors || {}
                        const fWarn = r.validation.fieldWarnings || {}
                        const isBumil = n.sub_kategori === 'POS - Ibu Hamil'
                        const isBusui = n.sub_kategori === 'POS - Ibu Menyusui'
                        const isBalita = n.sub_kategori === 'POS - Balita'

                        return (
                          <tr
                            key={`${r.item.id}-${idx}`}
                            className={
                              r.validation.isValid
                                ? 'bg-white hover:bg-slate-50/60 transition-colors'
                                : 'bg-rose-50/70 transition-colors'
                            }
                          >
                            {/* No. */}
                            <td className="py-2.5 px-3 text-center align-top font-mono text-[11px] font-semibold text-slate-500 pt-4">
                              {r.rowNumber || idx + 1}
                            </td>

                            {/* Nama * */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                value={n.nama_lengkap}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    nama_lengkap: e.target.value.toUpperCase()
                                  }))
                                }
                                placeholder="NAMA LENGKAP"
                                className={getInputClass('nama_lengkap', fErr, fWarn, {
                                  extra: 'uppercase font-medium'
                                })}
                              />
                              {renderErrorText(fErr.nama_lengkap)}
                            </td>

                            {/* Tgl Lahir * */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="date"
                                value={n.tanggal_lahir}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    tanggal_lahir: e.target.value
                                  }))
                                }
                                className={getInputClass('tanggal_lahir', fErr, fWarn, {
                                  extra: 'font-mono'
                                })}
                              />
                              {renderErrorText(fErr.tanggal_lahir)}
                            </td>

                            {/* Gender * */}
                            <td className="py-2 px-2 align-top">
                              <select
                                value={n.gender}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    gender: (e.target.value === 'L' || e.target.value === 'P'
                                      ? e.target.value
                                      : '')
                                  }))
                                }
                                className={getInputClass('gender', fErr, fWarn)}
                              >
                                <option value="">-- Pilih --</option>
                                <option value="L">Laki-laki (L)</option>
                                <option value="P">Perempuan (P)</option>
                              </select>
                              {renderErrorText(fErr.gender)}
                            </td>

                            {/* Jenis Identitas * */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                value={n.type}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    type: e.target.value.toLowerCase()
                                  }))
                                }
                                placeholder="nik"
                                className={getInputClass('type', fErr, fWarn, {
                                  extra: 'lowercase font-mono'
                                })}
                              />
                              {renderErrorText(fErr.type)}
                            </td>

                            {/* Kode Identitas * */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={16}
                                value={n.identity_code}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    identity_code: e.target.value.trim()
                                  }))
                                }
                                placeholder="16 digit NIK"
                                className={getInputClass('identity_code', fErr, fWarn, {
                                  extra: 'font-mono'
                                })}
                              />
                              {renderErrorText(fErr.identity_code)}
                              {renderWarningText(fErr.identity_code, fWarn.identity_code)}
                            </td>

                            {/* HPHT (Hanya aktif jika Ibu Hamil) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="date"
                                disabled={!isBumil}
                                value={isBumil ? n.hpht : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    hpht: e.target.value
                                  }))
                                }
                                className={getInputClass('hpht', fErr, fWarn, {
                                  disabled: !isBumil,
                                  isConditionalRequired: isBumil && !n.hpht,
                                  extra: 'font-mono'
                                })}
                              />
                              {isBumil && renderErrorText(fErr.hpht)}
                            </td>

                            {/* Nama Anak (Hanya aktif jika Ibu Menyusui) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                disabled={!isBusui}
                                value={isBusui ? n.nama_anak : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    nama_anak: e.target.value.toUpperCase()
                                  }))
                                }
                                placeholder={isBusui ? 'NAMA ANAK' : ''}
                                className={getInputClass('nama_anak', fErr, fWarn, {
                                  disabled: !isBusui,
                                  isConditionalRequired: isBusui && !n.nama_anak,
                                  extra: 'uppercase'
                                })}
                              />
                              {isBusui && renderErrorText(fErr.nama_anak)}
                            </td>

                            {/* Jenis Identitas Anak (Hanya aktif jika Ibu Menyusui) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                disabled={!isBusui}
                                value={isBusui ? n.type_identity_anak : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    type_identity_anak: e.target.value.toLowerCase()
                                  }))
                                }
                                placeholder={isBusui ? 'nik' : ''}
                                className={getInputClass('type_identity_anak', fErr, fWarn, {
                                  disabled: !isBusui,
                                  isConditionalRequired: isBusui && !n.type_identity_anak,
                                  extra: 'lowercase font-mono'
                                })}
                              />
                              {isBusui && renderErrorText(fErr.type_identity_anak)}
                            </td>

                            {/* NIK Anak (Hanya aktif jika Ibu Menyusui) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={16}
                                disabled={!isBusui}
                                value={isBusui ? n.identity_code_anak : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    identity_code_anak: e.target.value.trim()
                                  }))
                                }
                                placeholder={isBusui ? '16 digit NIK anak' : ''}
                                className={getInputClass('identity_code_anak', fErr, fWarn, {
                                  disabled: !isBusui,
                                  isConditionalRequired: isBusui && !n.identity_code_anak,
                                  extra: 'font-mono'
                                })}
                              />
                              {isBusui && renderErrorText(fErr.identity_code_anak)}
                              {isBusui &&
                                renderWarningText(
                                  fErr.identity_code_anak,
                                  fWarn.identity_code_anak
                                )}
                            </td>

                            {/* Tgl Lahir Anak (Hanya aktif jika Ibu Menyusui) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="date"
                                disabled={!isBusui}
                                value={isBusui ? n.tanggal_lahir_anak : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    tanggal_lahir_anak: e.target.value
                                  }))
                                }
                                className={getInputClass('tanggal_lahir_anak', fErr, fWarn, {
                                  disabled: !isBusui,
                                  isConditionalRequired: isBusui && !n.tanggal_lahir_anak,
                                  extra: 'font-mono'
                                })}
                              />
                              {isBusui && renderErrorText(fErr.tanggal_lahir_anak)}
                            </td>

                            {/* Nama Ibu (Hanya aktif jika Balita) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                disabled={!isBalita}
                                value={isBalita ? n.nama_ibu : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    nama_ibu: e.target.value.toUpperCase()
                                  }))
                                }
                                placeholder={isBalita ? 'NAMA IBU' : ''}
                                className={getInputClass('nama_ibu', fErr, fWarn, {
                                  disabled: !isBalita,
                                  isConditionalRequired: isBalita && !n.nama_ibu,
                                  extra: 'uppercase'
                                })}
                              />
                              {isBalita && renderErrorText(fErr.nama_ibu)}
                            </td>

                            {/* Jenis Identitas Ibu (Hanya aktif jika Balita) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                disabled={!isBalita}
                                value={isBalita ? n.type_identity_ibu : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    type_identity_ibu: e.target.value.toLowerCase()
                                  }))
                                }
                                placeholder={isBalita ? 'nik' : ''}
                                className={getInputClass('type_identity_ibu', fErr, fWarn, {
                                  disabled: !isBalita,
                                  isConditionalRequired: isBalita && !n.type_identity_ibu,
                                  extra: 'lowercase font-mono'
                                })}
                              />
                              {isBalita && renderErrorText(fErr.type_identity_ibu)}
                            </td>

                            {/* NIK Ibu (Hanya aktif jika Balita) */}
                            <td className="py-2 px-2 align-top">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={16}
                                disabled={!isBalita}
                                value={isBalita ? n.identity_code_ibu : ''}
                                onChange={(e) =>
                                  onUpdateRowField(idx, (prev) => ({
                                    ...prev,
                                    identity_code_ibu: e.target.value.trim()
                                  }))
                                }
                                placeholder={isBalita ? '16 digit NIK ibu' : ''}
                                className={getInputClass('identity_code_ibu', fErr, fWarn, {
                                  disabled: !isBalita,
                                  isConditionalRequired: isBalita && !n.identity_code_ibu,
                                  extra: 'font-mono'
                                })}
                              />
                              {isBalita && renderErrorText(fErr.identity_code_ibu)}
                              {isBalita &&
                                renderWarningText(
                                  fErr.identity_code_ibu,
                                  fWarn.identity_code_ibu
                                )}
                            </td>

                            {/* Subkategori * */}
                            <td className="py-2 px-2 align-top">
                              <select
                                value={n.sub_kategori}
                                onChange={(e) => handleSubKategoriSelect(idx, e.target.value)}
                                className={getInputClass('sub_kategori', fErr, fWarn)}
                              >
                                <option value="">-- Pilih --</option>
                                <option value="POS - Balita">Balita</option>
                                <option value="POS - Ibu Hamil">Ibu Hamil</option>
                                <option value="POS - Ibu Menyusui">Ibu Menyusui</option>
                              </select>
                              {renderErrorText(fErr.sub_kategori)}
                            </td>

                            {/* Aksi (Tombol Hapus merah) */}
                            <td
                              className={`py-2 px-3 align-top text-center sticky right-0 border-l border-slate-100 ${
                                r.validation.isValid ? 'bg-white' : 'bg-rose-50/90'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onDeleteRow(idx)}
                                className="h-8 px-2.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
                              >
                                <Trash2 size={11} />
                                <span>Hapus</span>
                              </button>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* 5. FOOTER & TOMBOL NAVIGASI STEP 2 */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer self-start sm:self-auto"
                >
                  Sebelumnya
                </button>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:ml-auto">
                  {!canProceedToConfirm && (
                    <span className="text-[11px] font-medium text-amber-600">
                      Lengkapi semua kolom wajib pada tabel (nama, identitas, gender, tanggal lahir, subkategori) untuk mengaktifkan tombol Lanjut.
                    </span>
                  )}
                  <div className="flex items-center justify-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      disabled={!canProceedToConfirm}
                      className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      Lanjut
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── STEP 3: KONFIRMASI & SIMPAN KE SUPABASE ─────────── */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Konfirmasi Akhir Data Penerima Manfaat ({audit.validCount} Baris Valid)
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Seluruh data telah lolos audit NIK, usia, dan aturan subkategori 3B untuk kelompok{' '}
                      <strong className="text-slate-900">{groupName}</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800">
                    Balita: {balitaCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800">
                    Ibu Hamil: {bumilCount}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-800">
                    Ibu Menyusui: {busuiCount}
                  </span>
                </div>
              </div>

              {warningRowsCount > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 flex items-center gap-2">
                  <AlertTriangle size={15} className="shrink-0" />
                  <span>
                    Terdapat <strong>{warningRowsCount}</strong> baris dengan peringatan NIK sementara (4 digit akhir `0000`). Tetap dapat disimpan dan dapat diperbarui setelah KK terbit.
                  </span>
                </div>
              )}

              <div className="border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[46vh] bg-white">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-[11px] whitespace-nowrap">
                    <tr>
                      <th className="py-2.5 px-3 text-center w-12">No.</th>
                      <th className="py-2.5 px-3">Nama Lengkap</th>
                      <th className="py-2.5 px-3">Tgl Lahir</th>
                      <th className="py-2.5 px-3 text-center">Gender</th>
                      <th className="py-2.5 px-3">NIK</th>
                      <th className="py-2.5 px-3">Subkategori</th>
                      <th className="py-2.5 px-3">Info Pendamping / HPHT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {audit.rows.map((r, idx) => {
                      const n = r.normalized
                      const infoLabel =
                        n.sub_kategori === 'POS - Ibu Hamil'
                          ? `HPHT: ${formatIsoDateToDDMMYYYY(n.hpht)}`
                          : n.sub_kategori === 'POS - Ibu Menyusui'
                            ? `Anak: ${n.nama_anak} (${n.identity_code_anak})`
                            : `Ibu: ${n.nama_ibu} (${n.identity_code_ibu})`
                      return (
                        <tr key={`${r.item.id}-confirm-${idx}`} className="hover:bg-slate-50">
                          <td className="py-2 px-3 text-center font-mono text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-900">{n.nama_lengkap}</td>
                          <td className="py-2 px-3 font-mono text-slate-700">
                            {formatIsoDateToDDMMYYYY(n.tanggal_lahir)}
                          </td>
                          <td className="py-2 px-3 text-center font-semibold">{n.gender}</td>
                          <td className="py-2 px-3 font-mono text-slate-800">{n.identity_code}</td>
                          <td className="py-2 px-3">
                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-800">
                              {n.sub_kategori.replace('POS - ', '')}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-slate-600">{infoLabel}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Sebelumnya
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={isImporting}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={onConfirmSave}
                    disabled={isImporting || !canProceedToConfirm}
                    className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {isImporting ? <RotateCw size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span>
                      {isImporting
                        ? 'Menyimpan ke Database...'
                        : `Simpan ${audit.validCount} Data ke Database`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
