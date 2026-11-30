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

export type LampiranCellStatus = 'valid' | 'empty' | 'invalid'

export interface LampiranRowModel {
  id: string
  no: string
  cells: string[]
  cellStatuses: LampiranCellStatus[]
  nikColumnIndexes: number[]
  ketColumnIndex: number
  isInvalid: boolean
}

export interface LampiranSectionModel {
  subKat: KaderSubKategoriKey
  code: 'A' | 'B' | 'C'
  title: string
  headers: string[]
  rows: LampiranRowModel[]
  validCount: number
  invalidCount: number
}

/**
 * Format YYYY-MM-DD (or DD/MM/YYYY) into readable Indonesian date text, e.g. "9 Oktober 2026".
 * Keeps actual value formatted even if out-of-range so invalid dates display cleanly in red.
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
 * Build concise Keterangan notes referencing exact visible columns on each Lampiran table.
 */
export function buildKaderPdfKeterangan(item: ValidatedKaderRow): string {
  const { row, subKat, validation } = item
  if (validation.isValid) {
    return 'Valid'
  }

  const notes: string[] = []
  const fe = validation.fieldErrors || {}

  if (!String(row.nama_lengkap || '').trim()) {
    notes.push(
      subKat === 'POS - Balita'
        ? 'Nama balita kosong'
        : subKat === 'POS - Ibu Menyusui'
          ? 'Nama ibu kosong'
          : 'Nama ibu hamil kosong'
    )
  }

  const nikLabel =
    subKat === 'POS - Ibu Hamil'
      ? 'NIK Ibu Hamil'
      : subKat === 'POS - Ibu Menyusui'
        ? 'NIK Ibu'
        : 'NIK Balita'
  const nikClean = String(row.identity_code || '').trim()
  if (!nikClean) {
    notes.push(`${nikLabel} kosong`)
  } else if (!/^\d+$/.test(nikClean)) {
    notes.push(`${nikLabel} harus angka`)
  } else if (nikClean.length !== 16) {
    notes.push(
      nikClean.length < 16
        ? `${nikLabel} kurang (${nikClean.length} digit)`
        : `${nikLabel} berlebih (${nikClean.length} digit)`
    )
  } else if (fe.identity_code?.length) {
    notes.push(fe.identity_code[0])
  }

  if (subKat === 'POS - Ibu Hamil') {
    if (!String(row.tanggal_lahir || '').trim()) {
      notes.push('Tgl lahir / usia kosong')
    } else if (fe.tanggal_lahir?.length) {
      notes.push(fe.tanggal_lahir[0])
    }

    if (!String(row.hpht || '').trim()) {
      notes.push('HPHT belum diisi')
    } else if (fe.hpht?.length) {
      notes.push(fe.hpht[0])
    }
  } else if (subKat === 'POS - Ibu Menyusui') {
    if (!String(row.tanggal_lahir || '').trim()) {
      notes.push('Tgl lahir ibu kosong')
    } else if (fe.tanggal_lahir?.length) {
      notes.push(fe.tanggal_lahir[0])
    }

    if (!String(row.nama_anak || '').trim()) {
      notes.push('Nama anak kosong')
    }

    const nikAnakClean = String(row.identity_code_anak || '').trim()
    if (!nikAnakClean) {
      notes.push('NIK Anak kosong')
    } else if (!/^\d+$/.test(nikAnakClean)) {
      notes.push('NIK Anak harus angka')
    } else if (nikAnakClean.length !== 16) {
      notes.push(
        nikAnakClean.length < 16
          ? `NIK Anak kurang (${nikAnakClean.length} digit)`
          : `NIK Anak berlebih (${nikAnakClean.length} digit)`
      )
    } else if (fe.identity_code_anak?.length) {
      notes.push(fe.identity_code_anak[0])
    }

    if (!String(row.tanggal_lahir_anak || '').trim()) {
      notes.push('Tgl Lahir Anak kosong')
    } else if (fe.tanggal_lahir_anak?.length) {
      notes.push(fe.tanggal_lahir_anak[0])
    }
  } else if (subKat === 'POS - Balita') {
    if (!String(row.tanggal_lahir || '').trim()) {
      notes.push('Tgl Lahir Balita kosong')
    } else if (fe.tanggal_lahir?.length) {
      notes.push(fe.tanggal_lahir[0])
    }

    if (!String(row.nama_ibu || '').trim()) {
      notes.push('Nama Ibu/Wali kosong')
    }

    const nikIbuClean = String(row.identity_code_ibu || '').trim()
    if (!nikIbuClean) {
      notes.push('NIK Ibu/Wali kosong')
    } else if (!/^\d+$/.test(nikIbuClean)) {
      notes.push('NIK Ibu/Wali harus angka')
    } else if (nikIbuClean.length !== 16) {
      notes.push(
        nikIbuClean.length < 16
          ? `NIK Ibu/Wali kurang (${nikIbuClean.length} digit)`
          : `NIK Ibu/Wali berlebih (${nikIbuClean.length} digit)`
      )
    } else if (fe.identity_code_ibu?.length) {
      notes.push(fe.identity_code_ibu[0])
    }
  }

  if (fe.gender?.length) {
    notes.push(fe.gender[0])
  }

  if (notes.length === 0 && validation.errors?.length) {
    notes.push(validation.errors[0])
  }

  return Array.from(new Set(notes)).join('; ')
}

