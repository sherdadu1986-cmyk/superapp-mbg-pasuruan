import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import type {
  KaderSubKategoriKey,
  KaderTabKey,
  ValidatedKaderRow
} from './kader3b'

export const DOTTED_LINE = '....................'

const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
] as const

export type PdfPrintScope = 'single' | 'all'

export interface LampiranRowModel {
  id: string
  no: string
  cells: string[] // 6 columns total: No., Col2, Col3, Col4, Col5, Keterangan
  missingCellIndexes: number[] // indexes in `cells` (1..4) that are empty/invalid
  isInvalid: boolean
}

export interface LampiranSectionModel {
  subKat: KaderSubKategoriKey
  code: 'A' | 'B' | 'C'
  title: string
  headers: [string, string, string, string, string, string]
  rows: LampiranRowModel[]
  validCount: number
  invalidCount: number
}

/**
 * Format YYYY-MM-DD (or DD/MM/YYYY) into readable Indonesian date text, e.g. "9 Oktober 2026".
 */
export function formatIsoToIndonesianTextDate(raw?: string | null): string {
  const s = String(raw ?? '').trim()
  if (!s) return ''

  let year = 0
  let month = 0
  let day = 0

  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    year = Number(isoMatch[1])
    month = Number(isoMatch[2])
    day = Number(isoMatch[3])
  } else {
    const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
    if (dmyMatch) {
      day = Number(dmyMatch[1])
      month = Number(dmyMatch[2])
      year = Number(dmyMatch[3])
    }
  }

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) {
    return ''
  }

  return `${day} ${BULAN_INDONESIA[month - 1]} ${year}`
}

export function formatPrintDateIndonesia(date: Date = new Date()): string {
  const day = date.getDate()
  const month = BULAN_INDONESIA[date.getMonth()]
  const year = date.getFullYear()
  return `${day} ${month} ${year}`
}

/**
 * Compute exact completed age in years from YYYY-MM-DD birth date.
 */
export function computeCompletedYearsAge(
  birthIso?: string | null,
  refDate: Date = new Date()
): number | null {
  const s = String(birthIso ?? '').trim()
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null

  const by = Number(match[1])
  const bm = Number(match[2])
  const bd = Number(match[3])
  if (!by || bm < 1 || bm > 12 || bd < 1 || bd > 31) return null

  const ty = refDate.getFullYear()
  const tm = refDate.getMonth() + 1
  const td = refDate.getDate()

  let age = ty - by
  if (tm < bm || (tm === bm && td < bd)) {
    age -= 1
  }
  if (age < 0) return null
  return age
}

/**
 * Build concise, human-readable Keterangan notes for empty / invalid fields.
 */
