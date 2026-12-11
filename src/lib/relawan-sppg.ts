import { supabase } from './supabase'

export const DIVISI_RELAWAN = [
  'Kepala SPPG',
  'Pengawas Gizi',
  'Pengawas Keuangan',
  'Asisten Lapangan (Aslap)',
  'Admin',
  'Koordinator Persiapan',
  'Persiapan',
  'Koordinator Pengolahan',
  'Pengolahan',
  'Juru Utama Masak (Koki)',
  'Koordinator Pemorsian',
  'Pemorsian',
  'Packing',
  'Driver',
  'Helper',
  'Koordinator Cuci Ompreng',
  'Cuci Ompreng',
  'Koordinator Kebersihan',
  'Kebersihan',
  'Keamanan',
] as const

export const DIVISI_RELAWAN_SPPG_19 = DIVISI_RELAWAN

export const STANDARD_PENDIDIKAN_OPTIONS = [
  'SD/Sederajat',
  'SMP/Sederajat',
  'SMA/SMK',
  'S1',
] as const

export const JENIS_KELAMIN_OPTIONS = ['Laki-laki', 'Perempuan'] as const

export const STATUS_PERKAWINAN_OPTIONS = [
  'Belum Kawin',
  'Kawin',
  'Cerai Hidup',
  'Cerai Mati',
] as const

export const GOLONGAN_DARAH_OPTIONS = ['A', 'B', 'AB', 'O', 'Tidak Tahu'] as const

export const PENDIDIKAN_TERAKHIR_OPTIONS = [
  'SD/Sederajat',
  'SMP/Sederajat',
  'SMA/SMK',
  'S1',
  'Lainnya',
] as const

export const STATUS_KEAKTIFAN_OPTIONS = ['Aktif', 'Cuti', 'Nonaktif'] as const

export type RelawanStatusValue = 'Aktif' | 'Cuti' | 'Nonaktif' | 'Non-Aktif'

export interface RelawanBiodata {
  id?: string
  // Bagian A. Data Identitas Pribadi
  nama_lengkap: string
  nik: string
  no_kk: string
  jenis_kelamin: string
  tempat_lahir: string
  tanggal_lahir: string
  nama_ibu_kandung: string
  email: string
  no_hp: string
  // Bagian B. Data Kependudukan
  alamat_domisili: string
  kode_pos: string
  status_perkawinan: string
  golongan_darah: string
  npwp: string
  // Bagian C. Data Pendidikan
  pendidikan_terakhir: string
  // Bagian D. Data Kepegawaian
  divisi_penugasan: string
  status_keaktifan: RelawanStatusValue
  tanggal_mulai_bekerja: string
  no_rekening_bni: string
  foto_url: string
  created_at?: string
}

export function getJakartaTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

export function createEmptyRelawanBiodata(): RelawanBiodata {
  return {
    nama_lengkap: '',
    nik: '',
    no_kk: '',
    jenis_kelamin: 'Laki-laki',
    tempat_lahir: '',
    tanggal_lahir: '',
    nama_ibu_kandung: '',
    email: '',
    no_hp: '',
    alamat_domisili: '',
    kode_pos: '',
    status_perkawinan: 'Belum Kawin',
    golongan_darah: '',
    npwp: '',
    pendidikan_terakhir: 'SMA/SMK',
    divisi_penugasan: DIVISI_RELAWAN_SPPG_19[0],
    status_keaktifan: 'Aktif',
    tanggal_mulai_bekerja: getJakartaTodayIso(),
    no_rekening_bni: '',
    foto_url: '',
  }
}

export function digitsOnly(val: unknown): string {
  return String(val ?? '').replace(/[^0-9]/g, '').trim()
}

export function formatNamaKapitalRapi(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase()
}

export function normalizeStatusRelawan(val: unknown): 'Aktif' | 'Cuti' | 'Nonaktif' {
  const s = String(val || 'Aktif').trim().toLowerCase()
  if (s === 'cuti') return 'Cuti'
  if (s === 'nonaktif' || s === 'non-aktif' || s === 'non aktif') return 'Nonaktif'
  return 'Aktif'
}

