'use client'

import React from 'react'
import { CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react'
import { type Bnba3BFieldKey } from '@/lib/bnba3bValidator'
import {
  IDENTITY_TYPE_OPTIONS,
  type KaderDraftRow,
  type KaderSubKategoriKey,
  type ValidatedKaderRow
} from '@/lib/kader3b'

interface KaderMobileCardProps {
  item: ValidatedKaderRow
  isAll3BMode: boolean
  onUpdateCell: (
    subKat: KaderSubKategoriKey,
    rowId: string,
    patch: Partial<KaderDraftRow>
  ) => void
  onChangeRowSubKat: (
    fromSubKat: KaderSubKategoriKey,
    rowId: string,
    toSubKat: KaderSubKategoriKey
  ) => void
  onDeleteRow: (subKat: KaderSubKategoriKey, rowId: string) => void
}

function getMobileInputClass(
  field: Bnba3BFieldKey,
  fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
  fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>,
  options?: { disabled?: boolean; extra?: string }
) {
  const base =
    'w-full h-11 px-3.5 rounded-xl text-sm border transition focus:outline-none focus:ring-2'
  const extra = options?.extra || ''
  if (options?.disabled) {
    return `${base} bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed ${extra}`
  }
  if (fieldErrors[field] && fieldErrors[field]!.length > 0) {
    return `${base} bg-white border-rose-500 text-slate-900 focus:border-rose-600 focus:ring-rose-500/20 ${extra}`
  }
  if (fieldWarnings[field] && fieldWarnings[field]!.length > 0) {
    return `${base} bg-white border-amber-400 text-slate-900 focus:border-amber-500 focus:ring-amber-500/20 ${extra}`
  }
  return `${base} bg-white border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-blue-600/15 ${extra}`
}

function renderMobileError(
  field: Bnba3BFieldKey,
  fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
  fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>
) {
  const errs = fieldErrors[field]
  if (errs && errs.length > 0) {
    return (
      <p className="mt-1 text-[11px] font-semibold text-rose-600 leading-snug whitespace-normal">
        {errs[0]}
      </p>
    )
  }
  const warns = fieldWarnings[field]
  if (warns && warns.length > 0) {
    return (
      <p className="mt-1 text-[11px] font-medium text-amber-700 leading-snug whitespace-normal">
        ⚠ {warns[0]}
      </p>
    )
  }
  return null
}

const KaderMobileCard = React.memo(function KaderMobileCard({
  item,
  isAll3BMode,
  onUpdateCell,
  onChangeRowSubKat,
  onDeleteRow
}: KaderMobileCardProps) {
  const { row, rowNumber, subKat, validation } = item
  const fErr = validation.fieldErrors || {}
  const fWarn = validation.fieldWarnings || {}
  const isRowValid = validation.isValid
  const isBumil = subKat === 'POS - Ibu Hamil'
  const isBusui = subKat === 'POS - Ibu Menyusui'
  const isBalita = subKat === 'POS - Balita'
  const subLabel = subKat.replace('POS - ', '')

  return (
    <article
      className={`rounded-2xl border p-4 space-y-3.5 shadow-2xs transition-colors ${
        isRowValid ? 'bg-white border-slate-200' : 'bg-rose-50 border-rose-300'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold text-slate-900">Kartu #{rowNumber}</span>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
            {subLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isRowValid ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-bold">
              <CheckCircle2 size={12} />
              <span>Valid</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-bold">
              <AlertTriangle size={12} />
              <span>Perlu Cek</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => onDeleteRow(subKat, row.id)}
            aria-label={`Hapus Kartu #${rowNumber}`}
            className="h-8 px-2.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 size={12} />
            <span>Hapus</span>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {isAll3BMode && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Sub-Kategori Sasaran <span className="text-rose-600">*</span>
            </label>
            <select
              value={subKat}
              onChange={(e) =>
                onChangeRowSubKat(subKat, row.id, e.target.value as KaderSubKategoriKey)
              }
              className="w-full h-11 px-3.5 rounded-xl text-sm font-bold border border-indigo-300 bg-indigo-50/50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="POS - Ibu Hamil">Ibu Hamil</option>
              <option value="POS - Ibu Menyusui">Ibu Menyusui</option>
              <option value="POS - Balita">Balita</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Nama Lengkap <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            value={row.nama_lengkap}
            onChange={(e) =>
              onUpdateCell(subKat, row.id, { nama_lengkap: e.target.value.toUpperCase() })
            }
            placeholder="Ketik nama sesuai KTP/KK"
            className={getMobileInputClass('nama_lengkap', fErr, fWarn, {
              extra: 'uppercase font-semibold'
            })}
          />
          {renderMobileError('nama_lengkap', fErr, fWarn)}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tanggal Lahir <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={row.tanggal_lahir}
              onChange={(e) => onUpdateCell(subKat, row.id, { tanggal_lahir: e.target.value })}
              className={getMobileInputClass('tanggal_lahir', fErr, fWarn, { extra: 'font-mono' })}
            />
            {renderMobileError('tanggal_lahir', fErr, fWarn)}
            {!fErr.tanggal_lahir && validation.recipientAgeIndicator && (
              <p
                className={`mt-1 text-[11px] font-semibold ${
                  validation.recipientAgeIndicator.isValid ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {validation.recipientAgeIndicator.text}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Jenis Kelamin <span className="text-rose-600">*</span>
            </label>
            <select
              value={row.gender}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, {
                  gender: e.target.value === 'L' || e.target.value === 'P' ? e.target.value : ''
                })
              }
              className={getMobileInputClass('gender', fErr, fWarn)}
            >
              <option value="">-- Pilih Jenis Kelamin --</option>
              <option value="L">L (Laki-laki)</option>
              <option value="P">P (Perempuan)</option>
            </select>
            {renderMobileError('gender', fErr, fWarn)}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            Jenis Identitas <span className="text-rose-600">*</span>
          </label>
          <select
            value={row.type || 'nik'}
            onChange={(e) => onUpdateCell(subKat, row.id, { type: e.target.value })}
            className={getMobileInputClass('type', fErr, fWarn)}
          >
            {IDENTITY_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {renderMobileError('type', fErr, fWarn)}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            NIK (16 Digit) <span className="text-rose-600">*</span>
          </label>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={16}
            value={row.identity_code}
            onChange={(e) =>
              onUpdateCell(subKat, row.id, { identity_code: e.target.value.replace(/\s+/g, '') })
            }
            placeholder="Contoh: 351401..."
            className={getMobileInputClass('identity_code', fErr, fWarn, { extra: 'font-mono' })}
          />
          {renderMobileError('identity_code', fErr, fWarn)}
          {!row.tanggal_lahir &&
            validation.nikInfo?.isFormatValid &&
            validation.nikInfo.extractedBirthIso && (
              <button
                type="button"
                onClick={() =>
                  onUpdateCell(subKat, row.id, {
                    tanggal_lahir: validation.nikInfo.extractedBirthIso || '',
                    gender:
                      isBalita && validation.nikInfo.extractedGender
                        ? validation.nikInfo.extractedGender
                        : row.gender
                  })
                }
                className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-800 cursor-pointer"
              >
                Pakai TTL dari NIK ({validation.nikInfo.extractedBirthDisplay})
              </button>
            )}
        </div>

        {(isBumil || isAll3BMode) && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tanggal HPHT {isBumil && <span className="text-rose-600">*</span>}
            </label>
            <input
              type="date"
              disabled={!isBumil}
              value={isBumil ? row.hpht : ''}
              onChange={(e) => onUpdateCell(subKat, row.id, { hpht: e.target.value })}
              className={getMobileInputClass('hpht', fErr, fWarn, {
                disabled: !isBumil,
                extra: 'font-mono'
              })}
            />
            {isBumil && renderMobileError('hpht', fErr, fWarn)}
            {isBumil && !fErr.hpht && validation.hphtIndicator && (
              <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                {validation.hphtIndicator.text}
              </p>
            )}
          </div>
        )}

        {(isBalita || isAll3BMode) && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Ibu Kandung {isBalita && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                disabled={!isBalita}
                value={isBalita ? row.nama_ibu : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, { nama_ibu: e.target.value.toUpperCase() })
                }
                placeholder={isBalita ? 'Nama lengkap ibu kandung' : 'Khusus Balita'}
                className={getMobileInputClass('nama_ibu', fErr, fWarn, {
                  disabled: !isBalita,
                  extra: 'uppercase font-medium'
                })}
              />
              {isBalita && renderMobileError('nama_ibu', fErr, fWarn)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Jenis Identitas Ibu {isBalita && <span className="text-rose-600">*</span>}
              </label>
              <select
                disabled={!isBalita}
                value={isBalita ? row.type_identity_ibu || 'nik' : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, { type_identity_ibu: e.target.value })
                }
                className={getMobileInputClass('type_identity_ibu', fErr, fWarn, {
                  disabled: !isBalita
                })}
              >
                {!isBalita && <option value="">—</option>}
                {IDENTITY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {isBalita && renderMobileError('type_identity_ibu', fErr, fWarn)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                NIK Ibu (16 Digit) {isBalita && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                disabled={!isBalita}
                value={isBalita ? row.identity_code_ibu : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, {
                    identity_code_ibu: e.target.value.replace(/\s+/g, '')
                  })
                }
                placeholder={isBalita ? '16 digit NIK ibu' : 'Khusus Balita'}
                className={getMobileInputClass('identity_code_ibu', fErr, fWarn, {
                  disabled: !isBalita,
                  extra: 'font-mono'
                })}
              />
              {isBalita && renderMobileError('identity_code_ibu', fErr, fWarn)}
            </div>
          </>
        )}

        {(isBusui || isAll3BMode) && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Anak {isBusui && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                disabled={!isBusui}
                value={isBusui ? row.nama_anak : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, { nama_anak: e.target.value.toUpperCase() })
                }
                placeholder={isBusui ? 'Nama lengkap anak' : 'Khusus Ibu Menyusui'}
                className={getMobileInputClass('nama_anak', fErr, fWarn, {
                  disabled: !isBusui,
                  extra: 'uppercase font-medium'
                })}
              />
              {isBusui && renderMobileError('nama_anak', fErr, fWarn)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Jenis Identitas Anak {isBusui && <span className="text-rose-600">*</span>}
              </label>
              <select
                disabled={!isBusui}
                value={isBusui ? row.type_identity_anak || 'nik' : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, { type_identity_anak: e.target.value })
                }
                className={getMobileInputClass('type_identity_anak', fErr, fWarn, {
                  disabled: !isBusui
                })}
              >
                {!isBusui && <option value="">—</option>}
                {IDENTITY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {isBusui && renderMobileError('type_identity_anak', fErr, fWarn)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                NIK Anak (16 Digit) {isBusui && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={16}
                disabled={!isBusui}
                value={isBusui ? row.identity_code_anak : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, {
                    identity_code_anak: e.target.value.replace(/\s+/g, '')
                  })
                }
                placeholder={isBusui ? '16 digit NIK anak' : 'Khusus Ibu Menyusui'}
                className={getMobileInputClass('identity_code_anak', fErr, fWarn, {
                  disabled: !isBusui,
                  extra: 'font-mono'
                })}
              />
              {isBusui && renderMobileError('identity_code_anak', fErr, fWarn)}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal Lahir Anak {isBusui && <span className="text-rose-600">*</span>}
              </label>
              <input
                type="date"
                disabled={!isBusui}
                value={isBusui ? row.tanggal_lahir_anak : ''}
                onChange={(e) =>
                  onUpdateCell(subKat, row.id, { tanggal_lahir_anak: e.target.value })
                }
                className={getMobileInputClass('tanggal_lahir_anak', fErr, fWarn, {
                  disabled: !isBusui,
                  extra: 'font-mono'
                })}
              />
              {isBusui && renderMobileError('tanggal_lahir_anak', fErr, fWarn)}
              {isBusui && !fErr.tanggal_lahir_anak && validation.childAgeIndicator && (
                <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                  {validation.childAgeIndicator.text}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  )
})

interface KaderMobileCardListProps {
  items: ValidatedKaderRow[]
  isAll3BMode: boolean
  onUpdateCell: (
    subKat: KaderSubKategoriKey,
    rowId: string,
    patch: Partial<KaderDraftRow>
  ) => void
  onChangeRowSubKat: (
    fromSubKat: KaderSubKategoriKey,
    rowId: string,
    toSubKat: KaderSubKategoriKey
  ) => void
  onDeleteRow: (subKat: KaderSubKategoriKey, rowId: string) => void
}

export default function KaderMobileCardList({
  items,
  isAll3BMode,
  onUpdateCell,
  onChangeRowSubKat,
  onDeleteRow
}: KaderMobileCardListProps) {
  return (
    <div className="block md:hidden space-y-3.5">
      {items.map((item) => (
        <KaderMobileCard
          key={`mobile-${item.subKat}-${item.row.id}`}
          item={item}
          isAll3BMode={isAll3BMode}
          onUpdateCell={onUpdateCell}
          onChangeRowSubKat={onChangeRowSubKat}
          onDeleteRow={onDeleteRow}
        />
      ))}
    </div>
  )
}
