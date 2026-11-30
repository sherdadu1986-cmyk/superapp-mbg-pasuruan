import * as XLSX from 'xlsx'
import {
  BNBA_3B_HEADERS,
  parse3BDateToIso,
  type SubKategori3B
} from './bnba3b'
import {
  validateBnba3BFull,
  formatIsoDateToDDMMYYYY,
  type Bnba3BFieldKey,
  type Bnba3BValidationResult
} from './bnba3bValidator'

export type KaderSubKategoriKey = SubKategori3B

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
}

export interface ValidatedKaderRow {
  row: KaderDraftRow
  rowNumber: number
  validation: Bnba3BValidationResult
}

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

export const PRESET_DUSUN_POSYANDU: string[] = [...OFFICIAL_POSYANDU_OPTIONS]

export function getDraftStorageKey(dusunName: string, subKat: KaderSubKategoriKey): string {
  const cleanDusun = String(dusunName || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
  const cleanSub = subKat.toLowerCase().replace(/[^a-z0-9]+/g, '_')
  return `sppg_kader3b_draft_v1::${cleanDusun}::${cleanSub}`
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

export function validateKaderRows(
  rows: KaderDraftRow[],
  subKat: KaderSubKategoriKey,
  refDate: Date = new Date()
): ValidatedKaderRow[] {
  const seenNiks = new Map<string, number>()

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

    // Also reflect NIK <-> TTL/Gender mismatch directly below identity_code & identity_code_anak
    const fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>> = {
      ...baseValidation.fieldErrors
    }

    const nikInfo = baseValidation.nikInfo
    if (nikInfo?.isFormatValid && nikInfo.extractedBirthIso && nikInfo.extractedGender) {
      const birthMismatch = Boolean(row.tanggal_lahir && row.tanggal_lahir !== nikInfo.extractedBirthIso)
      const genderMismatch = Boolean(
        (row.gender === 'L' || row.gender === 'P') && row.gender !== nikInfo.extractedGender
      )
      if (birthMismatch || genderMismatch) {
        const nikMismatchMsg = `NIK tidak cocok dengan Tgl Lahir / Gender (NIK terbaca: ${nikInfo.extractedBirthDisplay} - ${nikInfo.extractedGender})`
        const prev = fieldErrors.identity_code || []
        if (!prev.includes(nikMismatchMsg)) {
          fieldErrors.identity_code = [...prev, nikMismatchMsg]
        }
      }
    }

    if (
      subKat === 'POS - Ibu Menyusui' &&
      baseValidation.anakNikInfo?.isFormatValid &&
      baseValidation.anakNikInfo.extractedBirthIso &&
      row.tanggal_lahir_anak &&
      row.tanggal_lahir_anak !== baseValidation.anakNikInfo.extractedBirthIso
    ) {
      const childMismatch = `NIK Anak tidak cocok dengan Tgl Lahir Anak (${baseValidation.anakNikInfo.extractedBirthDisplay})`
      const prevAnak = fieldErrors.identity_code_anak || []
      if (!prevAnak.includes(childMismatch)) {
        fieldErrors.identity_code_anak = [...prevAnak, childMismatch]
      }
    }

    return {
      row,
      rowNumber,
      validation: {
        ...baseValidation,
        fieldErrors
      }
    }
  })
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
 * Maps arbitrary kader headers or 15-col Master headers onto the active Sub-Kategori.
 */
export async function parseRawKaderExcelFile(
  file: File,
  activeSubKat: KaderSubKategoriKey
): Promise<{ rows: KaderDraftRow[]; skippedInstructionRows: number }> {
  const arrayBuffer = await file.arrayBuffer()
  const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: false })
  const wsName = wb.SheetNames[0]
  const sheet = wb.Sheets[wsName]

  const rowsArray: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: ''
  })

  if (!rowsArray || rowsArray.length === 0) {
    return { rows: [], skippedInstructionRows: 0 }
  }

  let headerIdx = 0
  for (let i = 0; i < Math.min(8, rowsArray.length); i++) {
    const cleaned = (rowsArray[i] || []).map(cleanHeaderKey)
    const hasNama = cleaned.some((c) => c === 'nama' || c.includes('namalengkap') || c.includes('namapenerima') || c.includes('namawarga'))
    const hasNik = cleaned.some((c) => c.includes('nik') || c.includes('identitycode') || c.includes('noktp'))
    if (hasNama || hasNik) {
      headerIdx = i
      break
    }
  }

  const headerCells = (rowsArray[headerIdx] || []).map(cleanHeaderKey)

  const findCol = (exactKeys: string[], includesKeys: string[], excludeKeys: string[] = []): number => {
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
  const colHpht = findCol(['hpht'], ['hpht', 'haidterakhir'])

  const colNamaAnak = findCol(['namaanak'], ['namaanak'])
  const colTypeAnak = findCol(['typeidentityanak', 'jenisidentitasanak'], ['identitasanak', 'typeidentityanak'])
  const colNikAnak = findCol(['identitycodeanak', 'nikanak'], ['nikanak', 'identitycodeanak'])
  const colTglAnak = findCol(['tanggallahiranak', 'tgllahiranak'], ['lahiranak'])

  const colNamaIbu = findCol(['namaibu', 'namaortu'], ['namaibu', 'ibukandung'])
  const colTypeIbu = findCol(['typeidentityibu', 'jenisidentitasibu'], ['identitasibu', 'typeidentityibu'])
  const colNikIbu = findCol(['identitycodeibu', 'nikibu'], ['nikibu', 'identitycodeibu'])

  const parsedRows: KaderDraftRow[] = []
  let skippedInstructionRows = 0
  const isBumil = activeSubKat === 'POS - Ibu Hamil'
  const isBusui = activeSubKat === 'POS - Ibu Menyusui'
  const isBalita = activeSubKat === 'POS - Balita'

  for (let r = headerIdx + 1; r < rowsArray.length; r++) {
    const rawRow = rowsArray[r] || []
    const hasContent = rawRow.some((cell) => String(cell ?? '').trim() !== '')
    if (!hasContent) continue

    const namaRaw = colNama >= 0 ? rawRow[colNama] : rawRow[0]
    const namaStr = String(namaRaw ?? '').trim().toUpperCase()
    const tglRaw = colTgl >= 0 ? rawRow[colTgl] : rawRow[1]
    const nikRaw = colNik >= 0 ? rawRow[colNik] : rawRow[4]

    // Skip template instruction rows if user imported from Master template
    const joinedUpper = rawRow.map((c) => String(c ?? '').toUpperCase()).join(' ')
    if (
      joinedUpper.includes('WAJIB HURUF KAPITAL') ||
      joinedUpper.includes('FORMAT DD/MM/YYYY') ||
      joinedUpper.includes('WAJIB 16 DIGIT')
    ) {
      skippedInstructionRows++
      continue
    }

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

    // Ignore trailing rows that only had a row number `1, 2, 3` with empty name & NIK
    if (!rowObj.nama_lengkap && !rowObj.identity_code && !rowObj.tanggal_lahir) {
      continue
    }

    parsedRows.push(rowObj)
  }

  return { rows: parsedRows, skippedInstructionRows }
}

