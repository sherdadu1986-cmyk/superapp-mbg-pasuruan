import ExcelJS from 'exceljs'
import * as XLSX from 'xlsx'
import type { PenerimaManfaatBnba } from './data-helpers'
import {
  type SubKategori3B,
  type NormalizedBnba3B,
  type Bnba3BValidationResult,
  type GlobalNikRecordInfo,
  cleanDigits,
  isValidCalendarDate,
  formatIsoDateToDDMMYYYY,
  getCalendarMonthsDiff,
  formatDuplicateMessage,
  validateBnba3BFull,
} from './bnba3bValidator'

export type { SubKategori3B, NormalizedBnba3B, Bnba3BValidationResult }

export const BNBA_3B_HEADERS = [
  'nama_lengkap',
  'tanggal_lahir',
  'gender',
  'type',
  'identity_code',
  'kategori',
  'sub_kategori',
  'hpht',
  'nama_anak',
  'type_identity_anak',
  'identity_code_anak',
  'tanggal_lahir_anak',
  'nama_ibu',
  'type_identity_ibu',
  'identity_code_ibu',
] as const

export interface Parsed3BImportRow {
  item: PenerimaManfaatBnba
  normalized: NormalizedBnba3B
  validation: Bnba3BValidationResult
  rowNumber: number
}

export interface Parsed3BImportResult {
  rows: Parsed3BImportRow[]
  totalRows: number
  validCount: number
  invalidCount: number
  skippedExampleCount: number
}

const META_PREFIX = '__3B__:'

export function normalizeSubKategori3B(val?: string | null): SubKategori3B {
  const s = String(val || '').trim().toLowerCase()
  if (s.includes('hamil') || s.includes('bumil')) return 'POS - Ibu Hamil'
  if (s.includes('menyusui') || s.includes('busui')) return 'POS - Ibu Menyusui'
  return 'POS - Balita'
}

export function normalizeSubKategoriStrict3B(val?: string | null): SubKategori3B | '' {
  const s = String(val || '').trim().toLowerCase()
  if (!s) return ''
  if (s.includes('hamil') || s.includes('bumil')) return 'POS - Ibu Hamil'
  if (s.includes('menyusui') || s.includes('busui')) return 'POS - Ibu Menyusui'
  if (s.includes('balita') || s.includes('anak') || s.includes('bayi')) return 'POS - Balita'
  return ''
}

/**
 * Changing Sub-Kategori automatically clears unused conditional fields and sets active defaults.
 */
export function applySubKategoriChange3B(
  prev: NormalizedBnba3B,
  nextSubKategori: SubKategori3B | ''
): NormalizedBnba3B {
  if (nextSubKategori === 'POS - Balita') {
    return {
      ...prev,
      sub_kategori: 'POS - Balita',
      hpht: '',
      nama_anak: '',
      type_identity_anak: '',
      identity_code_anak: '',
      tanggal_lahir_anak: '',
      type_identity_ibu: prev.type_identity_ibu || 'nik',
    }
  }
  if (nextSubKategori === 'POS - Ibu Hamil') {
    return {
      ...prev,
      sub_kategori: 'POS - Ibu Hamil',
      nama_anak: '',
      type_identity_anak: '',
      identity_code_anak: '',
      tanggal_lahir_anak: '',
      nama_ibu: '',
      type_identity_ibu: '',
      identity_code_ibu: '',
    }
  }
  if (nextSubKategori === 'POS - Ibu Menyusui') {
    return {
      ...prev,
      sub_kategori: 'POS - Ibu Menyusui',
      hpht: '',
      type_identity_anak: prev.type_identity_anak || 'nik',
      nama_ibu: '',
      type_identity_ibu: '',
      identity_code_ibu: '',
    }
  }
  return {
    ...prev,
    sub_kategori: '',
    hpht: '',
    nama_anak: '',
    type_identity_anak: '',
    identity_code_anak: '',
    tanggal_lahir_anak: '',
    nama_ibu: '',
    type_identity_ibu: '',
    identity_code_ibu: '',
  }
}

export function subKategoriToPosisi(subKat?: SubKategori3B | '' | null): 'Bumil' | 'Busui' | 'Balita' {
  if (subKat === 'POS - Ibu Hamil') return 'Bumil'
  if (subKat === 'POS - Ibu Menyusui') return 'Busui'
  return 'Balita'
}

