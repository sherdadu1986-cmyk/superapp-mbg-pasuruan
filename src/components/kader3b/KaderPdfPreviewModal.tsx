'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { X, Printer, Download, FileText } from 'lucide-react'
import { showToast } from '@/components/toast'
import type {
  KaderSubKategoriKey,
  KaderTabKey,
  ValidatedKaderRow
} from '@/lib/kader3b'
import {
  buildLampiranPdfSections,
  formatPrintDateIndonesia,
  generateKaderLampiranPdf,
  type PdfPrintScope
} from '@/lib/kader3bPdf'

interface KaderPdfPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  posyanduName: string
  activeTab: KaderTabKey
  bySubKat: Record<KaderSubKategoriKey, ValidatedKaderRow[]>
}

const SHORT_TAB_LABEL: Record<KaderSubKategoriKey, string> = {
  'POS - Ibu Hamil': 'Bumil',
  'POS - Ibu Menyusui': 'Busui',
  'POS - Balita': 'Balita'
}

export default function KaderPdfPreviewModal({
  isOpen,
  onClose,
  posyanduName,
  activeTab,
  bySubKat
}: KaderPdfPreviewModalProps) {
  const [scope, setScope] = useState<PdfPrintScope>(
    activeTab === 'ALL_3B' ? 'all' : 'single'
  )

  useEffect(() => {
    if (!isOpen) return
    setScope(activeTab === 'ALL_3B' ? 'all' : 'single')
  }, [isOpen, activeTab])

  const printDateText = formatPrintDateIndonesia()

  const sections = useMemo(() => {
    if (!isOpen) return []
    return buildLampiranPdfSections(bySubKat, scope, activeTab)
  }, [isOpen, bySubKat, scope, activeTab])

  if (!isOpen) return null

  const totalRows = sections.reduce((acc, s) => acc + s.rows.length, 0)
  const totalValid = sections.reduce((acc, s) => acc + s.validCount, 0)
  const totalInvalid = totalRows - totalValid

  const handleDownloadPdf = () => {
    const filename = generateKaderLampiranPdf({
      posyanduName,
      sections,
      scope,
      printDateText
    })
    showToast({
      type: 'success',
      title: 'PDF Lampiran Diunduh',
      message: `${totalRows} data dicetak ke ${filename}.`
    })
  }

  const handlePrintDirect = () => {
    window.print()
  }

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-xs flex flex-col overflow-hidden print:static print:inset-auto print:bg-white print:block print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Dokumen PDF A4"
    >
      {/* Modal Top Control Bar (hidden on print) */}
      <div className="no-print bg-white border-b border-slate-200 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FileText size={18} className="text-rose-600 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              Pratinjau Dokumen PDF (A4)
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {posyanduName} · {totalRows} data ({totalValid} valid, {totalInvalid} perlu cek)
            </p>
          </div>
        </div>

        {/* Scope Selector + Print / Download Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {activeTab !== 'ALL_3B' && (
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setScope('single')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  scope === 'single'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SHORT_TAB_LABEL[activeTab]} Saja
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                  scope === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua 3B (A–C)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handlePrintDirect}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Printer size={14} className="text-slate-700" />
            <span>Print Langsung</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <Download size={14} />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau PDF"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Paper Preview Area */}
      <div className="flex-1 overflow-y-auto bg-slate-200/80 p-3 sm:p-6 print:p-0 print:bg-white print:overflow-visible">
        <div className="space-y-6 print:space-y-0">
          {sections.map((section, secIdx) => (
            <div
              key={section.subKat}
              className={`bg-white mx-auto w-full max-w-[210mm] min-h-[297mm] p-4 sm:p-8 shadow-md border border-slate-300 text-black print:shadow-none print:border-0 print:p-0 print:min-h-0 print:max-w-none ${
                secIdx > 0 ? 'print:break-before-page' : ''
              }`}
            >
              {/* Kop Ringkas A4 */}
              <div className="pb-2.5 mb-3 border-b border-[#334155]">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-950 uppercase">
                    DAFTAR VERIFIKASI PENERIMA MANFAAT 3B — {posyanduName}
                  </h3>
                  <span className="text-[11px] text-slate-600 shrink-0">
                    Tanggal Cetak: {printDateText}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] text-slate-700">
                  <span>
                    Total Terdata: <strong>{totalRows}</strong>
                  </span>
                  <span className="text-emerald-700">
                    Valid: <strong>{totalValid}</strong>
                  </span>
                  <span className="text-rose-700">
                    Perlu Dilengkapi / Cek: <strong>{totalInvalid}</strong>
                  </span>
                  <span className="text-slate-500">
                    (Urut Abjad A–Z · Kolom kosong dapat ditulis tangan)
                  </span>
                </div>
              </div>

              {/* Section Title */}
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                <h4 className="text-xs sm:text-sm font-bold text-slate-950 uppercase">
                  {section.title}
                </h4>
                <span className="text-[11px] text-slate-600">
                  {section.rows.length} data ({section.validCount} valid, {section.invalidCount} perlu cek)
                </span>
              </div>

              {/* Official Grid Table Matching Lampiran A, B, C */}
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full border-collapse text-[11px] leading-snug text-black">
                  <thead className="[display:table-header-group]">
                    <tr className="bg-[#E5E7EB]">
                      {section.headers.map((headerText, hIdx) => (
                        <th
                          key={headerText}
                          className={`border border-[#334155] px-2 py-1.5 font-bold text-slate-950 ${
                            hIdx === 0 ? 'w-9 text-center' : 'text-left'
                          }`}
                        >
                          {headerText}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-[#334155] px-3 py-5 text-center italic text-slate-500"
                        >
                          Belum ada data pada kategori ini.
                        </td>
                      </tr>
                    ) : (
                      section.rows.map((rowModel) => (
                        <tr
                          key={rowModel.id}
                          className={
                            rowModel.isInvalid
                              ? 'bg-[#FEF2F2] print:break-inside-avoid'
                              : 'bg-white print:break-inside-avoid'
                          }
                        >
                          {rowModel.cells.map((cellText, cIdx) => {
                            const isNoCol = cIdx === 0
                            const isNikCol = cIdx === 2
                            const isKetCol = cIdx === 5
                            const isMissingCell =
                              rowModel.missingCellIndexes.includes(cIdx)

                            let cellColorClass = 'text-slate-950'
                            if (isKetCol) {
                              cellColorClass = rowModel.isInvalid
                                ? 'text-rose-700 font-semibold'
                                : 'text-emerald-700 font-semibold'
                            } else if (isMissingCell) {
                              cellColorClass = 'text-rose-700'
                            }

                            return (
                              <td
                                key={cIdx}
                                className={`border border-[#334155] px-2 py-1.5 align-middle ${
                                  isNoCol ? 'text-center font-medium' : 'text-left'
                                } ${isNikCol ? 'font-mono' : ''} ${cellColorClass}`}
                              >
                                {cellText}
                              </td>
                            )
                          })}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
