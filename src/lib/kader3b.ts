import * as XLSX from 'xlsx'
import {
  parse3BDateToIso,
  normalizeSubKategoriStrict3B,
  sortBnba3BExportItems,
  type SubKategori3B
} from './bnba3b'
import {
  validateBnba3BFull,
  formatIsoDateToDDMMYYYY,
  type Bnba3BValidationResult
} from './bnba3bValidator'

export type KaderSubKategoriKey = SubKategori3B
export type KaderTabKey = KaderSubKategoriKey | 'ALL_3B'

export interface KaderDraftRow {
  id: string
  nama_lengkap: string
  tanggal_lahir: string // YYYY-MM-DD
  gender: 'L' | 'P' | ''
  type: string
  identity_code: string
  hpht: string // YYYY-MM-DD
  nama_anak: string
  type_identity_anak: string
  identity_code_anak: string
  tanggal_lahir_anak: string // YYYY-MM-DD
  nama_ibu: string
  type_identity_ibu: string
  identity_code_ibu: string
  status_master?: 'draft' | 'synced'
  master_synced_at?: string | null
}

export type KaderThreeBuckets = Record<KaderSubKategoriKey, KaderDraftRow[]>

export interface ValidatedKaderRow {
  row: KaderDraftRow
  rowNumber: number
  subKat: KaderSubKategoriKey
  validation: Bnba3BValidationResult
}

export const MASTER_EXPORT_HEADERS = [
  'nama_lengkap',
  'tanggal_lahir',
  'gender',
  'type',
  'identity_code',
  'kategori',
  'sub_kategori',
  'hpht',
  'nama_ibu',
  'jenis_identitas_ibu',
  'nik_ibu',
  'nama_anak',
  'jenis_identitas_anak',
  'nik_anak',
  'tgl_lahir_anak'
] as const

export const IDENTITY_TYPE_OPTIONS = [
  { value: 'nik', label: 'NIK' },
  { value: 'kia', label: 'KIA' },
  { value: 'kk', label: 'KK' },
  { value: 'lainnya', label: 'Lainnya' }
] as const

export const OFFICIAL_POSYANDU_OPTIONS = [
  'POSYANDU MADUREJO',
  'POSYANDU KAUMAN',
  'POSYANDU MULYOREJO',
  'POSYANDU KIDULDALEM',
  'POSYANDU SIDOMULYO'
] as const

export const ALL_SUB_KATEGORI_KEYS: readonly KaderSubKategoriKey[] = [
  'POS - Ibu Hamil',
  'POS - Ibu Menyusui',
  'POS - Balita'
] as const