export const cleanNikString = cleanDigits

export function parseGender3B(val: unknown): 'L' | 'P' {
  const s = String(val || '').trim().toUpperCase()
  if (s === 'P' || s.startsWith('PEREMPUAN') || s.startsWith('WANITA') || s === 'F') return 'P'
  return 'L'
}

function parseGenderStrict3B(val: unknown): 'L' | 'P' | '' {
  const s = String(val || '').trim().toUpperCase()
  if (s === 'P' || s.startsWith('PEREMPUAN') || s.startsWith('WANITA') || s === 'F') return 'P'
  if (s === 'L' || s.startsWith('LAKI') || s.startsWith('PRIA') || s === 'M') return 'L'
  return ''
}

/**
 * Parse DD/MM/YYYY, YYYY-MM-DD, Date, or Excel serial number to ISO YYYY-MM-DD.
 */
export function parse3BDateToIso(val: unknown): string {
  if (val === null || val === undefined || val === '') return ''

  if (val instanceof Date && !isNaN(val.getTime())) {
    const yyyy = val.getFullYear()
    const mm = String(val.getMonth() + 1).padStart(2, '0')
    const dd = String(val.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  if (typeof val === 'number' && !isNaN(val)) {
    const utcDays = Math.floor(val - 25569)
    const d = new Date(utcDays * 86400 * 1000)
    if (!isNaN(d.getTime())) {
      const yyyy = d.getUTCFullYear()
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
      const dd = String(d.getUTCDate()).padStart(2, '0')
      return `${yyyy}-${mm}-${dd}`
    }
    return ''
  }

  const str = String(val).trim()
  if (!str || str === '-' || str === '—') return ''

  const isoMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/)
  if (isoMatch) {
    const yyyy = isoMatch[1]
    const mm = String(parseInt(isoMatch[2], 10)).padStart(2, '0')
    const dd = String(parseInt(isoMatch[3], 10)).padStart(2, '0')
    if (isValidCalendarDate(Number(yyyy), Number(mm), Number(dd))) {
      return `${yyyy}-${mm}-${dd}`
    }
    return ''
  }

  const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (dmyMatch) {
    let day = parseInt(dmyMatch[1], 10)
    let month = parseInt(dmyMatch[2], 10)
    const year = parseInt(dmyMatch[3], 10)
    if (month > 12 && day <= 12) {
      const tmp = day
      day = month
      month = tmp
    }
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }
    return ''
  }

  const shortMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/)
  if (shortMatch) {
    let day = parseInt(shortMatch[1], 10)
    let month = parseInt(shortMatch[2], 10)
    const yy = parseInt(shortMatch[3], 10)
    const year = yy <= 35 ? 2000 + yy : 1900 + yy
    if (month > 12 && day <= 12) {
      const tmp = day
      day = month
      month = tmp
    }
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }
    return ''
  }

  const parsed = new Date(str)
  if (!isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear()
    const mm = String(parsed.getMonth() + 1).padStart(2, '0')
    const dd = String(parsed.getDate()).padStart(2, '0')
    return `${yyyy}-${mm}-${dd}`
  }

  return ''
}

export const formatIsoToDDMMYYYY = formatIsoDateToDDMMYYYY
export const getMonthsDiff = getCalendarMonthsDiff

export function validate3BRecord(rec: NormalizedBnba3B, refDate: Date = new Date()): Bnba3BValidationResult {
  return validateBnba3BFull(rec, { refDate })
}

/**
 * Extract 15-column 3B fields from a PenerimaManfaatBnba row, supporting both
 * dedicated DB columns and fallback `__3B__:` JSON packed in `kelas`.
 */