export function buildKaderPdfKeterangan(item: ValidatedKaderRow): string {
  const { row, subKat, validation } = item
  if (validation.isValid) {
    return 'Valid'
  }

  const notes: string[] = []
  const fe = validation.fieldErrors || {}

  if (!String(row.nama_lengkap || '').trim()) {
    notes.push('Nama belum diisi')
  }

  const nikClean = String(row.identity_code || '').trim()
  if (!nikClean) {
    notes.push('NIK belum diisi')
  } else if (!/^\d+$/.test(nikClean)) {
    notes.push('NIK harus angka')
  } else if (nikClean.length < 16) {
    notes.push(`NIK kurang (${nikClean.length} digit)`)
  } else if (nikClean.length > 16) {
    notes.push(`NIK berlebih (${nikClean.length} digit)`)
  } else if (fe.identity_code?.length) {
    notes.push(fe.identity_code[0])
  }

  if (!String(row.tanggal_lahir || '').trim()) {
    notes.push('Tgl lahir kosong')
  } else if (fe.tanggal_lahir?.length) {
    notes.push(fe.tanggal_lahir[0])
  }

  if (fe.gender?.length) {
    notes.push(fe.gender[0])
  }

  if (subKat === 'POS - Ibu Hamil') {
    if (!String(row.hpht || '').trim()) {
      notes.push('HPHT belum diisi')
    } else if (fe.hpht?.length) {
      notes.push(fe.hpht[0])
    }
  } else if (subKat === 'POS - Ibu Menyusui') {
    if (!String(row.nama_anak || '').trim()) {
      notes.push('Nama anak kosong')
    }
    if (!String(row.tanggal_lahir_anak || '').trim()) {
      notes.push('Tgl lahir anak kosong')
    } else if (fe.tanggal_lahir_anak?.length) {
      notes.push(fe.tanggal_lahir_anak[0])
    }
    const nikAnakClean = String(row.identity_code_anak || '').trim()
    if (!nikAnakClean) {
      notes.push('NIK anak kosong')
    } else if (!/^\d{16}$/.test(nikAnakClean)) {
      notes.push(`NIK anak (${nikAnakClean.length} digit)`)
    }
  } else if (subKat === 'POS - Balita') {
    if (!String(row.nama_ibu || '').trim()) {
      notes.push('Nama ibu kosong')
    }
    const nikIbuClean = String(row.identity_code_ibu || '').trim()
    if (!nikIbuClean) {
      notes.push('NIK ibu kosong')
    } else if (!/^\d{16}$/.test(nikIbuClean)) {
      notes.push(`NIK ibu (${nikIbuClean.length} digit)`)
    }
  }

  if (notes.length === 0 && validation.errors?.length) {
    notes.push(validation.errors[0])
  }

  return Array.from(new Set(notes)).join('; ')
}

function buildSectionRows(
  subKat: KaderSubKategoriKey,
  items: ValidatedKaderRow[],
  refDate: Date
): LampiranRowModel[] {
  return items.map((item, idx) => {
    const { row, validation } = item
    const fe = validation.fieldErrors || {}
    const missingCellIndexes: number[] = []

    const namaStr = String(row.nama_lengkap || '').trim()
    const nikStr = String(row.identity_code || '').trim()

    if (!namaStr || fe.nama_lengkap?.length) missingCellIndexes.push(1)
    if (!nikStr || fe.identity_code?.length) missingCellIndexes.push(2)

    const keterangan = buildKaderPdfKeterangan(item)
    const noText = String(idx + 1)

    if (subKat === 'POS - Ibu Hamil') {
      const years = computeCompletedYearsAge(row.tanggal_lahir, refDate)
      const usiaStr = years !== null ? `${years} Tahun` : ''
      const hphtText = formatIsoToIndonesianTextDate(row.hpht)

      if (!usiaStr || fe.tanggal_lahir?.length) missingCellIndexes.push(3)
      if (!hphtText || fe.hpht?.length) missingCellIndexes.push(4)

      return {
        id: row.id,
        no: noText,
        cells: [
          noText,
          namaStr || DOTTED_LINE,
          nikStr || DOTTED_LINE,
          usiaStr || DOTTED_LINE,
          hphtText || DOTTED_LINE,
          keterangan
        ],
        missingCellIndexes,
        isInvalid: !validation.isValid
      }
    }

    if (subKat === 'POS - Ibu Menyusui') {
      const namaAnakStr = String(row.nama_anak || '').trim()
      const tglAnakText = formatIsoToIndonesianTextDate(row.tanggal_lahir_anak)

      if (!namaAnakStr || fe.nama_anak?.length) missingCellIndexes.push(3)
      if (!tglAnakText || fe.tanggal_lahir_anak?.length) missingCellIndexes.push(4)
      if (fe.identity_code_anak?.length && !missingCellIndexes.includes(2)) {
        // Row is still flagged invalid via isInvalid; note shows exact child NIK detail
      }

      return {
        id: row.id,
        no: noText,
        cells: [
          noText,
          namaStr || DOTTED_LINE,
          nikStr || DOTTED_LINE,
          namaAnakStr || DOTTED_LINE,
          tglAnakText || DOTTED_LINE,
          keterangan
        ],
        missingCellIndexes,
        isInvalid: !validation.isValid
      }
    }

    // POS - Balita
    const tglBalitaText = formatIsoToIndonesianTextDate(row.tanggal_lahir)
    const namaIbuStr = String(row.nama_ibu || '').trim()

    if (!tglBalitaText || fe.tanggal_lahir?.length) missingCellIndexes.push(3)
    if (!namaIbuStr || fe.nama_ibu?.length) missingCellIndexes.push(4)

    return {
      id: row.id,
      no: noText,
      cells: [
        noText,
        namaStr || DOTTED_LINE,
        nikStr || DOTTED_LINE,
        tglBalitaText || DOTTED_LINE,
        namaIbuStr || DOTTED_LINE,
        keterangan
      ],
      missingCellIndexes,
      isInvalid: !validation.isValid
    }
  })
}

