import { supabase } from './supabase'
import type { PenerimaManfaatBnba } from './data-helpers'

export type SubKategori3B = 'POS - Ibu Hamil' | 'POS - Ibu Menyusui' | 'POS - Balita'

export interface NormalizedBnba3B {
  nama_lengkap: string
  tanggal_lahir: string // YYYY-MM-DD or ''
  gender: 'L' | 'P' | ''
  type: string
  identity_code: string
  kategori: string
  sub_kategori: SubKategori3B | ''
  hpht: string // YYYY-MM-DD or ''
  nama_anak: string
  type_identity_anak: string
  identity_code_anak: string
  tanggal_lahir_anak: string // YYYY-MM-DD or ''
  nama_ibu: string
  type_identity_ibu: string
  identity_code_ibu: string
}

export interface Nik3BParsedInfo {
  isFormatValid: boolean
  isTempZeros: boolean
  extractedBirthIso: string | null
  extractedBirthDisplay: string | null
  extractedGender: 'L' | 'P' | null
  error: string | null
  warning: string | null
}

export interface Duplicate3BMatch {
  id: string
  nama: string
  lokasi: string
  subKategori: string
  message: string
}

export interface AgeIndicator {
  months: number | null
  text: string
  isValid: boolean
}

export type Bnba3BFieldKey = keyof NormalizedBnba3B

export interface Bnba3BValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
  fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>>
  fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>>
  nikInfo: Nik3BParsedInfo
  anakNikInfo?: Nik3BParsedInfo
  ibuNikInfo?: Nik3BParsedInfo
  recipientAgeIndicator: AgeIndicator | null
  childAgeIndicator: AgeIndicator | null
  hphtIndicator: AgeIndicator | null
}

export function cleanDigits(val: unknown): string {
  if (val === null || val === undefined) return ''
  return String(val).replace(/[^0-9]/g, '').trim()
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false
  const d = new Date(year, month - 1, day)
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
}

export function formatIsoDateToDDMMYYYY(iso?: string | null): string {
  const str = String(iso ?? '').trim()
  if (!str || str === '-' || str === '—') return '—'
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return str
  return `${match[3]}/${match[2]}/${match[1]}`
}

/**
 * Exact completed calendar months from `fromIso` (YYYY-MM-DD) to `refDate`.
 * Returns negative if `fromIso` is in the future.
 */
export function getCalendarMonthsDiff(fromIso?: string | null, refDate: Date = new Date()): number | null {
  const str = String(fromIso ?? '').trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return null
  const [fy, fm, fd] = str.split('-').map(Number)
  if (!isValidCalendarDate(fy, fm, fd)) return null

  const ty = refDate.getFullYear()
  const tm = refDate.getMonth() + 1
  const td = refDate.getDate()

  const fromDateOnly = new Date(fy, fm - 1, fd)
  const toDateOnly = new Date(ty, tm - 1, td)
  if (fromDateOnly.getTime() > toDateOnly.getTime()) {
    return -1
  }

  let months = (ty - fy) * 12 + (tm - fm)
  if (td < fd) {
    months -= 1
  }
  return months
}

/**
 * Parse and validate 16-digit Indonesian NIK structure (digits 7-12 = DDMMYY, +40 for female).
 * - Rejects non-16-digit or non-numeric strings.
 * - Flags trailing `0000` as yellow warning (non-blocking).
 */