export function normalizeBnba3BFields(row: Partial<PenerimaManfaatBnba>): NormalizedBnba3B {
  let embedded: Record<string, any> = {}
  if (typeof row.kelas === 'string' && row.kelas.startsWith(META_PREFIX)) {
    try {
      embedded = JSON.parse(row.kelas.slice(META_PREFIX.length)) || {}
    } catch {
      embedded = {}
    }
  }

  const subKategori = normalizeSubKategori3B(
    row.sub_kategori || embedded.sub_kategori || row.posisi
  )
  const gender = parseGender3B(row.gender || embedded.gender || row.jenis_kelamin || row.jk)
  const identityCode = cleanNikString(
    row.identity_code || embedded.identity_code || row.nisn_nik || row.nik || ''
  )
  const namaLengkap = String(
    row.nama_lengkap || row.nama_penerima || row.nama || ''
  ).toUpperCase().trim()

  const fallbackOrtu = row.nama_ortu && row.nama_ortu !== '-' ? String(row.nama_ortu).toUpperCase().trim() : ''

  return {
    nama_lengkap: namaLengkap,
    tanggal_lahir: parse3BDateToIso(row.tanggal_lahir),
    gender,
    type: String(row.type || embedded.type || 'nik').toLowerCase(),
    identity_code: identityCode,
    kategori: String(row.kategori || embedded.kategori || 'POS').toUpperCase(),
    sub_kategori: subKategori,
    hpht: subKategori === 'POS - Ibu Hamil'
      ? parse3BDateToIso(row.hpht ?? embedded.hpht)
      : '',
    nama_anak: subKategori === 'POS - Ibu Menyusui'
      ? String(row.nama_anak ?? embedded.nama_anak ?? fallbackOrtu ?? '').toUpperCase().trim()
      : '',
    type_identity_anak: subKategori === 'POS - Ibu Menyusui'
      ? String(row.type_identity_anak ?? embedded.type_identity_anak ?? 'nik').toLowerCase()
      : '',
    identity_code_anak: subKategori === 'POS - Ibu Menyusui'
      ? cleanNikString(row.identity_code_anak ?? embedded.identity_code_anak ?? '')
      : '',
    tanggal_lahir_anak: subKategori === 'POS - Ibu Menyusui'
      ? parse3BDateToIso(row.tanggal_lahir_anak ?? embedded.tanggal_lahir_anak)
      : '',
    nama_ibu: subKategori === 'POS - Balita'
      ? String(row.nama_ibu ?? embedded.nama_ibu ?? fallbackOrtu ?? '').toUpperCase().trim()
      : '',
    type_identity_ibu: subKategori === 'POS - Balita'
      ? String(row.type_identity_ibu ?? embedded.type_identity_ibu ?? 'nik').toLowerCase()
      : '',
    identity_code_ibu: subKategori === 'POS - Balita'
      ? cleanNikString(row.identity_code_ibu ?? embedded.identity_code_ibu ?? '')
      : '',
  }
}