const SECTION_META: Record<
  KaderSubKategoriKey,
  {
    code: 'A' | 'B' | 'C'
    title: string
    headers: [string, string, string, string, string, string]
  }
> = {
  'POS - Ibu Hamil': {
    code: 'A',
    title: 'LAMPIRAN A. DATA PENERIMA MANFAAT IBU HAMIL',
    headers: [
      'No.',
      'Nama Ibu Hamil',
      'NIK',
      'Usia Ibu Hamil',
      'Hari Pertama Haid Terakhir (HPHT)',
      'Keterangan'
    ]
  },
  'POS - Ibu Menyusui': {
    code: 'B',
    title: 'LAMPIRAN B. DATA PENERIMA MANFAAT IBU MENYUSUI',
    headers: [
      'No.',
      'Nama Ibu',
      'NIK',
      'Nama Anak',
      'Tanggal Lahir Anak',
      'Keterangan'
    ]
  },
  'POS - Balita': {
    code: 'C',
    title: 'LAMPIRAN C. DATA PENERIMA MANFAAT BALITA',
    headers: [
      'No.',
      'Nama Balita',
      'NIK',
      'Tanggal Lahir Balita',
      'Nama Ibu/Wali',
      'Keterangan'
    ]
  }
}

export function buildLampiranPdfSections(
  bySubKat: Record<KaderSubKategoriKey, ValidatedKaderRow[]>,
  scope: PdfPrintScope,
  activeTab: KaderTabKey,
  refDate: Date = new Date()
): LampiranSectionModel[] {
  const targetKeys: KaderSubKategoriKey[] =
    scope === 'all' || activeTab === 'ALL_3B'
      ? ['POS - Ibu Hamil', 'POS - Ibu Menyusui', 'POS - Balita']
      : [activeTab]

  return targetKeys.map((subKat) => {
    const meta = SECTION_META[subKat]
    const items = bySubKat[subKat] || []
    const rows = buildSectionRows(subKat, items, refDate)
    const validCount = items.filter((r) => r.validation.isValid).length
    return {
      subKat,
      code: meta.code,
      title: meta.title,
      headers: meta.headers,
      rows,
      validCount,
      invalidCount: items.length - validCount
    }
  })
}

/**
 * Generate & download a crisp A4 portrait PDF using jsPDF + jspdf-autotable.
 * Repeats headers automatically on overflow pages and keeps Lampiran A, B, C cleanly separated.
 */