export function parseNikStructure3B(rawNik?: string | null, refDate: Date = new Date()): Nik3BParsedInfo {
  const raw = String(rawNik ?? '').trim()
  if (!raw) {
    return {
      isFormatValid: false,
      isTempZeros: false,
      extractedBirthIso: null,
      extractedBirthDisplay: null,
      extractedGender: null,
      error: 'NIK wajib diisi tepat 16 digit angka',
      warning: null,
    }
  }

  if (!/^\d+$/.test(raw)) {
    return {
      isFormatValid: false,
      isTempZeros: false,
      extractedBirthIso: null,
      extractedBirthDisplay: null,
      extractedGender: null,
      error: 'NIK hanya boleh berisi angka (tanpa huruf atau spasi)',
      warning: null,
    }
  }

  if (raw.length !== 16) {
    return {
      isFormatValid: false,
      isTempZeros: false,
      extractedBirthIso: null,
      extractedBirthDisplay: null,
      extractedGender: null,
      error: `NIK wajib tepat 16 digit angka (saat ini ${raw.length} digit)`,
      warning: null,
    }
  }

  const rawDd = parseInt(raw.slice(6, 8), 10)
  const mm = parseInt(raw.slice(8, 10), 10)
  const yy = parseInt(raw.slice(10, 12), 10)

  const extractedGender: 'L' | 'P' = rawDd > 40 ? 'P' : 'L'
  const actualDay = rawDd > 40 ? rawDd - 40 : rawDd

  const currentYY = refDate.getFullYear() % 100
  const year = yy <= currentYY ? 2000 + yy : 1900 + yy

  if (!isValidCalendarDate(year, mm, actualDay)) {
    return {
      isFormatValid: false,
      isTempZeros: false,
      extractedBirthIso: null,
      extractedBirthDisplay: null,
      extractedGender: null,
      error: 'Kode tanggal/bulan lahir pada digit ke-7 s/d 12 NIK tidak valid',
      warning: null,
    }
  }

  const ddStr = String(actualDay).padStart(2, '0')
  const mmStr = String(mm).padStart(2, '0')
  const extractedBirthIso = `${year}-${mmStr}-${ddStr}`
  const extractedBirthDisplay = `${ddStr}/${mmStr}/${year}`

  const isTempZeros = raw.slice(12, 16) === '0000'
  const warning = isTempZeros
    ? 'NIK sementara: 4 digit terakhir 0000 (belum update KK)'
    : null

  return {
    isFormatValid: true,
    isTempZeros,
    extractedBirthIso,
    extractedBirthDisplay,
    extractedGender,
    error: null,
    warning,
  }
}

export interface GlobalNikRecordInfo {
  id: string
  nama: string
  lokasi: string
  subKategori: string
}

/**
 * Build an O(1) lookup map of all existing NIKs across Posyandu & Schools.
 */
export function buildGlobalNikLookupMap(
  allRecords: PenerimaManfaatBnba[] = [],
  kpmList: Array<{ id: string; nama: string; npsnReg?: string }> = []
): Map<string, GlobalNikRecordInfo[]> {
  const kpmNameMap = new Map<string, string>()
  ;(kpmList || []).forEach(k => {
    if (k?.id) kpmNameMap.set(k.id, k.nama ?? '')
    if (k?.npsnReg) kpmNameMap.set(k.npsnReg, k.nama ?? '')
  })

  const map = new Map<string, GlobalNikRecordInfo[]>()
  ;(allRecords || []).forEach(rec => {
    if (!rec) return
    const nik = cleanDigits(rec?.identity_code ?? rec?.nisn_nik ?? rec?.nik ?? '')
    if (!nik || nik.length < 10) return
    const nama = String(rec?.nama_lengkap ?? rec?.nama_penerima ?? rec?.nama ?? 'Penerima').toUpperCase().trim()
    const lokasi = kpmNameMap.get(rec?.kelompok_id ?? '') || (rec as any)?.nama_sekolah || (rec as any)?.nama_kelompok || 'Lembaga / Posyandu Terdaftar'
    const subKat = String(rec?.sub_kategori ?? rec?.posisi ?? 'Terdaftar')
    const existing = map.get(nik) || []
    existing.push({ id: rec.id, nama, lokasi, subKategori: subKat })
    map.set(nik, existing)
  })
  return map
}

export function formatDuplicateMessage(info: GlobalNikRecordInfo): string {
  return `NIK sudah terdaftar atas nama ${info?.nama ?? 'Penerima'} di ${info?.lokasi ?? 'Lembaga Terdaftar'} (${info?.subKategori ?? 'Terdaftar'})`
}

/**
 * Live Supabase + local fallback duplicate check for single-entry / edit BNBA modal.
 */