export function buildBnba3BPayloads(kelompokId: string, rec: NormalizedBnba3B) {
  const safeSubKat: SubKategori3B =
    rec.sub_kategori === 'POS - Ibu Hamil' || rec.sub_kategori === 'POS - Ibu Menyusui' || rec.sub_kategori === 'POS - Balita'
      ? rec.sub_kategori
      : 'POS - Balita'
  const safeGender: 'L' | 'P' = rec.gender === 'P' ? 'P' : 'L'
  const posisi = subKategoriToPosisi(safeSubKat)
  const namaOrtuMirror =
    safeSubKat === 'POS - Balita'
      ? (rec.nama_ibu || '-')
      : safeSubKat === 'POS - Ibu Menyusui'
      ? (rec.nama_anak || '-')
      : '-'

  const fullPayload = {
    kelompok_id: kelompokId,
    nisn_nik: rec.identity_code ?? '',
    nama_lengkap: String(rec.nama_lengkap ?? '').toUpperCase().trim(),
    tanggal_lahir: rec.tanggal_lahir || '2020-01-01',
    jenis_kelamin: safeGender,
    nama_ortu: namaOrtuMirror,
    posisi,
    kelas: '-',
    gender: safeGender,
    type: rec.type || 'nik',
    identity_code: rec.identity_code ?? '',
    kategori: rec.kategori || 'POS',
    sub_kategori: safeSubKat,
    hpht: safeSubKat === 'POS - Ibu Hamil' && rec.hpht ? rec.hpht : null,
    nama_anak: safeSubKat === 'POS - Ibu Menyusui' && rec.nama_anak ? rec.nama_anak.toUpperCase().trim() : null,
    type_identity_anak: safeSubKat === 'POS - Ibu Menyusui' ? (rec.type_identity_anak || 'nik') : null,
    identity_code_anak: safeSubKat === 'POS - Ibu Menyusui' && rec.identity_code_anak ? rec.identity_code_anak : null,
    tanggal_lahir_anak: safeSubKat === 'POS - Ibu Menyusui' && rec.tanggal_lahir_anak ? rec.tanggal_lahir_anak : null,
    nama_ibu: safeSubKat === 'POS - Balita' && rec.nama_ibu ? rec.nama_ibu.toUpperCase().trim() : null,
    type_identity_ibu: safeSubKat === 'POS - Balita' ? (rec.type_identity_ibu || 'nik') : null,
    identity_code_ibu: safeSubKat === 'POS - Balita' && rec.identity_code_ibu ? rec.identity_code_ibu : null,
  }

  const metaCompact: Record<string, string> = {
    sub_kategori: safeSubKat,
    kategori: rec.kategori || 'POS',
    type: rec.type || 'nik',
  }
  if (safeSubKat === 'POS - Ibu Hamil' && rec.hpht) {
    metaCompact.hpht = rec.hpht
  } else if (safeSubKat === 'POS - Ibu Menyusui') {
    if (rec.nama_anak) metaCompact.nama_anak = rec.nama_anak.toUpperCase().trim()
    if (rec.type_identity_anak) metaCompact.type_identity_anak = rec.type_identity_anak
    if (rec.identity_code_anak) metaCompact.identity_code_anak = rec.identity_code_anak
    if (rec.tanggal_lahir_anak) metaCompact.tanggal_lahir_anak = rec.tanggal_lahir_anak
  } else if (safeSubKat === 'POS - Balita') {
    if (rec.nama_ibu) metaCompact.nama_ibu = rec.nama_ibu.toUpperCase().trim()
    if (rec.type_identity_ibu) metaCompact.type_identity_ibu = rec.type_identity_ibu
    if (rec.identity_code_ibu) metaCompact.identity_code_ibu = rec.identity_code_ibu
  }

  const fallbackPayload = {
    kelompok_id: kelompokId,
    nisn_nik: rec.identity_code ?? '',
    nama_lengkap: String(rec.nama_lengkap ?? '').toUpperCase().trim(),
    tanggal_lahir: rec.tanggal_lahir || '2020-01-01',
    jenis_kelamin: safeGender,
    nama_ortu: namaOrtuMirror,
    posisi,
    kelas: `${META_PREFIX}${JSON.stringify(metaCompact)}`,
  }

  return { fullPayload, fallbackPayload }
}

function formatMonthsAgoDDMMYYYY(monthsAgo: number): string {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, Math.min(now.getDate(), 28))
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const yyyy = d.getFullYear()
  return `${dd}/${mm}/${yyyy}`
}

const TEMPLATE_EXAMPLE_NAMES = new Set(['SITI AMINAH', 'DEWI LESTARI', 'AHMAD ZAINUDDIN'])
const TEMPLATE_EXAMPLE_NIKS = new Set(['3514015506950001', '3514016003970002', '3514011205240004'])

/**
 * Generate & download official 15-column `Template_BNBA_3B.xlsx` using ExcelJS.
 */