function classifyCell(rawVal: string, hasFieldError: boolean): {
  text: string
  status: LampiranCellStatus
} {
  if (!rawVal) {
    return { text: DOTTED_LINE, status: 'empty' }
  }
  return {
    text: rawVal,
    status: hasFieldError ? 'invalid' : 'valid'
  }
}

function buildSectionRows(
  subKat: KaderSubKategoriKey,
  items: ValidatedKaderRow[],
  refDate: Date
): LampiranRowModel[] {
  return items.map((item, idx) => {
    const { row, validation } = item
    const fe = validation.fieldErrors || {}

    const noText = String(idx + 1)
    const keterangan = buildKaderPdfKeterangan(item)
    const ketStatus: LampiranCellStatus = validation.isValid ? 'valid' : 'invalid'

    const namaCell = classifyCell(
      String(row.nama_lengkap || '').trim(),
      Boolean(fe.nama_lengkap?.length)
    )
    const nikCell = classifyCell(
      String(row.identity_code || '').trim(),
      Boolean(fe.identity_code?.length)
    )

    if (subKat === 'POS - Ibu Hamil') {
      const years = computeCompletedYearsAge(row.tanggal_lahir, refDate)
      const rawTglStr = String(row.tanggal_lahir || '').trim()
      const usiaDisplay =
        years !== null
          ? `${years} Tahun`
          : rawTglStr
            ? formatIsoToIndonesianTextDate(rawTglStr) || rawTglStr
            : ''
      const usiaCell = classifyCell(usiaDisplay, Boolean(fe.tanggal_lahir?.length))

      const rawHpht = String(row.hpht || '').trim()
      const hphtDisplay = formatIsoToIndonesianTextDate(rawHpht) || rawHpht
      const hphtCell = classifyCell(hphtDisplay, Boolean(fe.hpht?.length))

      return {
        id: row.id,
        no: noText,
        cells: [
          noText,
          namaCell.text,
          nikCell.text,
          usiaCell.text,
          hphtCell.text,
          keterangan
        ],
        cellStatuses: [
          'valid',
          namaCell.status,
          nikCell.status,
          usiaCell.status,
          hphtCell.status,
          ketStatus
        ],
        nikColumnIndexes: [2],
        ketColumnIndex: 5,
        isInvalid: !validation.isValid
      }
    }

    if (subKat === 'POS - Ibu Menyusui') {
      const namaAnakCell = classifyCell(
        String(row.nama_anak || '').trim(),
        Boolean(fe.nama_anak?.length)
      )
      const nikAnakCell = classifyCell(
        String(row.identity_code_anak || '').trim(),
        Boolean(fe.identity_code_anak?.length)
      )
      const rawTglAnak = String(row.tanggal_lahir_anak || '').trim()
      const tglAnakDisplay = formatIsoToIndonesianTextDate(rawTglAnak) || rawTglAnak
      const tglAnakCell = classifyCell(
        tglAnakDisplay,
        Boolean(fe.tanggal_lahir_anak?.length)
      )

      return {
        id: row.id,
        no: noText,
        cells: [
          noText,
          namaCell.text,
          nikCell.text,
          namaAnakCell.text,
          nikAnakCell.text,
          tglAnakCell.text,
          keterangan
        ],
        cellStatuses: [
          'valid',
          namaCell.status,
          nikCell.status,
          namaAnakCell.status,
          nikAnakCell.status,
          tglAnakCell.status,
          ketStatus
        ],
        nikColumnIndexes: [2, 4],
        ketColumnIndex: 6,
        isInvalid: !validation.isValid
      }
    }

    // POS - Balita
    const rawTglBalita = String(row.tanggal_lahir || '').trim()
    const tglBalitaDisplay = formatIsoToIndonesianTextDate(rawTglBalita) || rawTglBalita
    const tglBalitaCell = classifyCell(
      tglBalitaDisplay,
      Boolean(fe.tanggal_lahir?.length)
    )
    const namaIbuCell = classifyCell(
      String(row.nama_ibu || '').trim(),
      Boolean(fe.nama_ibu?.length)
    )
    const nikIbuCell = classifyCell(
      String(row.identity_code_ibu || '').trim(),
      Boolean(fe.identity_code_ibu?.length)
    )

    return {
      id: row.id,
      no: noText,
      cells: [
        noText,
        namaCell.text,
        nikCell.text,
        tglBalitaCell.text,
        namaIbuCell.text,
        nikIbuCell.text,
        keterangan
      ],
      cellStatuses: [
        'valid',
        namaCell.status,
        nikCell.status,
        tglBalitaCell.status,
        namaIbuCell.status,
        nikIbuCell.status,
        ketStatus
      ],
      nikColumnIndexes: [2, 5],
      ketColumnIndex: 6,
      isInvalid: !validation.isValid
    }
  })
}

