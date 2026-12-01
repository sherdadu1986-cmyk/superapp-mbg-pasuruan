'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { X, Check, AlertCircle, Loader2 } from 'lucide-react'
import {
  IDENTITY_TYPE_OPTIONS,
  ALL_SUB_KATEGORI_KEYS,
  createEmptyKaderRow,
  convertRowSubKategori,
  validateSingleKaderRow,
  type KaderSubKategoriKey,
  type KaderDraftRow,
  type KaderThreeBuckets
} from '@/lib/kader3b'

interface KaderFormDrawerModalProps {
  isOpen: boolean
  mode: 'add' | 'edit'
  initialRow: KaderDraftRow | null
  initialSubKat: KaderSubKategoriKey
  allowSubKatSwitch: boolean
  buckets: KaderThreeBuckets
  onClose: () => void
  onSave: (
    savedRow: KaderDraftRow,
    targetSubKat: KaderSubKategoriKey,
    originalSubKat: KaderSubKategoriKey
  ) => Promise<void> | void
}

const SUB_KAT_LABEL: Record<KaderSubKategoriKey, string> = {
  'POS - Ibu Hamil': 'Ibu Hamil (Bumil)',
  'POS - Ibu Menyusui': 'Ibu Menyusui (Busui)',
  'POS - Balita': 'Balita'
}

const SUB_KAT_SHORT: Record<KaderSubKategoriKey, string> = {
  'POS - Ibu Hamil': 'Bumil',
  'POS - Ibu Menyusui': 'Busui',
  'POS - Balita': 'Balita'
}