export async function downloadTemplateBnba3B(groupName?: string) {
  const wb = new ExcelJS.Workbook()
  wb.creator = 'SPPG Pasuruan BGN'
  wb.created = new Date()

  const ws = wb.addWorksheet('Template BNBA 3B', {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 2 }],
  })

  const colWidths = [26, 16, 10, 10, 20, 12, 22, 16, 24, 18, 20, 18, 24, 18, 20]
  ws.columns = BNBA_3B_HEADERS.map((h, i) => ({
    header: h,
    key: h,
    width: colWidths[i] || 18,
  }))

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  }

  // Row 1: Dark Blue #1e3a8a Header with white bold text
  const headerRow = ws.getRow(1)
  headerRow.height = 26
  BNBA_3B_HEADERS.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1)
    cell.value = h
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    }
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = thinBorder
  })

  // Row 2: Yellow #fef08a Instruction Row with small black wrap-text
  const instructionTexts = [
    'WAJIB HURUF KAPITAL sesuai KTP/KK',
    'Format DD/MM/YYYY. Balita: usia 6–59 bln | Anak Ibu Menyusui: usia 0–24 bln (maks. 2 tahun)',
    'L atau P',
    'Default: nik',
    'WAJIB 16 digit NIK resmi',
    'Default: POS',
    'Pilih: POS - Ibu Hamil / POS - Ibu Menyusui / POS - Balita',
    'WAJIB Ibu Hamil (DD/MM/YYYY). Maks. 11 bln ke belakang, tidak melebihi hari ini',
    'WAJIB Ibu Menyusui (HURUF KAPITAL)',
    'Default: nik (Ibu Menyusui)',
    'WAJIB 16 digit NIK anak (Ibu Menyusui)',
    'WAJIB Ibu Menyusui (DD/MM/YYYY). Balita: usia 6–59 bln | Anak Ibu Menyusui: usia 0–24 bln (maks. 2 tahun)',
    'WAJIB Balita (HURUF KAPITAL)',
    'Default: nik (Balita)',
    'WAJIB 16 digit NIK ibu (Balita)',
  ]

  const instrRow = ws.getRow(2)
  instrRow.height = 48
  instructionTexts.forEach((txt, idx) => {
    const cell = instrRow.getCell(idx + 1)
    cell.value = txt
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFEF08A' },
    }
    cell.font = {
      name: 'Calibri',
      size: 9,
      bold: false,
      color: { argb: 'FF0F172A' },
    }
    cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true }
    cell.border = thinBorder
  })

  // Rows 3, 4, 5: Examples with #e2e8f0 gray inactive cells
  const exampleRows: Array<{ values: string[]; grayCols: number[] }> = [
    {
      // Baris 3: POS - Ibu Hamil (Cols I-O = 9..15 gray)
      values: [
        'SITI AMINAH',
        '15/06/1995',
        'P',
        'nik',
        '3514015506950001',
        'POS',
        'POS - Ibu Hamil',
        formatMonthsAgoDDMMYYYY(4),
        '', '', '', '', '', '', '',
      ],
      grayCols: [9, 10, 11, 12, 13, 14, 15],
    },
    {
      // Baris 4: POS - Ibu Menyusui (Col H = 8, Cols M-O = 13..15 gray)
      values: [
        'DEWI LESTARI',
        '20/03/1997',
        'P',
        'nik',
        '3514016003970002',
        'POS',
        'POS - Ibu Menyusui',
        '',
        'MUHAMMAD RAYYAN',
        'nik',
        '3514011001250003',
        formatMonthsAgoDDMMYYYY(10),
        '', '', '',
      ],
      grayCols: [8, 13, 14, 15],
    },
    {
      // Baris 5: POS - Balita (Cols H-L = 8..12 gray)
      values: [
        'AHMAD ZAINUDDIN',
        formatMonthsAgoDDMMYYYY(24),
        'L',
        'nik',
        '3514011205240004',
        'POS',
        'POS - Balita',
        '', '', '', '', '',
        'NURUL HIDAYAH',
        'nik',
        '3514014809940005',
      ],
      grayCols: [8, 9, 10, 11, 12],
    },
  ]

  exampleRows.forEach((ex, rowOffset) => {
    const r = ws.getRow(3 + rowOffset)
    r.height = 22
    const graySet = new Set(ex.grayCols)
    ex.values.forEach((val, colIdx) => {
      const colNum = colIdx + 1
      const cell = r.getCell(colNum)
      cell.value = val
      cell.numFmt = '@'
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } }
      cell.alignment = { vertical: 'middle', horizontal: colNum === 3 || colNum === 4 || colNum === 6 ? 'center' : 'left' }
      cell.border = thinBorder
      if (graySet.has(colNum)) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE2E8F0' },
        }
      }
    })
  })

  // Apply text format '@' on NIK & date columns for rows 3..500 so Excel preserves leading zeros & DD/MM/YYYY
  for (let rowIdx = 3; rowIdx <= 500; rowIdx++) {
    const row = ws.getRow(rowIdx)
    ;[2, 5, 8, 11, 12, 15].forEach(c => {
      row.getCell(c).numFmt = '@'
    })

    // Data Validations
    row.getCell(3).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"L,P"'],
    }
    row.getCell(4).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"nik"'],
    }
    row.getCell(6).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"POS"'],
    }
    row.getCell(7).dataValidation = {
      type: 'list',
      allowBlank: false,
      formulae: ['"POS - Ibu Hamil,POS - Ibu Menyusui,POS - Balita"'],
    }
    row.getCell(10).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"nik"'],
    }
    row.getCell(14).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"nik"'],
    }
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const suffix = groupName ? `_${groupName.replace(/[^a-zA-Z0-9_-]/g, '_')}` : ''
  link.download = suffix ? `Template_BNBA_3B${suffix}.xlsx` : 'Template_BNBA_3B.xlsx'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export const CATEGORY_3B_ORDER: Record<string, number> = {
  'POS - Balita': 1,
  'POS - Ibu Menyusui': 2,
  'POS - Ibu Hamil': 3,
}