export function normalizeRelawanRecord(raw: any): RelawanBiodata {
  return {
    id: raw?.id ? String(raw.id) : undefined,
    nama_lengkap: String(raw?.nama_lengkap || ''),
    nik: digitsOnly(raw?.nik),
    no_kk: digitsOnly(raw?.no_kk),
    jenis_kelamin: String(raw?.jenis_kelamin || ''),
    tempat_lahir: String(raw?.tempat_lahir || ''),
    tanggal_lahir: raw?.tanggal_lahir ? String(raw.tanggal_lahir).slice(0, 10) : '',
    nama_ibu_kandung: String(raw?.nama_ibu_kandung || ''),
    email: String(raw?.email || '').trim().toLowerCase(),
    no_hp: digitsOnly(raw?.no_hp),
    alamat_domisili: String(raw?.alamat_domisili ?? raw?.alamat ?? ''),
    kode_pos: digitsOnly(raw?.kode_pos),
    status_perkawinan: String(raw?.status_perkawinan || ''),
    golongan_darah: String(raw?.golongan_darah || ''),
    npwp: String(raw?.npwp || ''),
    pendidikan_terakhir: String(raw?.pendidikan_terakhir || ''),
    divisi_penugasan: String(raw?.divisi_penugasan ?? raw?.divisi ?? ''),
    status_keaktifan: normalizeStatusRelawan(raw?.status_keaktifan ?? raw?.status),
    tanggal_mulai_bekerja:
      raw?.tanggal_mulai_bekerja || raw?.mulai_bekerja
        ? String(raw?.tanggal_mulai_bekerja ?? raw?.mulai_bekerja).slice(0, 10)
        : '',
    no_rekening_bni: digitsOnly(raw?.no_rekening_bni),
    foto_url: raw?.foto_url ? String(raw.foto_url).trim() : '',
    created_at: raw?.created_at ? String(raw.created_at) : undefined,
  }
}

export const RELAWAN_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const RELAWAN_EMAIL_ERROR = 'Alamat Email aktif wajib diisi dengan format yang benar'

export function isValidRelawanEmail(email?: string | null): boolean {
  return RELAWAN_EMAIL_REGEX.test(String(email || '').trim())
}

export function isValidRelawanPhotoUrl(url?: string | null): boolean {
  const s = String(url || '').trim()
  return /^https?:\/\//i.test(s)
}

export function validateRelawanFieldErrors(
  data: RelawanBiodata,
  options?: { duplicateNikName?: string | null }
): Record<string, string> {
  const errors: Record<string, string> = {}

  if (!isValidRelawanPhotoUrl(data.foto_url)) {
    errors.foto_url = 'Wajib mengunggah Pas Foto / Foto Profil sebelum mengirim formulir.'
  }

  if (!data.nama_lengkap.trim() || data.nama_lengkap.trim().length < 2) {
    errors.nama_lengkap = 'Nama lengkap wajib diisi'
  }

  const cleanNik = digitsOnly(data.nik)
  if (!/^\d{16}$/.test(cleanNik)) {
    errors.nik = `NIK wajib tepat 16 digit angka (saat ini ${cleanNik.length} digit)`
  } else if (options?.duplicateNikName) {
    errors.nik = `NIK sudah terdaftar atas nama ${options.duplicateNikName}`
  }

  const cleanKk = digitsOnly(data.no_kk)
  if (!/^\d{16}$/.test(cleanKk)) {
    errors.no_kk = `Nomor KK wajib tepat 16 digit angka (saat ini ${cleanKk.length} digit)`
  }

  if (!JENIS_KELAMIN_OPTIONS.includes(data.jenis_kelamin as any)) {
    errors.jenis_kelamin = 'Pilih jenis kelamin'
  }

  if (!data.tempat_lahir.trim()) {
    errors.tempat_lahir = 'Tempat lahir wajib diisi'
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal_lahir.trim())) {
    errors.tanggal_lahir = 'Tanggal lahir wajib diisi'
  }

  if (!data.nama_ibu_kandung.trim()) {
    errors.nama_ibu_kandung = 'Nama ibu kandung wajib diisi'
  }

  const cleanEmail = String(data.email || '').trim().toLowerCase()
  if (!isValidRelawanEmail(cleanEmail)) {
    errors.email = RELAWAN_EMAIL_ERROR
  }

  const cleanHp = digitsOnly(data.no_hp)
  if (!/^(08|628)\d{7,13}$/.test(cleanHp)) {
    errors.no_hp = 'Nomor HP/WA wajib diawali 08 atau 628 (9–15 digit)'
  }

  if (!data.alamat_domisili.trim() || data.alamat_domisili.trim().length < 8) {
    errors.alamat_domisili = 'Alamat domisili lengkap wajib diisi'
  }

  const cleanKodePos = digitsOnly(data.kode_pos)
  if (cleanKodePos && !/^\d{5}$/.test(cleanKodePos)) {
    errors.kode_pos = 'Kode Pos harus tepat 5 digit angka'
  }

  const cleanEdu = data.pendidikan_terakhir.trim()
  if (!cleanEdu || cleanEdu.toLowerCase() === 'lainnya') {
    errors.pendidikan_terakhir =
      'Tuliskan jenjang/jurusan pendidikan terakhir Anda (bukan sekadar "Lainnya")'
  }

  if (!data.divisi_penugasan.trim()) {
    errors.divisi_penugasan = 'Pilih divisi penugasan'
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal_mulai_bekerja.trim())) {
    errors.tanggal_mulai_bekerja = 'Tanggal mulai bekerja wajib diisi'
  }

  const cleanBni = digitsOnly(data.no_rekening_bni)
  if (!cleanBni) {
    errors.no_rekening_bni = 'Nomor Rekening BNI wajib diisi'
  } else if (!/^\d{8,16}$/.test(cleanBni)) {
    errors.no_rekening_bni = `Nomor Rekening BNI wajib 8–16 digit angka (saat ini ${cleanBni.length} digit)`
  }

  return errors
}