export async function checkDuplicateNik3BLive(
  nik?: string | null,
  currentRecordId?: string,
  localRecords?: PenerimaManfaatBnba[],
  kpmList?: Array<{ id: string; nama: string; npsnReg?: string }>
): Promise<Duplicate3BMatch | null> {
  try {
    const cleanNik = cleanDigits(nik ?? '')
    if (cleanNik.length !== 16) return null

    const kpmNameMap = new Map<string, string>()
    ;(kpmList || []).forEach(k => {
      if (k?.id) kpmNameMap.set(k.id, k.nama ?? '')
      if (k?.npsnReg) kpmNameMap.set(k.npsnReg, k.nama ?? '')
    })

    try {
      let query = supabase
        .from('penerima_manfaat_bnba')
        .select('id, nisn_nik, nik, nama_lengkap, nama_penerima, nama, kelompok_id, posisi, kelas')
        .or(`nisn_nik.eq.${cleanNik},nik.eq.${cleanNik}`)

      if (currentRecordId) {
        query = query.neq('id', currentRecordId)
      }

      const { data: bnbaRows, error } = await query.limit(1)
      if (!error && bnbaRows && bnbaRows.length > 0) {
        const m: any = bnbaRows[0]
        let lokasi = kpmNameMap.get(m?.kelompok_id ?? '') || 'Lembaga / Posyandu'
        if (m?.kelompok_id && !kpmNameMap.has(m.kelompok_id)) {
          const { data: kpmData } = await supabase
            .from('kelompok_penerima_manfaat')
            .select('nama')
            .eq('id', m.kelompok_id)
            .maybeSingle()
          if (kpmData?.nama) lokasi = kpmData.nama
        }
        let subKat = String(m?.posisi ?? 'Penerima')
        if (typeof m?.kelas === 'string' && m.kelas.startsWith('__3B__:')) {
          try {
            const parsed = JSON.parse(m.kelas.slice(7))
            if (parsed?.sub_kategori) subKat = String(parsed.sub_kategori)
          } catch {}
        }
        const nama = String(m?.nama_lengkap ?? m?.nama_penerima ?? m?.nama ?? 'Penerima').toUpperCase().trim()
        const info: GlobalNikRecordInfo = { id: String(m?.id ?? ''), nama, lokasi, subKategori: subKat }
        return { ...info, message: formatDuplicateMessage(info) }
      }

      try {
        let idCodeQuery = supabase
          .from('penerima_manfaat_bnba')
          .select('id, identity_code, nama_lengkap, kelompok_id, posisi, sub_kategori')
          .eq('identity_code', cleanNik)
        if (currentRecordId) idCodeQuery = idCodeQuery.neq('id', currentRecordId)
        const { data: idRows } = await idCodeQuery.limit(1)
        if (idRows && idRows.length > 0) {
          const m: any = idRows[0]
          const lokasi = kpmNameMap.get(m?.kelompok_id ?? '') || 'Posyandu Terdaftar'
          const nama = String(m?.nama_lengkap ?? 'Penerima').toUpperCase().trim()
          const subKat = String(m?.sub_kategori ?? m?.posisi ?? '3B')
          const info: GlobalNikRecordInfo = { id: String(m?.id ?? ''), nama, lokasi, subKategori: subKat }
          return { ...info, message: formatDuplicateMessage(info) }
        }
      } catch {
        // Ignore if column identity_code hasn't been migrated yet
      }

      try {
        let masterQuery = supabase
          .from('master_penerima_manfaat')
          .select('id, nama_lengkap, nama, nama_sekolah, sub_kategori')
          .or(`identity_code.eq.${cleanNik},nik.eq.${cleanNik}`)
        if (currentRecordId) masterQuery = masterQuery.neq('id', currentRecordId)
        const { data: masterRows } = await masterQuery.limit(1)
        if (masterRows && masterRows.length > 0) {
          const m: any = masterRows[0]
          const nama = String(m?.nama_lengkap ?? m?.nama ?? 'Penerima').toUpperCase().trim()
          const lokasi = String(m?.nama_sekolah ?? 'Posyandu / Sekolah Terdaftar')
          const subKat = String(m?.sub_kategori ?? 'Terdaftar')
          const info: GlobalNikRecordInfo = { id: String(m?.id ?? ''), nama, lokasi, subKategori: subKat }
          return { ...info, message: formatDuplicateMessage(info) }
        }
      } catch {
        // Ignore if master_penerima_manfaat table does not exist
      }
    } catch (err) {
      console.warn('Live duplicate NIK 3B check warning:', err)
    }

    if (localRecords && localRecords.length > 0) {
      const localMap = buildGlobalNikLookupMap(localRecords, kpmList || [])
      const matches = (localMap.get(cleanNik) || []).filter(m => m.id !== currentRecordId)
      if (matches.length > 0) {
        return { ...matches[0], message: formatDuplicateMessage(matches[0]) }
      }
    }

    return null
  } catch (err) {
    console.warn('Unexpected error in checkDuplicateNik3BLive:', err)
    return null
  }
}