export function sortBnba3BExportItems<
  T extends { sub_kategori?: string | null; nama_lengkap?: string | null }
>(a: T, b: T): number {
  const catA = CATEGORY_3B_ORDER[String(a?.sub_kategori || '').trim()] ?? 99
  const catB = CATEGORY_3B_ORDER[String(b?.sub_kategori || '').trim()] ?? 99
  if (catA !== catB) return catA - catB

  const nameA = String(a?.nama_lengkap || '').trim()
  const nameB = String(b?.nama_lengkap || '').trim()
  if (!nameA && !nameB) return 0
  if (!nameA) return 1
  if (!nameB) return -1
  return nameA.localeCompare(nameB, 'id', { sensitivity: 'base' })
}

/**
 * Export 3B BNBA records to Excel using the exact 15-column template format.
 * Sorted strictly by category order (POS - Balita, POS - Ibu Menyusui, POS - Ibu Hamil)
 * and alphabetically A-Z by nama_lengkap, with AutoFilter on A1:O1.
 */
export async function exportBnba3BExcel(records: PenerimaManfaatBnba[], groupName: string) {
  const wb = new ExcelJS.Workbook()
  const ws = wb.addWorksheet('BNBA 3B', {
    views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }],
  })

  const colWidths = [26, 16, 10, 10, 20, 12, 22, 16, 24, 18, 20, 18, 24, 18, 20]
  ws.columns = BNBA_3B_HEADERS.map((h, i) => ({
    header: h,
    key: h,
    width: colWidths[i] || 18,
  }))

  const thinBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  }

  const headerRow = ws.getRow(1)
  headerRow.height = 24
  BNBA_3B_HEADERS.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1)
    cell.value = h
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = thinBorder
  })

  ws.autoFilter = 'A1:O1'

  const sortedNormalized = records
    .map((rec) => normalizeBnba3BFields(rec))
    .sort(sortBnba3BExportItems)

  sortedNormalized.forEach((n, idx) => {
    const row = ws.getRow(idx + 2)
    row.height = 20

    const graySet = new Set<number>(
      n.sub_kategori === 'POS - Ibu Hamil'
        ? [9, 10, 11, 12, 13, 14, 15]
        : n.sub_kategori === 'POS - Ibu Menyusui'
        ? [8, 13, 14, 15]
        : [8, 9, 10, 11, 12]
    )

    const values = [
      n.nama_lengkap,
      n.tanggal_lahir ? formatIsoToDDMMYYYY(n.tanggal_lahir) : '',
      n.gender,
      n.type,
      n.identity_code,
      n.kategori,
      n.sub_kategori,
      n.hpht ? formatIsoToDDMMYYYY(n.hpht) : '',
      n.nama_anak,
      n.type_identity_anak,
      n.identity_code_anak,
      n.tanggal_lahir_anak ? formatIsoToDDMMYYYY(n.tanggal_lahir_anak) : '',
      n.nama_ibu,
      n.type_identity_ibu,
      n.identity_code_ibu,
    ]

    values.forEach((v, cIdx) => {
      const colNum = cIdx + 1
      const cell = row.getCell(colNum)
      const isGray = graySet.has(colNum)
      cell.value = isGray ? '' : v
      cell.numFmt = '@'
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } }
      cell.border = thinBorder
      if (isGray) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } }
      }
    })
  })

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const cleanGroup = groupName.replace(/[^a-zA-Z0-9_-]/g, '_')
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  link.download = `BNBA_3B_${cleanGroup}_${dateStr}.xlsx`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

/**
 * Parse uploaded 15-column 3B Excel/CSV file, skipping header (row 1),
 * yellow instruction row (row 2), and unchanged template example rows.
 */