/**
 * Export 100% validated rows into Master System 15-column `.xlsx` using `xlsx` (SheetJS).
 * Ensures all 16-digit NIK and DD/MM/YYYY date cells are stored as text `'s'` so Excel never alters them.
 */
export function exportKaderExcelSiapMaster(
  validRows: KaderDraftRow[],
  subKat: KaderSubKategoriKey,
  dusunName: string
): string {
  const isBumil = subKat === 'POS - Ibu Hamil'
  const isBusui = subKat === 'POS - Ibu Menyusui'
  const isBalita = subKat === 'POS - Balita'

  const headerRow = [...BNBA_3B_HEADERS]
  const dataRows = validRows.map((row) => [
    String(row.nama_lengkap || '').toUpperCase().trim(),
    row.tanggal_lahir ? formatIsoDateToDDMMYYYY(row.tanggal_lahir) : '',
    row.gender || 'P',
    row.type || 'nik',
    String(row.identity_code || '').trim(),
    'POS',
    subKat,
    isBumil && row.hpht ? formatIsoDateToDDMMYYYY(row.hpht) : '',
    isBusui ? String(row.nama_anak || '').toUpperCase().trim() : '',
    isBusui ? row.type_identity_anak || 'nik' : '',
    isBusui ? String(row.identity_code_anak || '').trim() : '',
    isBusui && row.tanggal_lahir_anak ? formatIsoDateToDDMMYYYY(row.tanggal_lahir_anak) : '',
    isBalita ? String(row.nama_ibu || '').toUpperCase().trim() : '',
    isBalita ? row.type_identity_ibu || 'nik' : '',
    isBalita ? String(row.identity_code_ibu || '').trim() : ''
  ])

  const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows])

  // Force text cell type on all data cells so NIK & dates keep exact leading zeros and format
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
    { wch: 24 }, // nama_anak
    { wch: 18 }, // type_identity_anak
    { wch: 20 }, // identity_code_anak
    { wch: 16 }, // tanggal_lahir_anak
    { wch: 24 }, // nama_ibu
    { wch: 18 }, // type_identity_ibu
    { wch: 20 }  // identity_code_ibu
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'BNBA 3B')

  const cleanDusun = (dusunName || 'Posyandu')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const cleanSub = subKat.replace('POS - ', '').replace(/[^a-zA-Z0-9]+/g, '_')
  const dateStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).replace(/-/g, '')
  const filename = `Siap_Master_3B_${cleanDusun}_${cleanSub}_${dateStr}.xlsx`

  XLSX.writeFile(wb, filename)
  return filename
}