export function getSectionCompletionStats(
  data: RelawanBiodata,
  options?: { hasPendingPhotoFile?: boolean }
) {
  const hasPhoto =
    isValidRelawanPhotoUrl(data.foto_url) || Boolean(options?.hasPendingPhotoFile)
  const partADone =
    hasPhoto &&
    Boolean(data.nama_lengkap.trim()) &&
    /^\d{16}$/.test(digitsOnly(data.nik)) &&
    /^\d{16}$/.test(digitsOnly(data.no_kk)) &&
    JENIS_KELAMIN_OPTIONS.includes(data.jenis_kelamin as any) &&
    Boolean(data.tempat_lahir.trim()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.tanggal_lahir) &&
    Boolean(data.nama_ibu_kandung.trim()) &&
    isValidRelawanEmail(data.email) &&
    /^(08|628)\d{7,13}$/.test(digitsOnly(data.no_hp))

  const partBDone =
    data.alamat_domisili.trim().length >= 8 &&
    Boolean(data.status_perkawinan.trim()) &&
    (!digitsOnly(data.kode_pos) || /^\d{5}$/.test(digitsOnly(data.kode_pos)))

  const cleanEdu = data.pendidikan_terakhir.trim()
  const partCDone = Boolean(cleanEdu) && cleanEdu.toLowerCase() !== 'lainnya'

  const partDDone =
    Boolean(data.divisi_penugasan.trim()) &&
    Boolean(String(data.status_keaktifan || '').trim()) &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.tanggal_mulai_bekerja) &&
    /^\d{8,16}$/.test(digitsOnly(data.no_rekening_bni))

  const completedCount = [partADone, partBDone, partCDone, partDDone].filter(Boolean).length

  return {
    partADone,
    partBDone,
    partCDone,
    partDDone,
    completedCount,
    totalParts: 4,
    percent: Math.round((completedCount / 4) * 100),
  }
}

export function clearLegacyRelawanLocalStorage(): void {
  if (typeof window === 'undefined') return
  const keys = ['sppg_relawan_list', 'relawan_sppg_data', 'sppg_relawan_sppg_cache']
  for (const k of keys) {
    try {
      localStorage.removeItem(k)
    } catch {
      // ignore
    }
  }
}

export async function checkDuplicateRelawanNik(
  nikInput: string,
  excludeId?: string
): Promise<{ isDuplicate: boolean; existingName: string | null }> {
  const cleanNik = digitsOnly(nikInput)
  if (!/^\d{16}$/.test(cleanNik)) {
    return { isDuplicate: false, existingName: null }
  }
  try {
    let query = supabase
      .from('relawan_sppg')
      .select('id, nama_lengkap, nik')
      .eq('nik', cleanNik)
      .limit(2)
    if (excludeId) {
      query = query.neq('id', excludeId)
    }
    const { data, error } = await query
    if (error || !data || data.length === 0) {
      return { isDuplicate: false, existingName: null }
    }
    return {
      isDuplicate: true,
      existingName: String(data[0].nama_lengkap || 'Relawan Terdaftar'),
    }
  } catch {
    return { isDuplicate: false, existingName: null }
  }
}