export async function parse3BExcelFile(
  file: File,
  selectedKelompokId: string,
  globalNikMap?: Map<string, GlobalNikRecordInfo[]>
): Promise<Parsed3BImportResult> {
  const arrayBuffer = await file.arrayBuffer()
  const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: false })
  const wsName = wb.SheetNames[0]
  const sheet = wb.Sheets[wsName]

  const rowsArray: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: '',
  })

  if (!rowsArray || rowsArray.length === 0) {
    return { rows: [], totalRows: 0, validCount: 0, invalidCount: 0, skippedExampleCount: 0 }
  }

  // Locate header row (normally row index 0)
  let headerIdx = 0
  for (let i = 0; i < Math.min(5, rowsArray.length); i++) {
    const joined = (rowsArray[i] || []).map(c => String(c || '').toLowerCase()).join(' ')
    if (joined.includes('nama_lengkap') || joined.includes('identity_code') || joined.includes('sub_kategori')) {
      headerIdx = i
      break
    }
  }

  const headerRow = (rowsArray[headerIdx] || []).map(c => String(c || '').trim().toLowerCase())
  const colIndex = (names: string | string[], fallbackIdx: number): number => {
    const candidates = Array.isArray(names) ? names : [names]
    for (const name of candidates) {
      const found = headerRow.findIndex(h => h === name || h.replace(/\s+/g, '_') === name)
      if (found >= 0) return found
    }
    return fallbackIdx
  }

  const idxNama = colIndex('nama_lengkap', 0)
  const idxTgl = colIndex('tanggal_lahir', 1)
  const idxGender = colIndex('gender', 2)
  const idxType = colIndex(['type', 'jenis_identitas'], 3)
  const idxNik = colIndex('identity_code', 4)
  const idxKategori = colIndex('kategori', 5)
  const idxSubKat = colIndex('sub_kategori', 6)
  const idxHpht = colIndex('hpht', 7)
  const idxNamaAnak = colIndex('nama_anak', 8)
  const idxTypeAnak = colIndex(['type_identity_anak', 'jenis_identitas_anak'], 9)
  const idxNikAnak = colIndex(['identity_code_anak', 'nik_anak'], 10)
  const idxTglAnak = colIndex(['tanggal_lahir_anak', 'tgl_lahir_anak'], 11)
  const idxNamaIbu = colIndex('nama_ibu', 12)
  const idxTypeIbu = colIndex(['type_identity_ibu', 'jenis_identitas_ibu'], 13)
  const idxNikIbu = colIndex(['identity_code_ibu', 'nik_ibu'], 14)

  const parsedRows: Parsed3BImportRow[] = []
  let skippedExampleCount = 0
  const seenExcelNiks = new Map<string, number>()

  for (let r = headerIdx + 1; r < rowsArray.length; r++) {
    const row = rowsArray[r] || []
    const hasAnyValue = row.some(cell => String(cell ?? '').trim() !== '')
    if (!hasAnyValue) continue

    const firstCell = String(row[idxNama] ?? '').trim().toUpperCase()
    const secondCell = String(row[idxTgl] ?? '').trim().toUpperCase()

    // Skip yellow instruction row (row 2)
    if (
      firstCell.includes('WAJIB HURUF KAPITAL') ||
      secondCell.includes('FORMAT DD/MM/YYYY') ||
      String(row[idxNik] ?? '').toUpperCase().includes('WAJIB 16 DIGIT')
    ) {
      continue
    }

    const rawNikStr = String(row[idxNik] ?? '').trim()
    const cleanedNikForExample = cleanNikString(rawNikStr)

    // Skip unchanged template example rows (rows 3, 4, 5)
    if (TEMPLATE_EXAMPLE_NAMES.has(firstCell) && TEMPLATE_EXAMPLE_NIKS.has(cleanedNikForExample)) {
      skippedExampleCount++
      continue
    }

    const subKategori = normalizeSubKategoriStrict3B(String(row[idxSubKat] ?? ''))
    const strictGender = parseGenderStrict3B(row[idxGender])
    const tanggalLahir = parse3BDateToIso(row[idxTgl])

    const rawAnakNikStr = subKategori === 'POS - Ibu Menyusui' ? String(row[idxNikAnak] ?? '').trim() : ''
    const rawIbuNikStr = subKategori === 'POS - Balita' ? String(row[idxNikIbu] ?? '').trim() : ''

    const normalizedForValidation: NormalizedBnba3B = {
      nama_lengkap: firstCell,
      tanggal_lahir: tanggalLahir,
      gender: strictGender,
      type: String(row[idxType] || 'nik').trim().toLowerCase() || 'nik',
      identity_code: rawNikStr,
      kategori: String(row[idxKategori] || 'POS').trim().toUpperCase() || 'POS',
      sub_kategori: subKategori,
      hpht: subKategori === 'POS - Ibu Hamil' ? parse3BDateToIso(row[idxHpht]) : '',
      nama_anak: subKategori === 'POS - Ibu Menyusui' ? String(row[idxNamaAnak] ?? '').toUpperCase().trim() : '',
      type_identity_anak: subKategori === 'POS - Ibu Menyusui' ? (String(row[idxTypeAnak] || 'nik').trim().toLowerCase() || 'nik') : '',
      identity_code_anak: rawAnakNikStr,
      tanggal_lahir_anak: subKategori === 'POS - Ibu Menyusui' ? parse3BDateToIso(row[idxTglAnak]) : '',
      nama_ibu: subKategori === 'POS - Balita' ? String(row[idxNamaIbu] ?? '').toUpperCase().trim() : '',
      type_identity_ibu: subKategori === 'POS - Balita' ? (String(row[idxTypeIbu] || 'nik').trim().toLowerCase() || 'nik') : '',
      identity_code_ibu: rawIbuNikStr,
    }

    const excelRowNum = r + 1
    let internalDupRow: number | null = null
    if (/^\d{16}$/.test(rawNikStr)) {
      if (seenExcelNiks.has(rawNikStr)) {
        internalDupRow = seenExcelNiks.get(rawNikStr)!
      } else {
        seenExcelNiks.set(rawNikStr, excelRowNum)
      }
    }

    const dbMatches = globalNikMap && /^\d{16}$/.test(rawNikStr) ? globalNikMap.get(rawNikStr) : undefined
    const dbDupMatch = dbMatches && dbMatches.length > 0
      ? { ...dbMatches[0], message: formatDuplicateMessage(dbMatches[0]) }
      : null

    const validation = validateBnba3BFull(normalizedForValidation, {
      duplicateMatch: dbDupMatch,
      internalDuplicateRow: internalDupRow,
    })

    const { fullPayload } = buildBnba3BPayloads(selectedKelompokId, normalizedForValidation)

    const item: PenerimaManfaatBnba = {
      id: `bnba-3b-${Date.now()}-${r}`,
      ...fullPayload,
      created_at: new Date().toISOString(),
    }

    parsedRows.push({
      item,
      normalized: normalizedForValidation,
      validation,
      rowNumber: excelRowNum,
    })
  }

  const validCount = parsedRows.filter(p => p.validation.isValid).length
  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validCount,
    invalidCount: parsedRows.length - validCount,
    skippedExampleCount,
  }
}