const SECTION_META: Record<
  KaderSubKategoriKey,
  {
    code: 'A' | 'B' | 'C'
    title: string
    headers: string[]
  }
> = {
  'POS - Ibu Hamil': {
    code: 'A',
    title: 'LAMPIRAN A. DATA PENERIMA MANFAAT IBU HAMIL',
    headers: ['No.', 'Nama Ibu Hamil', 'NIK Ibu Hamil', 'Usia', 'HPHT', 'Keterangan']
  },
  'POS - Ibu Menyusui': {
    code: 'B',
    title: 'LAMPIRAN B. DATA PENERIMA MANFAAT IBU MENYUSUI',
    headers: [
      'No.',
      'Nama Ibu',
      'NIK Ibu',
      'Nama Anak',
      'NIK Anak',
      'Tgl Lahir Anak',
      'Keterangan'
    ]
  },
  'POS - Balita': {
    code: 'C',
    title: 'LAMPIRAN C. DATA PENERIMA MANFAAT BALITA',
    headers: [
      'No.',
      'Nama Balita',
      'NIK Balita',
      'Tgl Lahir Balita',
      'Nama Ibu/Wali',
      'NIK Ibu/Wali',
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

function getColumnStylesForSection(
  code: 'A' | 'B' | 'C'
): Record<number, { cellWidth?: number | 'auto'; halign?: 'center' | 'left' }> {
  if (code === 'A') {
    // Total contentWidth = 190mm
    return {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 40 },
      2: { cellWidth: 33 },
      3: { cellWidth: 18 },
      4: { cellWidth: 34 },
      5: { cellWidth: 'auto' }
    }
  }
  if (code === 'B') {
    // 7 cols fit inside 190mm cleanly at 8pt font
    return {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 31 },
      2: { cellWidth: 31 },
      3: { cellWidth: 29 },
      4: { cellWidth: 31 },
      5: { cellWidth: 26 },
      6: { cellWidth: 'auto' }
    }
  }
  // Code C: Balita (7 cols)
  return {
    0: { cellWidth: 8, halign: 'center' },
    1: { cellWidth: 31 },
    2: { cellWidth: 31 },
    3: { cellWidth: 26 },
    4: { cellWidth: 29 },
    5: { cellWidth: 31 },
    6: { cellWidth: 'auto' }
  }
}

/**
 * Generate & download a crisp A4 portrait PDF using jsPDF + jspdf-autotable.
 * Mirrors 100% of the HTML print preview columns, empty dotted lines, and red cell highlights.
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
  const marginX = 10
  const contentWidth = pageWidth - marginX * 2 // 190mm

  const totalRows = sections.reduce((acc, s) => acc + s.rows.length, 0)
  const totalValid = sections.reduce((acc, s) => acc + s.validCount, 0)
  const totalInvalid = totalRows - totalValid

  const drawHeaderKop = (startY: number, isFirstPage: boolean): number => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11.5)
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

    let cursorY = drawHeaderKop(12, secIdx === 0)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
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

    const colCount = section.headers.length
    const bodyRows =
      section.rows.length > 0
        ? section.rows.map((r) => r.cells)
        : [
            [
              {
                content: 'Belum ada data pada kategori ini.',
                colSpan: colCount,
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
        cellPadding: { top: 2, right: 1.5, bottom: 2, left: 1.5 },
        textColor: [15, 23, 42], // #0F172A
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
      columnStyles: getColumnStylesForSection(section.code),
      didParseCell: (hookData) => {
        if (hookData.section === 'head' && hookData.column.index === 0) {
          hookData.cell.styles.halign = 'center'
        }
        if (hookData.section !== 'body' || section.rows.length === 0) return

        const rowModel = section.rows[hookData.row.index]
        if (!rowModel) return

        const colIdx = hookData.column.index
        const cellStatus = rowModel.cellStatuses[colIdx] ?? 'valid'
        const isKetCol = colIdx === rowModel.ketColumnIndex

        if (isKetCol) {
          if (rowModel.isInvalid) {
            hookData.cell.styles.fillColor = [254, 242, 242] // #FEF2F2
            hookData.cell.styles.textColor = [185, 28, 28]
            hookData.cell.styles.fontStyle = 'bold'
          } else {
            hookData.cell.styles.textColor = [21, 128, 61]
            hookData.cell.styles.fontStyle = 'bold'
          }
          return
        }

        if (cellStatus === 'invalid') {
          hookData.cell.styles.fillColor = [254, 242, 242] // #FEF2F2
          hookData.cell.styles.textColor = [185, 28, 28]
          hookData.cell.styles.fontStyle = 'bold'
        } else if (cellStatus === 'empty') {
          hookData.cell.styles.fillColor = [254, 242, 242] // #FEF2F2
          hookData.cell.styles.textColor = [185, 28, 28]
          hookData.cell.styles.fontStyle = 'normal'
        } else {
          hookData.cell.styles.textColor = [15, 23, 42] // #0F172A
          hookData.cell.styles.fontStyle = 'normal'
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