export function getDraftStorageKey(posyanduName: string, subKat: KaderSubKategoriKey): string {
  const cleanPos = String(posyanduName || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
  const cleanSub = subKat.toLowerCase().replace(/[^a-z0-9]+/g, '_')
  return `sppg_kader3b_draft_v1::${cleanPos}::${cleanSub}`
}

export function createEmptyKaderRow(subKat: KaderSubKategoriKey): KaderDraftRow {
  const isBumil = subKat === 'POS - Ibu Hamil'
  const isBusui = subKat === 'POS - Ibu Menyusui'
  const isBalita = subKat === 'POS - Balita'

  return {
    id:
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `kader-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nama_lengkap: '',
    tanggal_lahir: '',
    gender: isBumil || isBusui ? 'P' : '',
    type: 'nik',
    identity_code: '',
    hpht: '',
    nama_anak: '',
    type_identity_anak: isBusui ? 'nik' : '',
    identity_code_anak: '',
    tanggal_lahir_anak: '',
    nama_ibu: '',
    type_identity_ibu: isBalita ? 'nik' : '',
    identity_code_ibu: ''
  }
}

export function convertRowSubKategori(
  row: KaderDraftRow,
  targetSubKat: KaderSubKategoriKey
): KaderDraftRow {
  if (targetSubKat === 'POS - Ibu Hamil') {
    return {
      ...row,
      gender: row.gender || 'P',
      nama_anak: '',
      type_identity_anak: '',
      identity_code_anak: '',
      tanggal_lahir_anak: '',
      nama_ibu: '',
      type_identity_ibu: '',
      identity_code_ibu: ''
    }
  }
  if (targetSubKat === 'POS - Ibu Menyusui') {
    return {
      ...row,
      gender: row.gender || 'P',
      hpht: '',
      type_identity_anak: row.type_identity_anak || 'nik',
      nama_ibu: '',
      type_identity_ibu: '',
      identity_code_ibu: ''
    }
  }
  return {
    ...row,
    hpht: '',
    nama_anak: '',
    type_identity_anak: '',
    identity_code_anak: '',
    tanggal_lahir_anak: '',
    type_identity_ibu: row.type_identity_ibu || 'nik'
  }
}

export function validateSingleKaderRow(
  row: KaderDraftRow,
  rowNumber: number,
  subKat: KaderSubKategoriKey,
  internalDuplicateRow: number | null,
  refDate: Date = new Date()
): ValidatedKaderRow {
  const baseValidation = validateBnba3BFull(
    {
      nama_lengkap: row.nama_lengkap,
      tanggal_lahir: row.tanggal_lahir,
      gender: row.gender,
      type: row.type || 'nik',
      identity_code: row.identity_code,
      kategori: 'POS',
      sub_kategori: subKat,
      hpht: subKat === 'POS - Ibu Hamil' ? row.hpht : '',
      nama_anak: subKat === 'POS - Ibu Menyusui' ? row.nama_anak : '',
      type_identity_anak: subKat === 'POS - Ibu Menyusui' ? (row.type_identity_anak || 'nik') : '',
      identity_code_anak: subKat === 'POS - Ibu Menyusui' ? row.identity_code_anak : '',
      tanggal_lahir_anak: subKat === 'POS - Ibu Menyusui' ? row.tanggal_lahir_anak : '',
      nama_ibu: subKat === 'POS - Balita' ? row.nama_ibu : '',
      type_identity_ibu: subKat === 'POS - Balita' ? (row.type_identity_ibu || 'nik') : '',
      identity_code_ibu: subKat === 'POS - Balita' ? row.identity_code_ibu : ''
    },
    { internalDuplicateRow, refDate }
  )

  return {
    row,
    rowNumber,
    subKat,
    validation: baseValidation
  }
}

const rowValidationWeakCache = new WeakMap<
  KaderDraftRow,
  Map<string, ValidatedKaderRow>
>()

export function validateKaderRows(
  rows: KaderDraftRow[],
  subKat: KaderSubKategoriKey,
  refDate: Date = new Date()
): ValidatedKaderRow[] {
  const seenNiks = new Map<string, number>()
  const dayKey = `${refDate.getFullYear()}-${refDate.getMonth()}-${refDate.getDate()}`

  return rows.map((row, idx) => {
    const rowNumber = idx + 1
    const rawNik = String(row.identity_code || '').trim()

    let internalDuplicateRow: number | null = null
    if (/^\d{16}$/.test(rawNik)) {
      if (seenNiks.has(rawNik)) {
        internalDuplicateRow = seenNiks.get(rawNik)!
      } else {
        seenNiks.set(rawNik, rowNumber)
      }
    }

    const cacheKey = `${dayKey}|${subKat}|${rowNumber}|${internalDuplicateRow ?? 'ok'}`
    let byKey = rowValidationWeakCache.get(row)
    if (byKey) {
      const hit = byKey.get(cacheKey)
      if (hit) return hit
    } else {
      byKey = new Map<string, ValidatedKaderRow>()
      rowValidationWeakCache.set(row, byKey)
    }

    const computed = validateSingleKaderRow(row, rowNumber, subKat, internalDuplicateRow, refDate)
    byKey.set(cacheKey, computed)
    return computed
  })
}

/**
 * Sort Kader 3B rows alphabetically A–Z by `nama_lengkap` (`localeCompare('id', { sensitivity: 'base' })`).
 * Blank/unnamed rows are placed cleanly at the bottom.
 */
export function compareKaderByNamaAZ(a: KaderDraftRow, b: KaderDraftRow): number {
  const aName = String(a?.nama_lengkap || '').trim()
  const bName = String(b?.nama_lengkap || '').trim()
  if (!aName && !bName) return 0
  if (!aName) return 1
  if (!bName) return -1
  return aName.localeCompare(bName, 'id', { sensitivity: 'base' })
}

/**
 * Combined cross-category validation across Ibu Hamil + Ibu Menyusui + Balita buckets.
 * Sorts entries alphabetically A–Z by nama_lengkap and assigns sequential #1..N numbers.
 * Catches duplicate NIK both within a category and across categories.
 */
export function validateAll3BBuckets(
  buckets: KaderThreeBuckets,
  refDate: Date = new Date()
): {
  combined: ValidatedKaderRow[]
  bySubKat: Record<KaderSubKategoriKey, ValidatedKaderRow[]>
} {
  const seenNiks = new Map<string, number>()
  const dayKey = `${refDate.getFullYear()}-${refDate.getMonth()}-${refDate.getDate()}`

  const bySubKat: Record<KaderSubKategoriKey, ValidatedKaderRow[]> = {
    'POS - Ibu Hamil': [],
    'POS - Ibu Menyusui': [],
    'POS - Balita': []
  }
  const combined: ValidatedKaderRow[] = []

  const allEntries: Array<{ row: KaderDraftRow; subKat: KaderSubKategoriKey }> = []
  for (const subKat of ALL_SUB_KATEGORI_KEYS) {
    for (const row of buckets[subKat] || []) {
      allEntries.push({ row, subKat })
    }
  }
  allEntries.sort((a, b) => compareKaderByNamaAZ(a.row, b.row))

  let runningRowNumber = 0
  for (const { row, subKat } of allEntries) {
    runningRowNumber += 1
    const rawNik = String(row.identity_code || '').trim()
    let dupRow: number | null = null
    if (/^\d{16}$/.test(rawNik)) {
      if (seenNiks.has(rawNik)) {
        dupRow = seenNiks.get(rawNik)!
      } else {
        seenNiks.set(rawNik, runningRowNumber)
      }
    }

    const cacheKey = `${dayKey}|ALL|${subKat}|${runningRowNumber}|${dupRow ?? 'ok'}`
    let byKey = rowValidationWeakCache.get(row)
    let computed: ValidatedKaderRow | undefined = byKey?.get(cacheKey)
    if (!computed) {
      computed = validateSingleKaderRow(row, runningRowNumber, subKat, dupRow, refDate)
      if (!byKey) {
        byKey = new Map<string, ValidatedKaderRow>()
        rowValidationWeakCache.set(row, byKey)
      }
      byKey.set(cacheKey, computed)
    }

    combined.push(computed)
    const subIdx = bySubKat[subKat].length + 1
    bySubKat[subKat].push({
      ...computed,
      rowNumber: subIdx
    })
  }

  return { combined, bySubKat }
}

function cleanHeaderKey(raw: unknown): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function parseGenderFlexible(raw: unknown, fallback: 'L' | 'P' | ''): 'L' | 'P' | '' {
  const s = String(raw || '').trim().toUpperCase()
  if (!s) return fallback
  if (s === 'P' || s.startsWith('PEREMPUAN') || s.startsWith('WANITA') || s === 'F') return 'P'
  if (s === 'L' || s.startsWith('LAKI') || s.startsWith('PRIA') || s === 'M') return 'L'
  return ''
}

function parseIdTypeFlexible(raw: unknown): string {
  const s = String(raw || '').trim().toLowerCase()
  if (!s) return 'nik'
  if (s.includes('kia')) return 'kia'
  if (s.includes('kk')) return 'kk'
  if (s.includes('nik') || s.includes('ktp')) return 'nik'
  return s
}

/**
 * Smart raw Excel / CSV importer for kader spreadsheets.
 * In single sub-kategori mode maps all rows to activeSubKat;
 * in 'ALL_3B' mode routes each row to its sub_kategori column bucket.
 */
export async function parseRawKaderExcelFile(
  file: File,
  activeTab: KaderTabKey
): Promise<{
  rowsBySubKat: KaderThreeBuckets
  totalCount: number
  skippedInstructionRows: number
}> {
  const arrayBuffer = await file.arrayBuffer()
  const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: false })
  const wsName = wb.SheetNames[0]
  const sheet = wb.Sheets[wsName]

  const rowsArray: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: ''
  })

  const emptyBuckets: KaderThreeBuckets = {
    'POS - Ibu Hamil': [],
    'POS - Ibu Menyusui': [],
    'POS - Balita': []
  }

  if (!rowsArray || rowsArray.length === 0) {
    return { rowsBySubKat: emptyBuckets, totalCount: 0, skippedInstructionRows: 0 }
  }

  let headerIdx = 0
  for (let i = 0; i < Math.min(8, rowsArray.length); i++) {
    const cleaned = (rowsArray[i] || []).map(cleanHeaderKey)
    const hasNama = cleaned.some(
      (c) =>
        c === 'nama' ||
        c.includes('namalengkap') ||
        c.includes('namapenerima') ||
        c.includes('namawarga')
    )
    const hasNik = cleaned.some(
      (c) => c.includes('nik') || c.includes('identitycode') || c.includes('noktp')
    )
    if (hasNama || hasNik) {
      headerIdx = i
      break
    }
  }

  const headerCells = (rowsArray[headerIdx] || []).map(cleanHeaderKey)

  const findCol = (
    exactKeys: string[],
    includesKeys: string[],
    excludeKeys: string[] = []
  ): number => {
    for (const k of exactKeys) {
      const idx = headerCells.findIndex((h) => h === k)
      if (idx >= 0) return idx
    }
    for (const k of includesKeys) {
      const idx = headerCells.findIndex(
        (h) => h.includes(k) && !excludeKeys.some((ex) => h.includes(ex))
      )
      if (idx >= 0) return idx
    }
    return -1
  }

  const colNama = findCol(
    ['namalengkap', 'nama', 'namapenerima', 'namabalita', 'namabumil', 'namabusui'],
    ['namalengkap', 'nama'],
    ['anak', 'ibu', 'ortu', 'wali', 'posyandu', 'dusun', 'jenis']
  )
  const colTgl = findCol(
    ['tanggallahir', 'tgllahir', 'ttl'],
    ['tanggallahir', 'tgllahir', 'lahir'],
    ['anak', 'hpht']
  )
  const colGender = findCol(['gender', 'jk', 'jeniskelamin'], ['gender', 'kelamin'])
  const colType = findCol(
    ['type', 'jenisidentitas'],
    ['jenisidentitas', 'type'],
    ['anak', 'ibu']
  )
  const colNik = findCol(
    ['identitycode', 'nik', 'noktp'],
    ['identitycode', 'nik'],
    ['anak', 'ibu']
  )
  const colSubKat = findCol(['subkategori', 'sasaran'], ['subkategori'])
  const colHpht = findCol(['hpht'], ['hpht', 'haidterakhir'])

  const colNamaAnak = findCol(['namaanak'], ['namaanak'])
  const colTypeAnak = findCol(
    ['typeidentityanak', 'jenisidentitasanak'],
    ['identitasanak', 'typeidentityanak']
  )
  const colNikAnak = findCol(['identitycodeanak', 'nikanak'], ['nikanak', 'identitycodeanak'])
  const colTglAnak = findCol(['tanggallahiranak', 'tgllahiranak'], ['lahiranak'])

  const colNamaIbu = findCol(['namaibu', 'namaortu'], ['namaibu', 'ibukandung'])
  const colTypeIbu = findCol(
    ['typeidentityibu', 'jenisidentitasibu'],
    ['identitasibu', 'typeidentityibu']
  )
  const colNikIbu = findCol(['identitycodeibu', 'nikibu'], ['nikibu', 'identitycodeibu'])

  let totalCount = 0
  let skippedInstructionRows = 0

  for (let r = headerIdx + 1; r < rowsArray.length; r++) {
    const rawRow = rowsArray[r] || []
    const hasContent = rawRow.some((cell) => String(cell ?? '').trim() !== '')
    if (!hasContent) continue

    const joinedUpper = rawRow.map((c) => String(c ?? '').toUpperCase()).join(' ')
    if (
      joinedUpper.includes('WAJIB HURUF KAPITAL') ||
      joinedUpper.includes('FORMAT DD/MM/YYYY') ||
      joinedUpper.includes('WAJIB 16 DIGIT')
    ) {
      skippedInstructionRows++
      continue
    }

    let targetSubKat: KaderSubKategoriKey
    if (activeTab === 'ALL_3B') {
      const detected =
        colSubKat >= 0 ? normalizeSubKategoriStrict3B(String(rawRow[colSubKat] ?? '')) : ''
      targetSubKat = detected || 'POS - Balita'
    } else {
      targetSubKat = activeTab
    }

    const isBumil = targetSubKat === 'POS - Ibu Hamil'
    const isBusui = targetSubKat === 'POS - Ibu Menyusui'
    const isBalita = targetSubKat === 'POS - Balita'

    const namaRaw = colNama >= 0 ? rawRow[colNama] : rawRow[0]
    const namaStr = String(namaRaw ?? '').trim().toUpperCase()
    const tglRaw = colTgl >= 0 ? rawRow[colTgl] : rawRow[1]
    const nikRaw = colNik >= 0 ? rawRow[colNik] : rawRow[4]

    const genderFallback: 'L' | 'P' | '' = isBumil || isBusui ? 'P' : ''
    const genderVal = parseGenderFlexible(
      colGender >= 0 ? rawRow[colGender] : '',
      genderFallback
    )

    const rowObj: KaderDraftRow = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `kader-imp-${Date.now()}-${r}`,
      nama_lengkap: namaStr,
      tanggal_lahir: parse3BDateToIso(tglRaw),
      gender: genderVal,
      type: colType >= 0 ? parseIdTypeFlexible(rawRow[colType]) : 'nik',
      identity_code: String(nikRaw ?? '').trim(),
      hpht: isBumil && colHpht >= 0 ? parse3BDateToIso(rawRow[colHpht]) : '',
      nama_anak:
        isBusui && colNamaAnak >= 0 ? String(rawRow[colNamaAnak] ?? '').trim().toUpperCase() : '',
      type_identity_anak: isBusui
        ? colTypeAnak >= 0
          ? parseIdTypeFlexible(rawRow[colTypeAnak])
          : 'nik'
        : '',
      identity_code_anak:
        isBusui && colNikAnak >= 0 ? String(rawRow[colNikAnak] ?? '').trim() : '',
      tanggal_lahir_anak:
        isBusui && colTglAnak >= 0 ? parse3BDateToIso(rawRow[colTglAnak]) : '',
      nama_ibu:
        isBalita && colNamaIbu >= 0 ? String(rawRow[colNamaIbu] ?? '').trim().toUpperCase() : '',
      type_identity_ibu: isBalita
        ? colTypeIbu >= 0
          ? parseIdTypeFlexible(rawRow[colTypeIbu])
          : 'nik'
        : '',
      identity_code_ibu:
        isBalita && colNikIbu >= 0 ? String(rawRow[colNikIbu] ?? '').trim() : ''
    }

    if (!rowObj.nama_lengkap && !rowObj.identity_code && !rowObj.tanggal_lahir) {
      continue
    }

    emptyBuckets[targetSubKat].push(rowObj)
    totalCount += 1
  }

  return { rowsBySubKat: emptyBuckets, totalCount, skippedInstructionRows }
}

/**
 * Export 100% valid rows into Master System `.xlsx` using `xlsx` (SheetJS).
 * Uses exact Master column order:
 * nama_lengkap, tanggal_lahir, gender, type, identity_code, kategori, sub_kategori,
 * hpht, nama_ibu, jenis_identitas_ibu, nik_ibu, nama_anak, jenis_identitas_anak, nik_anak, tgl_lahir_anak
 */
export function exportKaderExcelSiapMaster(
  items: Array<{ row: KaderDraftRow; subKat: KaderSubKategoriKey }>,
  options: {
    posyanduName: string
    mode: 'single' | 'all'
    subKat?: KaderSubKategoriKey
  }
): string {
  const sortedItems = [...items].sort((a, b) =>
    sortBnba3BExportItems(
      { sub_kategori: a.subKat, nama_lengkap: a.row?.nama_lengkap },
      { sub_kategori: b.subKat, nama_lengkap: b.row?.nama_lengkap }
    )
  )
  const headerRow = [...MASTER_EXPORT_HEADERS]
  const dataRows = sortedItems.map(({ row, subKat }) => {
    const isBumil = subKat === 'POS - Ibu Hamil'
    const isBusui = subKat === 'POS - Ibu Menyusui'
    const isBalita = subKat === 'POS - Balita'

    return [
      String(row.nama_lengkap || '').toUpperCase().trim(),
      row.tanggal_lahir ? formatIsoDateToDDMMYYYY(row.tanggal_lahir) : '',
      row.gender || 'P',
      row.type || 'nik',
      String(row.identity_code || '').trim(),
      'POS',
      subKat,
      isBumil && row.hpht ? formatIsoDateToDDMMYYYY(row.hpht) : '',
      isBalita ? String(row.nama_ibu || '').toUpperCase().trim() : '',
      isBalita ? row.type_identity_ibu || 'nik' : '',
      isBalita ? String(row.identity_code_ibu || '').trim() : '',
      isBusui ? String(row.nama_anak || '').toUpperCase().trim() : '',
      isBusui ? row.type_identity_anak || 'nik' : '',
      isBusui ? String(row.identity_code_anak || '').trim() : '',
      isBusui && row.tanggal_lahir_anak ? formatIsoDateToDDMMYYYY(row.tanggal_lahir_anak) : ''
    ]
  })

  const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows])

  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:O1')
  for (let R = 1; R <= range.e.r; R++) {
    for (let C = 0; C <= range.e.c; C++) {
      const addr = XLSX.utils.encode_cell({ r: R, c: C })
      const cell = ws[addr]
      if (cell) {
        cell.t = 's'
        cell.v = String(cell.v ?? '')
        cell.z = '@'
      }
    }
  }

  ws['!cols'] = [
    { wch: 28 }, // nama_lengkap
    { wch: 15 }, // tanggal_lahir
    { wch: 9 },  // gender
    { wch: 10 }, // type
    { wch: 20 }, // identity_code
    { wch: 10 }, // kategori
    { wch: 22 }, // sub_kategori
    { wch: 15 }, // hpht
    { wch: 24 }, // nama_ibu
    { wch: 20 }, // jenis_identitas_ibu
    { wch: 20 }, // nik_ibu
    { wch: 24 }, // nama_anak
    { wch: 20 }, // jenis_identitas_anak
    { wch: 20 }, // nik_anak
    { wch: 16 }  // tgl_lahir_anak
  ]

  ws['!autofilter'] = { ref: 'A1:O1' }

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'BNBA 3B')

  const cleanPos = (options.posyanduName || 'POSYANDU')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')

  let filename = `${cleanPos}_SEMUA_3B.xlsx`
  if (options.mode === 'single' && options.subKat) {
    const cleanSub = options.subKat
      .replace('POS - ', '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
    filename = `${cleanPos}_${cleanSub}.xlsx`
  }

  XLSX.writeFile(wb, filename)
  return filename
}
