'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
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
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    setScope(activeTab === 'ALL_3B' ? 'all' : 'single')
  }, [isOpen, activeTab])

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [isOpen])

  const printDateText = formatPrintDateIndonesia()

  const sections = useMemo(() => {
    if (!isOpen) return []
    return buildLampiranPdfSections(bySubKat, scope, activeTab)
  }, [isOpen, bySubKat, scope, activeTab])

  if (!isOpen || !mounted || typeof document === 'undefined') return null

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
      message: `${totalRows} data diekspor ke ${filename}.`
    })
  }

  const handlePrintDirect = () => {
    window.print()
  }

  return createPortal(
    <div
      className="kader-pdf-portal-root fixed inset-0 z-[9999] overflow-y-auto bg-slate-900/75 backdrop-blur-xs print:static print:inset-auto print:bg-white print:overflow-visible"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Dokumen PDF A4"
    >
      {/* Sticky Toolbar Aksi Atas Modal */}
      <div className="sticky top-0 z-50 no-print bg-slate-900/95 backdrop-blur-md border-b border-slate-700 text-white px-3 sm:px-5 py-3 shadow-lg">
        <div className="max-w-[210mm] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0">
                <FileText size={16} className="text-blue-400" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-white truncate">
                  Pratinjau Cetak A4 · {posyanduName}
                </h2>
                <p className="text-[11px] text-slate-300 truncate">
                  {totalRows} data ({totalValid} valid, {totalInvalid} perlu cek)
                </p>
              </div>
            </div>

            {activeTab !== 'ALL_3B' && (
              <div className="flex sm:hidden items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700 shrink-0">
                <button
                  type="button"
                  onClick={() => setScope('single')}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                    scope === 'single'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {SHORT_TAB_LABEL[activeTab]}
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                    scope === 'all'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  A–C
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTab !== 'ALL_3B' && (
              <div className="hidden sm:flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                <button
                  type="button"
                  onClick={() => setScope('single')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                    scope === 'single'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {SHORT_TAB_LABEL[activeTab]} Saja
                </button>
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                    scope === 'all'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Semua 3B (A–C)
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Download size={14} className="shrink-0" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrintDirect}
              className="flex-1 sm:flex-initial h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Printer size={14} className="shrink-0" />
              <span>Print Dokumen</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <X size={14} className="shrink-0" />
              <span>Tutup Preview</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable A4 Paper Preview Area */}
      <div className="py-4 sm:py-6 px-2.5 sm:px-6 print:p-0">
        <div className="space-y-6 print:space-y-0">
          {sections.map((section, secIdx) => (
            <div
              key={section.subKat}
              className={`bg-white mx-auto w-full max-w-[210mm] min-h-[297mm] p-4 sm:p-8 shadow-2xl border border-slate-300 text-black print:shadow-none print:border-0 print:p-0 print:min-h-0 print:max-w-none ${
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
                <table className="w-full border-collapse text-[10px] leading-snug text-[#0F172A]">
                  <thead className="[display:table-header-group]">
                    <tr className="bg-[#E5E7EB]">
                      {section.headers.map((headerText, hIdx) => (
                        <th
                          key={headerText}
                          className={`border border-[#334155] px-1.5 py-1.5 font-bold text-[#0F172A] ${
                            hIdx === 0 ? 'w-7 text-center' : 'text-left'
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
                          colSpan={section.headers.length}
                          className="border border-[#334155] px-3 py-5 text-center italic text-slate-500"
                        >
                          Belum ada data pada kategori ini.
                        </td>
                      </tr>
                    ) : (
                      section.rows.map((rowModel) => (
                        <tr
                          key={rowModel.id}
                          className="bg-white print:break-inside-avoid"
                        >
                          {rowModel.cells.map((cellText, cIdx) => {
                            const isNoCol = cIdx === 0
                            const isNikCol = rowModel.nikColumnIndexes.includes(cIdx)
                            const isKetCol = cIdx === rowModel.ketColumnIndex
                            const cellStatus = rowModel.cellStatuses[cIdx] ?? 'valid'

                            let cellClass = 'bg-white text-[#0F172A] font-normal'
                            if (isKetCol) {
                              cellClass = rowModel.isInvalid
                                ? 'bg-[#FEF2F2] text-rose-700 font-bold'
                                : 'bg-white text-emerald-700 font-bold'
                            } else if (cellStatus === 'invalid') {
                              cellClass = 'bg-[#FEF2F2] text-rose-700 font-bold'
                            } else if (cellStatus === 'empty') {
                              cellClass = 'bg-[#FEF2F2] text-rose-700 font-medium'
                            }

                            return (
                              <td
                                key={cIdx}
                                className={`border border-[#334155] px-1.5 py-1 align-middle ${
                                  isNoCol ? 'text-center font-medium' : 'text-left'
                                } ${isNikCol ? 'font-mono whitespace-nowrap' : ''} ${cellClass}`}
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
    </div>,
    document.body
  )
}