/**
 * Centralized Pre-Save Validator shared by Manual Input Form & Excel Import Parser.
 */
export function validateBnba3BFull(
  rawRec?: Partial<NormalizedBnba3B> | null,
  options?: {
    duplicateMatch?: Duplicate3BMatch | null
    internalDuplicateRow?: number | null
    refDate?: Date
  }
): Bnba3BValidationResult {
  const refDate = options?.refDate || new Date()
  const safeRaw = rawRec ?? {}
  const subKatRaw = String(safeRaw?.sub_kategori ?? '').trim()
  const subKat: SubKategori3B | '' =
    subKatRaw === 'POS - Ibu Hamil' || subKatRaw === 'POS - Ibu Menyusui' || subKatRaw === 'POS - Balita'
      ? subKatRaw
      : ''
  const genderRaw = String(safeRaw?.gender ?? '').trim().toUpperCase()
  const safeGender: 'L' | 'P' | '' = genderRaw === 'L' || genderRaw === 'P' ? genderRaw : ''

  const rec: NormalizedBnba3B = {
    nama_lengkap: String(safeRaw?.nama_lengkap ?? '').toUpperCase().trim(),
    tanggal_lahir: String(safeRaw?.tanggal_lahir ?? '').trim(),
    gender: safeGender,
    type: String(safeRaw?.type ?? '').trim().toLowerCase(),
    identity_code: String(safeRaw?.identity_code ?? '').trim(),
    kategori: String(safeRaw?.kategori ?? '').trim().toUpperCase(),
    sub_kategori: subKat,
    hpht: String(safeRaw?.hpht ?? '').trim(),
    nama_anak: String(safeRaw?.nama_anak ?? '').toUpperCase().trim(),
    type_identity_anak: String(safeRaw?.type_identity_anak ?? '').trim().toLowerCase(),
    identity_code_anak: String(safeRaw?.identity_code_anak ?? '').trim(),
    tanggal_lahir_anak: String(safeRaw?.tanggal_lahir_anak ?? '').trim(),
    nama_ibu: String(safeRaw?.nama_ibu ?? '').toUpperCase().trim(),
    type_identity_ibu: String(safeRaw?.type_identity_ibu ?? '').trim().toLowerCase(),
    identity_code_ibu: String(safeRaw?.identity_code_ibu ?? '').trim(),
  }

  const errors: string[] = []
  const warnings: string[] = []
  const fieldErrors: Partial<Record<Bnba3BFieldKey, string[]>> = {}
  const fieldWarnings: Partial<Record<Bnba3BFieldKey, string[]>> = {}

  const addFieldError = (field: Bnba3BFieldKey, msg: string, combinedMsg?: string) => {
    const existing = fieldErrors[field] || []
    if (!existing.includes(msg)) {
      fieldErrors[field] = [...existing, msg]
    }
    const targetCombined = combinedMsg || msg
    if (!errors.includes(targetCombined)) {
      errors.push(targetCombined)
    }
  }

  const addFieldWarning = (field: Bnba3BFieldKey, msg: string, combinedMsg?: string) => {
    const existing = fieldWarnings[field] || []
    if (!existing.includes(msg)) {
      fieldWarnings[field] = [...existing, msg]
    }
    const targetCombined = combinedMsg || msg
    if (!warnings.includes(targetCombined)) {
      warnings.push(targetCombined)
    }
  }

  if (!rec.sub_kategori) {
    addFieldError('sub_kategori', 'Subkategori wajib dipilih', 'Sub-kategori sasaran 3B wajib dipilih')
  }

  // 1. Common Mandatory Fields
  if (!rec.nama_lengkap) {
    addFieldError('nama_lengkap', 'Nama wajib diisi', 'Nama lengkap wajib diisi (HURUF KAPITAL)')
  }
  if (!rec.tanggal_lahir) {
    addFieldError('tanggal_lahir', 'Tanggal lahir wajib diisi', 'Tanggal lahir wajib diisi (DD/MM/YYYY)')
  }
  if (rec.gender !== 'L' && rec.gender !== 'P') {
    addFieldError('gender', 'Gender wajib dipilih (L/P)', 'Gender wajib dipilih (L / P)')
  }
  if (!rec.type) {
    addFieldError('type', 'Jenis identitas wajib diisi', 'Jenis identitas wajib diisi (nik)')
  }

  // 2. NIK Structure & Mismatch Check
  const nikInfo = parseNikStructure3B(rec.identity_code, refDate)
  if (!nikInfo.isFormatValid && nikInfo.error) {
    addFieldError('identity_code', nikInfo.error)
  } else {
    if (nikInfo.warning) {
      addFieldWarning('identity_code', nikInfo.warning)
    }
    if (nikInfo.extractedBirthIso && nikInfo.extractedGender) {
      const birthMismatch = Boolean(rec.tanggal_lahir && rec.tanggal_lahir !== nikInfo.extractedBirthIso)
      const genderMismatch = Boolean((rec.gender === 'L' || rec.gender === 'P') && rec.gender !== nikInfo.extractedGender)
      if (birthMismatch || genderMismatch) {
        const combined = `Tanggal lahir / Gender tidak cocok dengan kode NIK (NIK terbaca: ${nikInfo.extractedBirthDisplay} - ${nikInfo.extractedGender})`
        if (birthMismatch) {
          addFieldError('tanggal_lahir', `Tidak cocok dengan NIK (${nikInfo.extractedBirthDisplay})`, combined)
        }
        if (genderMismatch) {
          addFieldError('gender', `Tidak cocok dengan NIK (${nikInfo.extractedGender})`, combined)
        }
      }
    }
  }

  // 3. Duplicate Checks (Internal Excel & Global DB)
  if (options?.internalDuplicateRow) {
    addFieldError('identity_code', `NIK ganda dengan baris ${options.internalDuplicateRow}`)
  }
  if (options?.duplicateMatch) {
    addFieldError('identity_code', options.duplicateMatch.message)
  }

  // 4. Age & Sub-Category Specific Rules
  let recipientAgeIndicator: AgeIndicator | null = null
  let childAgeIndicator: AgeIndicator | null = null
  let hphtIndicator: AgeIndicator | null = null
  let anakNikInfo: Nik3BParsedInfo | undefined
  let ibuNikInfo: Nik3BParsedInfo | undefined

  const recipientMonths = rec.tanggal_lahir ? getCalendarMonthsDiff(rec.tanggal_lahir, refDate) : null

  if (rec.sub_kategori === 'POS - Ibu Hamil') {
    if (rec.gender && rec.gender !== 'P') {
      addFieldError('gender', 'Ibu Hamil wajib Perempuan (P)', 'Gender untuk POS - Ibu Hamil wajib Perempuan (P)')
    }

    if (rec.tanggal_lahir) {
      if (recipientMonths === null) {
        addFieldError('tanggal_lahir', 'Format tanggal lahir tidak valid')
      } else if (recipientMonths < 0) {
        addFieldError('tanggal_lahir', 'Tanggal lahir tidak boleh melebihi hari ini')
        recipientAgeIndicator = { months: recipientMonths, text: 'Tanggal lahir masa depan', isValid: false }
      } else if (recipientMonths < 6) {
        addFieldError('tanggal_lahir', 'Belum masuk batas minimal usia 6 bulan')
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${recipientMonths} bulan (Min. 6 bulan)`, isValid: false }
      } else {
        const yrs = Math.floor(recipientMonths / 12)
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${yrs} tahun (${recipientMonths} bln)`, isValid: true }
      }
    }

    if (!rec.hpht) {
      addFieldError('hpht', 'HPHT wajib diisi', 'HPHT wajib diisi (DD/MM/YYYY) untuk Ibu Hamil')
      hphtIndicator = { months: null, text: 'HPHT wajib diisi', isValid: false }
    } else {
      const hphtMonths = getCalendarMonthsDiff(rec.hpht, refDate)
      if (hphtMonths === null) {
        addFieldError('hpht', 'Format HPHT tidak valid')
        hphtIndicator = { months: null, text: 'Format HPHT tidak valid', isValid: false }
      } else if (hphtMonths < 0) {
        addFieldError('hpht', 'HPHT tidak boleh melebihi tanggal hari ini')
        hphtIndicator = { months: hphtMonths, text: 'HPHT tidak boleh tanggal masa depan', isValid: false }
      } else if (hphtMonths > 11) {
        addFieldError('hpht', `HPHT maksimal 11 bulan lalu (${hphtMonths} bln)`, `HPHT melebihi batas maksimal 11 bulan ke belakang (${hphtMonths} bulan)`)
        hphtIndicator = { months: hphtMonths, text: `HPHT: ${hphtMonths} bln lalu (Maks. 11 bln)`, isValid: false }
      } else {
        hphtIndicator = { months: hphtMonths, text: `HPHT: ${hphtMonths} bln lalu (Memenuhi syarat ≤ 11 bln)`, isValid: true }
      }
    }
  } else if (rec.sub_kategori === 'POS - Ibu Menyusui') {
    if (rec.gender && rec.gender !== 'P') {
      addFieldError('gender', 'Ibu Menyusui wajib Perempuan (P)', 'Gender untuk POS - Ibu Menyusui wajib Perempuan (P)')
    }

    if (rec.tanggal_lahir) {
      if (recipientMonths === null) {
        addFieldError('tanggal_lahir', 'Format tanggal lahir tidak valid')
      } else if (recipientMonths < 0) {
        addFieldError('tanggal_lahir', 'Tanggal lahir tidak boleh melebihi hari ini')
        recipientAgeIndicator = { months: recipientMonths, text: 'Tanggal lahir masa depan', isValid: false }
      } else if (recipientMonths < 6) {
        addFieldError('tanggal_lahir', 'Belum masuk batas minimal usia 6 bulan')
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${recipientMonths} bulan (Min. 6 bulan)`, isValid: false }
      } else {
        const yrs = Math.floor(recipientMonths / 12)
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${yrs} tahun (${recipientMonths} bln)`, isValid: true }
      }
    }

    if (!rec.nama_anak) {
      addFieldError('nama_anak', 'Nama anak wajib diisi', 'Nama anak wajib diisi untuk Ibu Menyusui')
    }
    if (!rec.type_identity_anak) {
      addFieldError('type_identity_anak', 'Jenis identitas anak wajib diisi', 'type_identity_anak wajib diisi (nik)')
    }

    anakNikInfo = parseNikStructure3B(rec.identity_code_anak, refDate)
    if (!anakNikInfo.isFormatValid) {
      addFieldError('identity_code_anak', anakNikInfo.error || 'NIK Anak harus 16 digit angka', `NIK Anak: ${anakNikInfo.error}`)
    } else {
      if (anakNikInfo.warning) {
        addFieldWarning('identity_code_anak', anakNikInfo.warning, `NIK Anak: ${anakNikInfo.warning}`)
      }
      if (rec.tanggal_lahir_anak && anakNikInfo.extractedBirthIso && rec.tanggal_lahir_anak !== anakNikInfo.extractedBirthIso) {
        const msg = `Tanggal lahir anak tidak cocok dengan kode NIK anak (NIK terbaca: ${anakNikInfo.extractedBirthDisplay} - ${anakNikInfo.extractedGender})`
        addFieldError('tanggal_lahir_anak', `Tidak cocok dengan NIK anak (${anakNikInfo.extractedBirthDisplay})`, msg)
      }
    }

    if (!rec.tanggal_lahir_anak) {
      addFieldError('tanggal_lahir_anak', 'Tgl lahir anak wajib diisi', 'Tanggal lahir anak wajib diisi untuk Ibu Menyusui')
      childAgeIndicator = { months: null, text: 'Tanggal lahir anak wajib diisi', isValid: false }
    } else {
      const childMonths = getCalendarMonthsDiff(rec.tanggal_lahir_anak, refDate)
      if (childMonths === null) {
        addFieldError('tanggal_lahir_anak', 'Format tgl lahir anak tidak valid', 'Format tanggal lahir anak tidak valid')
        childAgeIndicator = { months: null, text: 'Format tanggal lahir anak tidak valid', isValid: false }
      } else if (childMonths < 0) {
        addFieldError('tanggal_lahir_anak', 'Tgl lahir anak melebihi hari ini', 'Tanggal lahir anak tidak boleh melebihi hari ini')
        childAgeIndicator = { months: childMonths, text: 'Tanggal lahir anak masa depan', isValid: false }
      } else if (childMonths < 6) {
        addFieldError('tanggal_lahir_anak', `Usia anak minimal 6 bulan (saat ini ${childMonths} bln)`, `Usia anak belum masuk batas minimal 6 bulan (saat ini ${childMonths} bulan)`)
        childAgeIndicator = { months: childMonths, text: `Umur anak: ${childMonths} bln (Min. 6 bln)`, isValid: false }
      } else if (childMonths > 24) {
        addFieldError('tanggal_lahir_anak', `Usia anak maksimal 24 bulan (saat ini ${childMonths} bln)`, `Usia anak melebihi batas maksimal 24 bulan / 2 tahun (saat ini ${childMonths} bulan)`)
        childAgeIndicator = { months: childMonths, text: `Umur anak: ${childMonths} bln (> maks 24 bln)`, isValid: false }
      } else {
        childAgeIndicator = { months: childMonths, text: `Umur anak: ${childMonths} bulan (Memenuhi syarat 6–24 bln)`, isValid: true }
      }
    }
  } else if (rec.sub_kategori === 'POS - Balita') {
    if (rec.tanggal_lahir) {
      if (recipientMonths === null) {
        addFieldError('tanggal_lahir', 'Format tanggal lahir tidak valid')
        recipientAgeIndicator = { months: null, text: 'Format tanggal lahir tidak valid', isValid: false }
      } else if (recipientMonths < 0) {
        addFieldError('tanggal_lahir', 'Tanggal lahir tidak boleh melebihi hari ini')
        recipientAgeIndicator = { months: recipientMonths, text: 'Tanggal lahir masa depan', isValid: false }
      } else if (recipientMonths < 6) {
        addFieldError('tanggal_lahir', `Usia balita minimal 6 bulan (saat ini ${recipientMonths} bln)`, 'Belum masuk batas minimal usia 6 bulan')
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${recipientMonths} bulan (< min 6 bln)`, isValid: false }
      } else if (recipientMonths >= 60) {
        addFieldError('tanggal_lahir', `Usia maksimal Balita 59 bulan (saat ini ${recipientMonths} bln)`, `Usia melebihi batas maksimal Balita (59 bulan) (saat ini ${recipientMonths} bulan)`)
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${recipientMonths} bln (> maks 59 bln)`, isValid: false }
      } else {
        recipientAgeIndicator = { months: recipientMonths, text: `Umur: ${recipientMonths} bulan (Memenuhi syarat 6–59 bln)`, isValid: true }
      }
    }

    if (!rec.nama_ibu) {
      addFieldError('nama_ibu', 'Nama ibu wajib diisi', 'Nama ibu wajib diisi untuk Balita')
    }
    if (!rec.type_identity_ibu) {
      addFieldError('type_identity_ibu', 'Jenis identitas ibu wajib diisi', 'type_identity_ibu wajib diisi (nik)')
    }
    ibuNikInfo = parseNikStructure3B(rec.identity_code_ibu, refDate)
    if (!ibuNikInfo.isFormatValid) {
      addFieldError('identity_code_ibu', ibuNikInfo.error || 'NIK Ibu harus 16 digit angka', `NIK Ibu: ${ibuNikInfo.error}`)
    } else if (ibuNikInfo.warning) {
      addFieldWarning('identity_code_ibu', ibuNikInfo.warning, `NIK Ibu: ${ibuNikInfo.warning}`)
    }
  } else {
    // Subkategori belum dipilih: tetap cek format tanggal lahir umum jika sudah terisi
    if (rec.tanggal_lahir) {
      if (recipientMonths === null) {
        addFieldError('tanggal_lahir', 'Format tanggal lahir tidak valid')
      } else if (recipientMonths < 0) {
        addFieldError('tanggal_lahir', 'Tanggal lahir tidak boleh melebihi hari ini')
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    fieldErrors,
    fieldWarnings,
    nikInfo,
    anakNikInfo,
    ibuNikInfo,
    recipientAgeIndicator,
    childAgeIndicator,
    hphtIndicator,
  }
}