/**
 * Re-run full Pre-Save Validation Guard (including internal duplicate check & DB duplicate check)
 * across all rows whenever a cell is edited inline or a row is deleted.
 */
export function recomputeImport3BAudit(
  rows: Parsed3BImportRow[],
  selectedKelompokId: string,
  globalNikMap?: Map<string, GlobalNikRecordInfo[]>,
  skippedExampleCount = 0
): Parsed3BImportResult {
  const seenNiks = new Map<string, number>()

  const updatedRows: Parsed3BImportRow[] = rows.map((row, idx) => {
    const rowNum = row.rowNumber || idx + 1
    const rawNik = String(row.normalized.identity_code ?? '').trim()

    let internalDupRow: number | null = null
    if (/^\d{16}$/.test(rawNik)) {
      if (seenNiks.has(rawNik)) {
        internalDupRow = seenNiks.get(rawNik)!
      } else {
        seenNiks.set(rawNik, rowNum)
      }
    }

    const dbMatches = globalNikMap && /^\d{16}$/.test(rawNik) ? globalNikMap.get(rawNik) : undefined
    const dbDupMatch = dbMatches && dbMatches.length > 0
      ? { ...dbMatches[0], message: formatDuplicateMessage(dbMatches[0]) }
      : null

    const validation = validateBnba3BFull(row.normalized, {
      duplicateMatch: dbDupMatch,
      internalDuplicateRow: internalDupRow,
    })

    const { fullPayload } = buildBnba3BPayloads(selectedKelompokId, row.normalized)
    return {
      ...row,
      rowNumber: rowNum,
      item: {
        ...row.item,
        ...fullPayload,
      },
      validation,
    }
  })

  const validCount = updatedRows.filter(r => r.validation.isValid).length
  return {
    rows: updatedRows,
    totalRows: updatedRows.length,
    validCount,
    invalidCount: updatedRows.length - validCount,
    skippedExampleCount,
  }
}