export async function resetAllRelawanSppg(): Promise<void> {
  clearLegacyRelawanLocalStorage()
  const { error } = await supabase
    .from('relawan_sppg')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000')
  if (error) {
    throw new Error(error.message || 'Gagal mereset data relawan di Supabase')
  }
}

function normalizeDateStr(val: unknown): string {
  if (val === null || val === undefined || val === '') return ''
  const s = String(val).trim()
  if (!s) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const dmYMatch = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/)
  if (dmYMatch) {
    return `${dmYMatch[3]}-${dmYMatch[2].padStart(2, '0')}-${dmYMatch[1].padStart(2, '0')}`
  }
  return s.slice(0, 10)
}

export interface RelawanSupabasePayload {
  nama_lengkap: string
  nik: string
  no_kk: string | null
  jenis_kelamin: string
  tempat_lahir: string | null
  tanggal_lahir: string | null
  nama_ibu_kandung: string | null
  email: string
  no_hp: string | null
  alamat_domisili: string | null
  kode_pos: string | null
  status_perkawinan: string
  golongan_darah: string | null
  npwp: string | null
  pendidikan_terakhir: string
  divisi_penugasan: string
  status_keaktifan: 'Aktif' | 'Cuti' | 'Nonaktif'
  tanggal_mulai_bekerja: string | null
  no_rekening_bni: string | null
  foto_url: string | null
}

/**
 * Exact 20 official database columns on `public.relawan_sppg`
 */
export function buildRelawanSupabasePayload(
  item: Partial<RelawanBiodata> & Record<string, any>
): RelawanSupabasePayload {
  const emailTrim = String(item.email || '').trim().toLowerCase()
  const kodePosTrim = digitsOnly(item.kode_pos)
  const golDarahTrim = String(item.golongan_darah || '').trim()
  const npwpTrim = String(item.npwp || '').trim()
  const rekTrim = digitsOnly(item.no_rekening_bni)
  const fotoTrim = String(item.foto_url || '').trim()
  const rawAlamat = item.alamat_domisili ?? item.alamat ?? ''
  const rawDivisi = item.divisi_penugasan ?? item.divisi ?? DIVISI_RELAWAN_SPPG_19[0]
  const rawStatus = item.status_keaktifan ?? item.status ?? 'Aktif'
  const rawMulai = item.tanggal_mulai_bekerja ?? item.mulai_bekerja ?? ''

  return {
    nama_lengkap: formatNamaKapitalRapi(item.nama_lengkap || ''),
    nik: digitsOnly(item.nik),
    no_kk: digitsOnly(item.no_kk) || null,
    jenis_kelamin: item.jenis_kelamin || 'Laki-laki',
    tempat_lahir: String(item.tempat_lahir || '').trim() || null,
    tanggal_lahir: normalizeDateStr(item.tanggal_lahir) || null,
    nama_ibu_kandung: item.nama_ibu_kandung
      ? formatNamaKapitalRapi(item.nama_ibu_kandung)
      : null,
    email: emailTrim,
    no_hp: digitsOnly(item.no_hp) || null,
    alamat_domisili: String(rawAlamat).trim() || null,
    kode_pos: kodePosTrim || null,
    status_perkawinan: String(item.status_perkawinan || '').trim() || 'Belum Kawin',
    golongan_darah: golDarahTrim || null,
    npwp: npwpTrim || null,
    pendidikan_terakhir:
      String(item.pendidikan_terakhir || '').trim().replace(/\s+/g, ' ') || 'SMA/SMK',
    divisi_penugasan: String(rawDivisi).trim() || DIVISI_RELAWAN_SPPG_19[0],
    status_keaktifan: normalizeStatusRelawan(rawStatus),
    tanggal_mulai_bekerja: normalizeDateStr(rawMulai) || null,
    no_rekening_bni: rekTrim || null,
    foto_url: fotoTrim || null,
  }
}