export function generateKaderLampiranPdf(options: {
  posyanduName: string
  sections: LampiranSectionModel[]
  scope: PdfPrintScope
  printDateText?: string
}): string {
  const { posyanduName, sections, scope } = options
  const printDateText = options.printDateText || formatPrintDateIndonesia(new Date())

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 12
  const contentWidth = pageWidth - marginX * 2

  const totalRows = sections.reduce((acc, s) => acc + s.rows.length, 0)
  const totalValid = sections.reduce((acc, s) => acc + s.validCount, 0)
  const totalInvalid = totalRows - totalValid

  const drawHeaderKop = (startY: number, isFirstPage: boolean): number => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(15, 23, 42)
    doc.text(
      `DAFTAR VERIFIKASI PENERIMA MANFAAT 3B — ${posyanduName}`,
      marginX,
      startY
    )

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(71, 85, 105)
    const summaryText = isFirstPage
      ? `Tanggal Cetak: ${printDateText}   |   Total Sasaran: ${totalRows}   |   Valid: ${totalValid}   |   Perlu Cek: ${totalInvalid}`
      : `${posyanduName}   |   Tanggal Cetak: ${printDateText}`
    doc.text(summaryText, marginX, startY + 5)

    doc.setDrawColor(51, 65, 85)
    doc.setLineWidth(0.35)
    doc.line(marginX, startY + 7.5, pageWidth - marginX, startY + 7.5)

    return startY + 12
  }

  sections.forEach((section, secIdx) => {
    if (secIdx > 0) {
      doc.addPage()
    }

    let cursorY = drawHeaderKop(13, secIdx === 0)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(15, 23, 42)
    doc.text(section.title, marginX, cursorY)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(71, 85, 105)
    doc.text(
      `Total: ${section.rows.length} data (${section.validCount} valid, ${section.invalidCount} perlu dilengkapi/cek)`,
      pageWidth - marginX,
      cursorY,
      { align: 'right' }
    )

    cursorY += 3

    const bodyRows =
      section.rows.length > 0
        ? section.rows.map((r) => r.cells)
        : [
            [
              {
                content: 'Belum ada data pada kategori ini.',
                colSpan: 6,
                styles: {
                  halign: 'center',
                  fontStyle: 'italic',
                  textColor: [100, 116, 139]
                }
              }
            ]
          ]

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: 12, bottom: 14 },
      tableWidth: contentWidth,
      theme: 'grid',
      showHead: 'everyPage',
      head: [section.headers],
      body: bodyRows as any,
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: { top: 2.2, right: 2, bottom: 2.2, left: 2 },
        textColor: [15, 23, 42],
        lineColor: [51, 65, 85], // #334155
        lineWidth: 0.25,
        valign: 'middle',
        overflow: 'linebreak'
      },
      headStyles: {
        fillColor: [229, 231, 235], // #E5E7EB
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'left',
        lineColor: [51, 65, 85],
        lineWidth: 0.25
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 38 },
        2: { cellWidth: 32 },
        3: { cellWidth: section.code === 'A' ? 24 : 34 },
        4: { cellWidth: section.code === 'A' ? 36 : 31 },
        5: { cellWidth: 'auto' }
      },
      didParseCell: (hookData) => {
        if (hookData.section === 'head' && hookData.column.index === 0) {
          hookData.cell.styles.halign = 'center'
        }
        if (hookData.section !== 'body' || section.rows.length === 0) return

        const rowModel = section.rows[hookData.row.index]
        if (!rowModel) return

        if (rowModel.isInvalid) {
          hookData.cell.styles.fillColor = [254, 242, 242] // #FEF2F2
        }

        if (hookData.column.index === 5) {
          if (rowModel.isInvalid) {
            hookData.cell.styles.textColor = [185, 28, 28]
            hookData.cell.styles.fontStyle = 'bold'
          } else {
            hookData.cell.styles.textColor = [21, 128, 61]
            hookData.cell.styles.fontStyle = 'bold'
          }
        } else if (rowModel.missingCellIndexes.includes(hookData.column.index)) {
          hookData.cell.styles.textColor = [185, 28, 28]
        }
      }
    })
  })

  // Page footer numbering across all pages
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Portal Kader 3B • ${posyanduName} • Halaman ${p} dari ${totalPages}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: 'center' }
    )
  }

  const cleanPos = (posyanduName || 'POSYANDU')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

  let filename = `Verifikasi_3B_${cleanPos}.pdf`
  if (scope === 'single' && sections.length === 1) {
    const cleanSub = sections[0].subKat
      .replace('POS - ', '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
    filename = `Verifikasi_${cleanSub}_${cleanPos}.pdf`
  }

  doc.save(filename)
  return filename
}
