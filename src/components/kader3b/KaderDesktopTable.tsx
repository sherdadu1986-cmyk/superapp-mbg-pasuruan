'use client'

import React from 'react'
import { CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react'
import { type Bnba3BFieldKey } from '@/lib/bnba3bValidator'
import {
  IDENTITY_TYPE_OPTIONS,
  type KaderDraftRow,
  type KaderSubKategoriKey,
  type KaderTabKey,
  type ValidatedKaderRow
} from '@/lib/kader3b'

interface KaderDesktopRowProps {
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

function getDesktopInputClass(
  field: Bnba3BFieldKey,
  fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
  fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>,
  options?: { disabled?: boolean; extra?: string }
) {
  const base =
    'w-full h-9 px-2.5 rounded-lg text-xs border transition focus:outline-none focus:ring-2'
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

function renderDesktopError(
  field: Bnba3BFieldKey,
  fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>,
  fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>
) {
  const errs = fieldErrors[field]
  if (errs && errs.length > 0) {
    return (
      <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight whitespace-normal">
        {errs[0]}
      </p>
    )
  }
  const warns = fieldWarnings[field]
  if (warns && warns.length > 0) {
    return (
      <p className="mt-1 text-[10.5px] font-medium text-amber-700 leading-tight whitespace-normal">
        ⚠ {warns[0]}
      </p>
    )
  }
  return null
}

const KaderDesktopRow = React.memo(function KaderDesktopRow({
  item,
  isAll3BMode,
  onUpdateCell,
  onChangeRowSubKat,
  onDeleteRow
}: KaderDesktopRowProps) {
  const { row, rowNumber, subKat, validation } = item
  const fErr = validation.fieldErrors || {}
  const fWarn = validation.fieldWarnings || {}
  const isRowValid = validation.isValid
  const isBumil = subKat === 'POS - Ibu Hamil'
  const isBusui = subKat === 'POS - Ibu Menyusui'
  const isBalita = subKat === 'POS - Balita'
  const subLabel = subKat.replace('POS - ', '')

  return (
    <tr
      className={
        isRowValid ? 'bg-white hover:bg-slate-50/70 transition-colors' : 'bg-rose-50 transition-colors'
      }
    >
      <td className="py-2.5 px-3 text-center align-top pt-3.5">
        <div className="inline-flex flex-col items-center gap-1">
          <span className="font-mono text-[11px] font-bold text-slate-500">#{rowNumber}</span>
          {isRowValid ? (
            <span
              title="Baris valid 100%"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-bold"
            >
              <CheckCircle2 size={11} />
              <span>Valid</span>
            </span>
          ) : (
            <span
              title={validation.errors.join(' | ')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold"
            >
              <AlertTriangle size={11} />
              <span>Perlu Cek</span>
            </span>
          )}
        </div>
      </td>

      <td className="py-2.5 px-2 align-top">
        <input
          type="text"
          value={row.nama_lengkap}
          onChange={(e) =>
            onUpdateCell(subKat, row.id, { nama_lengkap: e.target.value.toUpperCase() })
          }
          placeholder="NAMA LENGKAP"
          className={getDesktopInputClass('nama_lengkap', fErr, fWarn, {
            extra: 'uppercase font-semibold'
          })}
        />
        {renderDesktopError('nama_lengkap', fErr, fWarn)}
      </td>

      <td className="py-2.5 px-2 align-top">
        <input
          type="date"
          value={row.tanggal_lahir}
          onChange={(e) => onUpdateCell(subKat, row.id, { tanggal_lahir: e.target.value })}
          className={getDesktopInputClass('tanggal_lahir', fErr, fWarn, { extra: 'font-mono' })}
        />
        {renderDesktopError('tanggal_lahir', fErr, fWarn)}
        {!fErr.tanggal_lahir && validation.recipientAgeIndicator && (
          <p
            className={`mt-1 text-[10px] font-semibold ${
              validation.recipientAgeIndicator.isValid ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {validation.recipientAgeIndicator.text}
          </p>
        )}
      </td>

      <td className="py-2.5 px-2 align-top">
        <select
          value={row.gender}
          onChange={(e) =>
            onUpdateCell(subKat, row.id, {
              gender: e.target.value === 'L' || e.target.value === 'P' ? e.target.value : ''
            })
          }
          className={getDesktopInputClass('gender', fErr, fWarn)}
        >
          <option value="">-- Pilih --</option>
          <option value="L">L (Laki-laki)</option>
          <option value="P">P (Perempuan)</option>
        </select>
        {renderDesktopError('gender', fErr, fWarn)}
      </td>

      <td className="py-2.5 px-2 align-top">
        <select
          value={row.type || 'nik'}
          onChange={(e) => onUpdateCell(subKat, row.id, { type: e.target.value })}
          className={getDesktopInputClass('type', fErr, fWarn, { extra: 'font-mono' })}
        >
          {IDENTITY_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {renderDesktopError('type', fErr, fWarn)}
      </td>

      <td className="py-2.5 px-2 align-top">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={16}
          value={row.identity_code}
          onChange={(e) =>
            onUpdateCell(subKat, row.id, { identity_code: e.target.value.replace(/\s+/g, '') })
          }
          placeholder="16 digit angka NIK"
          className={getDesktopInputClass('identity_code', fErr, fWarn, { extra: 'font-mono' })}
        />
        {renderDesktopError('identity_code', fErr, fWarn)}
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
              className="mt-1 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
            >
              Pakai TTL NIK ({validation.nikInfo.extractedBirthDisplay})
            </button>
          )}
      </td>

      {isAll3BMode && (
        <td className="py-2.5 px-2 align-top">
          <select
            value={subKat}
            onChange={(e) =>
              onChangeRowSubKat(subKat, row.id, e.target.value as KaderSubKategoriKey)
            }
            className="w-full h-9 px-2.5 rounded-lg text-xs font-bold border border-indigo-300 bg-indigo-50/50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            <option value="POS - Ibu Hamil">Ibu Hamil</option>
            <option value="POS - Ibu Menyusui">Ibu Menyusui</option>
            <option value="POS - Balita">Balita</option>
          </select>
        </td>
      )}

      {(isBumil || isAll3BMode) && (
        <td className="py-2.5 px-2 align-top">
          <input
            type="date"
            disabled={!isBumil}
            value={isBumil ? row.hpht : ''}
            onChange={(e) => onUpdateCell(subKat, row.id, { hpht: e.target.value })}
            className={getDesktopInputClass('hpht', fErr, fWarn, {
              disabled: !isBumil,
              extra: 'font-mono'
            })}
          />
          {isBumil && renderDesktopError('hpht', fErr, fWarn)}
          {isBumil && !fErr.hpht && validation.hphtIndicator && (
            <p className="mt-1 text-[10px] font-semibold text-emerald-700">
              {validation.hphtIndicator.text}
            </p>
          )}
        </td>
      )}

      {(isBalita || isAll3BMode) && (
        <>
          <td className="py-2.5 px-2 align-top">
            <input
              type="text"
              disabled={!isBalita}
              value={isBalita ? row.nama_ibu : ''}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, { nama_ibu: e.target.value.toUpperCase() })
              }
              placeholder={isBalita ? 'NAMA IBU KANDUNG' : '—'}
              className={getDesktopInputClass('nama_ibu', fErr, fWarn, {
                disabled: !isBalita,
                extra: 'uppercase font-medium'
              })}
            />
            {isBalita && renderDesktopError('nama_ibu', fErr, fWarn)}
          </td>
          <td className="py-2.5 px-2 align-top">
            <select
              disabled={!isBalita}
              value={isBalita ? row.type_identity_ibu || 'nik' : ''}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, { type_identity_ibu: e.target.value })
              }
              className={getDesktopInputClass('type_identity_ibu', fErr, fWarn, {
                disabled: !isBalita,
                extra: 'font-mono'
              })}
            >
              {!isBalita && <option value="">—</option>}
              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {isBalita && renderDesktopError('type_identity_ibu', fErr, fWarn)}
          </td>
          <td className="py-2.5 px-2 align-top">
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
              placeholder={isBalita ? '16 digit NIK ibu' : '—'}
              className={getDesktopInputClass('identity_code_ibu', fErr, fWarn, {
                disabled: !isBalita,
                extra: 'font-mono'
              })}
            />
            {isBalita && renderDesktopError('identity_code_ibu', fErr, fWarn)}
          </td>
        </>
      )}

      {(isBusui || isAll3BMode) && (
        <>
          <td className="py-2.5 px-2 align-top">
            <input
              type="text"
              disabled={!isBusui}
              value={isBusui ? row.nama_anak : ''}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, { nama_anak: e.target.value.toUpperCase() })
              }
              placeholder={isBusui ? 'NAMA ANAK' : '—'}
              className={getDesktopInputClass('nama_anak', fErr, fWarn, {
                disabled: !isBusui,
                extra: 'uppercase font-medium'
              })}
            />
            {isBusui && renderDesktopError('nama_anak', fErr, fWarn)}
          </td>
          <td className="py-2.5 px-2 align-top">
            <select
              disabled={!isBusui}
              value={isBusui ? row.type_identity_anak || 'nik' : ''}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, { type_identity_anak: e.target.value })
              }
              className={getDesktopInputClass('type_identity_anak', fErr, fWarn, {
                disabled: !isBusui,
                extra: 'font-mono'
              })}
            >
              {!isBusui && <option value="">—</option>}
              {IDENTITY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {isBusui && renderDesktopError('type_identity_anak', fErr, fWarn)}
          </td>
          <td className="py-2.5 px-2 align-top">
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
              placeholder={isBusui ? '16 digit NIK anak' : '—'}
              className={getDesktopInputClass('identity_code_anak', fErr, fWarn, {
                disabled: !isBusui,
                extra: 'font-mono'
              })}
            />
            {isBusui && renderDesktopError('identity_code_anak', fErr, fWarn)}
          </td>
          <td className="py-2.5 px-2 align-top">
            <input
              type="date"
              disabled={!isBusui}
              value={isBusui ? row.tanggal_lahir_anak : ''}
              onChange={(e) =>
                onUpdateCell(subKat, row.id, { tanggal_lahir_anak: e.target.value })
              }
              className={getDesktopInputClass('tanggal_lahir_anak', fErr, fWarn, {
                disabled: !isBusui,
                extra: 'font-mono'
              })}
            />
            {isBusui && renderDesktopError('tanggal_lahir_anak', fErr, fWarn)}
            {isBusui && !fErr.tanggal_lahir_anak && validation.childAgeIndicator && (
              <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                {validation.childAgeIndicator.text}
              </p>
            )}
          </td>
        </>
      )}

      <td className="py-2.5 px-2 text-center align-top pt-3.5">
        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-bold text-[11px] text-slate-700">
          3B
        </span>
      </td>

      {!isAll3BMode && (
        <td className="py-2.5 px-2 text-center align-top pt-3.5">
          <span className="inline-block px-2.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 font-bold text-[11px] text-indigo-800 whitespace-nowrap">
            {subLabel}
          </span>
        </td>
      )}

      <td
        className={`py-2.5 px-3 text-center align-top sticky right-0 border-l border-slate-200 ${
          isRowValid ? 'bg-white' : 'bg-rose-50'
        }`}
      >
        <button
          type="button"
          onClick={() => onDeleteRow(subKat, row.id)}
          className="h-9 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer"
        >
          <Trash2 size={12} />
          <span>Hapus</span>
        </button>
      </td>
    </tr>
  )
})

interface KaderDesktopTableProps {
  items: ValidatedKaderRow[]
  activeTab: KaderTabKey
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

export default function KaderDesktopTable({
  items,
  activeTab,
  onUpdateCell,
  onChangeRowSubKat,
  onDeleteRow
}: KaderDesktopTableProps) {
  const isAll3BMode = activeTab === 'ALL_3B'
  const isBumil = activeTab === 'POS - Ibu Hamil'
  const isBusui = activeTab === 'POS - Ibu Menyusui'
  const isBalita = activeTab === 'POS - Balita'

  return (
    <div className="hidden md:block border border-slate-200 rounded-xl overflow-x-auto overflow-y-auto max-h-[60vh] bg-white">
      <table className="w-full text-left border-collapse text-xs">
        <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] whitespace-nowrap">
          <tr>
            <th className="py-3 px-3 text-center w-24">No / Status</th>
            <th className="py-3 px-2.5 min-w-[195px]">
              Nama Lengkap <span className="text-rose-600">*</span>
            </th>
            <th className="py-3 px-2.5 min-w-[150px]">
              Tanggal Lahir <span className="text-rose-600">*</span>
            </th>
            <th className="py-3 px-2.5 min-w-[130px]">
              Jenis Kelamin <span className="text-rose-600">*</span>
            </th>
            <th className="py-3 px-2.5 min-w-[115px]">
              Jenis Identitas <span className="text-rose-600">*</span>
            </th>
            <th className="py-3 px-2.5 min-w-[175px]">
              NIK (16 Digit) <span className="text-rose-600">*</span>
            </th>

            {isAll3BMode && (
              <th className="py-3 px-2.5 min-w-[145px]">
                Sub-Kategori <span className="text-rose-600">*</span>
              </th>
            )}

            {(isBumil || isAll3BMode) && (
              <th className="py-3 px-2.5 min-w-[150px]">
                Tanggal HPHT {isBumil && <span className="text-rose-600">*</span>}
              </th>
            )}

            {(isBalita || isAll3BMode) && (
              <>
                <th className="py-3 px-2.5 min-w-[175px]">
                  Nama Ibu Kandung {isBalita && <span className="text-rose-600">*</span>}
                </th>
                <th className="py-3 px-2.5 min-w-[135px]">
                  Jenis Identitas Ibu {isBalita && <span className="text-rose-600">*</span>}
                </th>
                <th className="py-3 px-2.5 min-w-[175px]">
                  NIK Ibu (16 Digit) {isBalita && <span className="text-rose-600">*</span>}
                </th>
              </>
            )}

            {(isBusui || isAll3BMode) && (
              <>
                <th className="py-3 px-2.5 min-w-[170px]">
                  Nama Anak {isBusui && <span className="text-rose-600">*</span>}
                </th>
                <th className="py-3 px-2.5 min-w-[135px]">
                  Jenis Identitas Anak {isBusui && <span className="text-rose-600">*</span>}
                </th>
                <th className="py-3 px-2.5 min-w-[175px]">
                  NIK Anak (16 Digit) {isBusui && <span className="text-rose-600">*</span>}
                </th>
                <th className="py-3 px-2.5 min-w-[150px]">
                  Tanggal Lahir Anak {isBusui && <span className="text-rose-600">*</span>}
                </th>
              </>
            )}

            <th className="py-3 px-2.5 text-center w-20">Kategori</th>
            {!isAll3BMode && (
              <th className="py-3 px-2.5 text-center min-w-[120px]">Sub-Kategori</th>
            )}
            <th className="py-3 px-3 text-center sticky right-0 bg-slate-100 border-l border-slate-200 w-24">
              Aksi
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {items.map((item) => (
            <KaderDesktopRow
              key={`desktop-${item.subKat}-${item.row.id}`}
              item={item}
              isAll3BMode={isAll3BMode}
              onUpdateCell={onUpdateCell}
              onChangeRowSubKat={onChangeRowSubKat}
              onDeleteRow={onDeleteRow}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}