export default function KaderFormDrawerModal({
  isOpen,
  mode,
  initialRow,
  initialSubKat,
  allowSubKatSwitch,
  buckets,
  onClose,
  onSave
}: KaderFormDrawerModalProps) {
  const [formSubKat, setFormSubKat] = useState<KaderSubKategoriKey>(initialSubKat)
  const [formRow, setFormRow] = useState<KaderDraftRow>(() =>
    createEmptyKaderRow(initialSubKat)
  )
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setFormSubKat(initialSubKat)
    setFormRow(initialRow ? { ...initialRow } : createEmptyKaderRow(initialSubKat))
    setIsSaving(false)
  }, [isOpen, initialRow, initialSubKat])

  // Check duplicate NIK in real time against all other rows in the Posyandu buckets
  const duplicateRowIndex = useMemo(() => {
    if (!isOpen) return null
    const rawNik = String(formRow.identity_code || '').trim()
    if (!/^\d{16}$/.test(rawNik)) return null

    let idxCounter = 0
    for (const sk of ALL_SUB_KATEGORI_KEYS) {
      for (const existing of buckets[sk] || []) {
        idxCounter += 1
        if (existing.id === formRow.id) continue
        if (String(existing.identity_code || '').trim() === rawNik) {
          return idxCounter
        }
      }
    }
    return null
  }, [isOpen, formRow.identity_code, formRow.id, buckets])

  const liveResult = useMemo(() => {
    return validateSingleKaderRow(formRow, 1, formSubKat, duplicateRowIndex)
  }, [formRow, formSubKat, duplicateRowIndex])

  if (!isOpen) return null

  const { validation } = liveResult
  const fe = validation.fieldErrors || {}

  const isBumil = formSubKat === 'POS - Ibu Hamil'
  const isBusui = formSubKat === 'POS - Ibu Menyusui'
  const isBalita = formSubKat === 'POS - Balita'

  const isIdenticalMotherChildNik = Boolean(
    (isBusui &&
      formRow.identity_code.trim() &&
      formRow.identity_code_anak.trim() &&
      formRow.identity_code.trim() === formRow.identity_code_anak.trim()) ||
      (isBalita &&
        formRow.identity_code.trim() &&
        formRow.identity_code_ibu.trim() &&
        formRow.identity_code.trim() === formRow.identity_code_ibu.trim())
  )

  const updateField = <K extends keyof KaderDraftRow>(key: K, value: KaderDraftRow[K]) => {
    setFormRow((prev) => ({ ...prev, [key]: value }))
  }

  const handleSwitchSubKat = (nextSubKat: KaderSubKategoriKey) => {
    if (nextSubKat === formSubKat) return
    setFormSubKat(nextSubKat)
    setFormRow((prev) => convertRowSubKategori(prev, nextSubKat))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving || isIdenticalMotherChildNik) return
    const normalized: KaderDraftRow = {
      ...formRow,
      nama_lengkap: String(formRow.nama_lengkap || '').toUpperCase().trim(),
      identity_code: String(formRow.identity_code || '').trim(),
      nama_anak: String(formRow.nama_anak || '').toUpperCase().trim(),
      identity_code_anak: String(formRow.identity_code_anak || '').trim(),
      nama_ibu: String(formRow.nama_ibu || '').toUpperCase().trim(),
      identity_code_ibu: String(formRow.identity_code_ibu || '').trim()
    }
    setIsSaving(true)
    try {
      await onSave(normalized, formSubKat, initialSubKat)
    } finally {
      setIsSaving(false)
    }
  }

  const renderFieldError = (msgs?: string[]) => {
    if (!msgs || msgs.length === 0) return null
    return (
      <div className="space-y-0.5 pt-0.5">
        {msgs.map((msg, idx) => (
          <p
            key={idx}
            className="text-[11px] text-rose-600 font-medium flex items-start gap-1 leading-snug"
          >
            <AlertCircle size={12} className="shrink-0 mt-0.5" />
            <span>{msg}</span>
          </p>
        ))}
      </div>
    )
  }

  const inputBaseClass = (hasError: boolean) =>
    `w-full h-11 px-3 rounded-xl border text-sm text-slate-900 bg-white transition focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/15'
    }`

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'add' ? 'Tambah Data Sasaran 3B' : 'Edit Data Sasaran 3B'}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                {mode === 'add' ? 'Tambah Data' : 'Edit Data'} · {SUB_KAT_SHORT[formSubKat]}
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
                  validation.isValid
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {validation.isValid ? <Check size={11} /> : <AlertCircle size={11} />}
                <span>{validation.isValid ? 'Valid' : 'Perlu Cek'}</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{SUB_KAT_LABEL[formSubKat]}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-4 space-y-3.5 flex-1">
            {/* Switch Sub-Kategori only shown in Admin ALL_3B mode */}
            {allowSubKatSwitch && (
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Sub-Kategori Sasaran
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {ALL_SUB_KATEGORI_KEYS.map((sk) => {
                    const active = formSubKat === sk
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => handleSwitchSubKat(sk)}
                        className={`h-9 rounded-lg text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {SUB_KAT_SHORT[sk]}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Nama Lengkap */}
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                Nama Lengkap <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formRow.nama_lengkap}
                onChange={(e) =>
                  updateField('nama_lengkap', e.target.value.toUpperCase())
                }
                placeholder="Contoh: SITI AMINAH"
                className={inputBaseClass(Boolean(fe.nama_lengkap?.length))}
              />
              {renderFieldError(fe.nama_lengkap)}
            </div>

            {/* Tanggal Lahir & Jenis Kelamin */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    Tanggal Lahir <span className="text-rose-500">*</span>
                  </label>
                  {validation.recipientAgeIndicator && (
                    <span
                      className={`text-[11px] font-medium ${
                        validation.recipientAgeIndicator.isValid
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {validation.recipientAgeIndicator.text}
                    </span>
                  )}
                </div>
                <input
                  type="date"
                  value={formRow.tanggal_lahir}
                  onChange={(e) => updateField('tanggal_lahir', e.target.value)}
                  className={inputBaseClass(Boolean(fe.tanggal_lahir?.length))}
                />
                {renderFieldError(fe.tanggal_lahir)}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Jenis Kelamin <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formRow.gender}
                  onChange={(e) =>
                    updateField('gender', e.target.value as 'L' | 'P' | '')
                  }
                  className={inputBaseClass(Boolean(fe.gender?.length))}
                >
                  <option value="">Pilih...</option>
                  <option value="P">Perempuan (P)</option>
                  {isBalita && <option value="L">Laki-laki (L)</option>}
                </select>
                {renderFieldError(fe.gender)}
              </div>
            </div>

            {/* Jenis Identitas & NIK */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-1 space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Identitas <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formRow.type || 'nik'}
                  onChange={(e) => updateField('type', e.target.value)}
                  className={inputBaseClass(Boolean(fe.type?.length))}
                >
                  {IDENTITY_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {renderFieldError(fe.type)}
              </div>

              <div className="col-span-2 space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    NIK (16 Digit) <span className="text-rose-500">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      formRow.identity_code.length === 16
                        ? 'text-emerald-600 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {formRow.identity_code.length}/16
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={16}
                  value={formRow.identity_code}
                  onChange={(e) =>
                    updateField(
                      'identity_code',
                      e.target.value.replace(/[^0-9]/g, '').slice(0, 16)
                    )
                  }
                  placeholder="16 digit NIK"
                  className={`${inputBaseClass(Boolean(fe.identity_code?.length))} font-mono`}
                />
                {renderFieldError(fe.identity_code)}
              </div>
            </div>

            {/* Kategori: Ibu Hamil -> Hanya Tanggal HPHT */}
            {isBumil && (
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <label className="block text-xs font-medium text-slate-700">
                  Tanggal HPHT <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={formRow.hpht}
                  onChange={(e) => updateField('hpht', e.target.value)}
                  className={inputBaseClass(Boolean(fe.hpht?.length))}
                />
                {renderFieldError(fe.hpht)}
              </div>
            )}

            {/* Kategori: Ibu Menyusui -> Hanya Data Anak */}
            {isBusui && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  Data Anak yang Disusui
                </p>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Nama Anak <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formRow.nama_anak}
                    onChange={(e) =>
                      updateField('nama_anak', e.target.value.toUpperCase())
                    }
                    placeholder="Contoh: AHMAD FAUZAN"
                    className={inputBaseClass(Boolean(fe.nama_anak?.length))}
                  />
                  {renderFieldError(fe.nama_anak)}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-1 space-y-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Identitas Anak <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formRow.type_identity_anak || 'nik'}
                      onChange={(e) =>
                        updateField('type_identity_anak', e.target.value)
                      }
                      className={inputBaseClass(Boolean(fe.type_identity_anak?.length))}
                    >
                      {IDENTITY_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {renderFieldError(fe.type_identity_anak)}
                  </div>

                  <div className="col-span-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700">
                        NIK Anak (16 Digit) <span className="text-rose-500">*</span>
                      </label>
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          formRow.identity_code_anak.length === 16
                            ? 'text-emerald-600 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {formRow.identity_code_anak.length}/16
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={16}
                      value={formRow.identity_code_anak}
                      onChange={(e) =>
                        updateField(
                          'identity_code_anak',
                          e.target.value.replace(/[^0-9]/g, '').slice(0, 16)
                        )
                      }
                      placeholder="16 digit NIK Anak"
                      className={`${inputBaseClass(
                        Boolean(fe.identity_code_anak?.length)
                      )} font-mono`}
                    />
                    {renderFieldError(fe.identity_code_anak)}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700">
                      Tanggal Lahir Anak <span className="text-rose-500">*</span>
                    </label>
                    {validation.childAgeIndicator && (
                      <span
                        className={`text-[11px] font-medium ${
                          validation.childAgeIndicator.isValid
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {validation.childAgeIndicator.text}
                      </span>
                    )}
                  </div>
                  <input
                    type="date"
                    value={formRow.tanggal_lahir_anak}
                    onChange={(e) =>
                      updateField('tanggal_lahir_anak', e.target.value)
                    }
                    className={inputBaseClass(Boolean(fe.tanggal_lahir_anak?.length))}
                  />
                  {renderFieldError(fe.tanggal_lahir_anak)}
                </div>
              </div>
            )}

            {/* Kategori: Balita -> Hanya Data Ibu Kandung */}
            {isBalita && (
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <p className="text-xs font-semibold text-slate-800">
                  Data Ibu Kandung
                </p>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Nama Ibu <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formRow.nama_ibu}
                    onChange={(e) =>
                      updateField('nama_ibu', e.target.value.toUpperCase())
                    }
                    placeholder="Contoh: NURJANNAH"
                    className={inputBaseClass(Boolean(fe.nama_ibu?.length))}
                  />
                  {renderFieldError(fe.nama_ibu)}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-1 space-y-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Identitas Ibu <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formRow.type_identity_ibu || 'nik'}
                      onChange={(e) =>
                        updateField('type_identity_ibu', e.target.value)
                      }
                      className={inputBaseClass(Boolean(fe.type_identity_ibu?.length))}
                    >
                      {IDENTITY_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {renderFieldError(fe.type_identity_ibu)}
                  </div>

                  <div className="col-span-2 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-medium text-slate-700">
                        NIK Ibu (16 Digit) <span className="text-rose-500">*</span>
                      </label>
                      <span
                        className={`text-[11px] font-mono tabular-nums ${
                          formRow.identity_code_ibu.length === 16
                            ? 'text-emerald-600 font-semibold'
                            : 'text-slate-400'
                        }`}
                      >
                        {formRow.identity_code_ibu.length}/16
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={16}
                      value={formRow.identity_code_ibu}
                      onChange={(e) =>
                        updateField(
                          'identity_code_ibu',
                          e.target.value.replace(/[^0-9]/g, '').slice(0, 16)
                        )
                      }
                      placeholder="16 digit NIK Ibu"
                      className={`${inputBaseClass(
                        Boolean(fe.identity_code_ibu?.length)
                      )} font-mono`}
                    />
                    {renderFieldError(fe.identity_code_ibu)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Bottom Button Bar inside Modal */}
          <div className="px-4 py-3 border-t border-slate-200 bg-white space-y-2 shrink-0">
            {isIdenticalMotherChildNik && (
              <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1.5">
                <AlertCircle size={13} className="shrink-0" />
                <span>
                  {isBusui
                    ? 'Tombol Simpan dikunci: NIK Ibu tidak boleh sama dengan NIK Anak.'
                    : 'Tombol Simpan dikunci: NIK Balita tidak boleh sama dengan NIK Ibu.'}
                </span>
              </p>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving || isIdenticalMotherChildNik}
                className="flex-1 h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm font-semibold shadow-xs transition cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5"
              >
                {isSaving && <Loader2 size={15} className="animate-spin" />}
                <span>{isSaving ? 'Menyimpan ke Cloud...' : 'Simpan Data'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
