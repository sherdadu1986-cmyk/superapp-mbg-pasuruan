import * as XLSX from 'xlsx'
import imageCompression from 'browser-image-compression'
import { supabase } from './supabase'

export const PENERIMAAN_TABLE = 'penerimaan_barang'
export const PENERIMAAN_BUCKET = 'penerimaan-barang'
const LS_PENERIMAAN_KEY = 'sppg_penerimaan_barang_cache_v1'

export const KATEGORI_BARANG_OPTIONS = [
  'Protein Hewani (Ayam/Ikan/Telur)',
  'Sayur & Buah',
  'Beras & Sembako',
  'Bumbu & Rempah',
  'Susu & Minuman',
  'Kemasan & Lainnya'
] as const

export const SATUAN_BARANG_OPTIONS = [
  'kg',
  'gram',
  'liter',
  'ikat',
  'dus',
  'pack',
  'krat',
  'pcs'
] as const

export const KONDISI_BARANG_OPTIONS = [
  'Layak / Segar',
  'Kurang Segar (Sortir)',
  'Ditolak / Retur'
] as const

export type KategoriBarang = (typeof KATEGORI_BARANG_OPTIONS)[number]
export type SatuanBarang = (typeof SATUAN_BARANG_OPTIONS)[number]
export type KondisiBarang = (typeof KONDISI_BARANG_OPTIONS)[number]

export const SARAN_BAHAN_CEPAT: ReadonlyArray<{
  chip: string
  nama_barang: string
  kategori: KategoriBarang
  satuan: SatuanBarang
}> = [
  {
    chip: 'Ayam',
    nama_barang: 'DAGING AYAM SEGAR',
    kategori: 'Protein Hewani (Ayam/Ikan/Telur)',
    satuan: 'kg'
  },
  {
    chip: 'Ikan',
    nama_barang: 'IKAN LELE / PATIN SEGAR',
    kategori: 'Protein Hewani (Ayam/Ikan/Telur)',
    satuan: 'kg'
  },
  {
    chip: 'Telur',
    nama_barang: 'TELUR AYAM RAS',
    kategori: 'Protein Hewani (Ayam/Ikan/Telur)',
    satuan: 'kg'
  },
  {
    chip: 'Beras',
    nama_barang: 'BERAS MEDIUM',
    kategori: 'Beras & Sembako',
    satuan: 'kg'
  },
  {
    chip: 'Sayur',
    nama_barang: 'SAYUR SEGAR (BAYAM / SAWI / WORTEL)',
    kategori: 'Sayur & Buah',
    satuan: 'ikat'
  },
  {
    chip: 'Bumbu',
    nama_barang: 'BUMBU DAPUR (BAWANG MERAH / PUTIH)',
    kategori: 'Bumbu & Rempah',
    satuan: 'kg'
  }
]

export const SARAN_SUPPLIER_DEFAULT = [
  'Pasar Induk Wonorejo',
  'Pemasok Ayam & Daging Lokal',
  'Agen Telur & Sembako',
  'Kelompok Tani Sayur',
  'Distributor Susu & Minuman'
] as const

export interface PenerimaanBarangRecord {
  id: string
  created_at: string
  tanggal_terima: string // YYYY-MM-DD
  waktu_terima: string // HH:mm
  kode_transaksi: string
  supplier: string
  penerima_pic: string
  kategori: string
  nama_barang: string
  jumlah: number
  satuan: string
  kondisi: string
  catatan: string
  foto_bukti_url: string
  isLocalFallback?: boolean
}

export interface PenerimaanItemDraft {
  tempId: string
  kategori: string
  nama_barang: string
  jumlah: string
  satuan: string
  kondisi: string
}

export interface PhotoProofItem {
  id: string
  file: File
  previewUrl: string
}

export function getJakartaDateIso(offsetDays = 0): string {
  const now = new Date()
  if (offsetDays !== 0) {
    now.setDate(now.getDate() + offsetDays)
  }
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

export function getJakartaTimeHHmm(): string {
  return new Date()
    .toLocaleTimeString('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
    .replace('.', ':')
}

export function formatIndonesianDateHeader(isoDate: string): string {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return isoDate || '-'
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

export function parsePhotoUrls(raw?: string | null): string[] {
  const s = String(raw ?? '').trim()
  if (!s) return []
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s)
      if (Array.isArray(parsed)) {
        return parsed.map((u) => String(u || '').trim()).filter(Boolean)
      }
    } catch {}
  }
  return [s]
}

export function serializePhotoUrls(urls: string[]): string {
  const clean = urls.map((u) => u.trim()).filter(Boolean)
  if (clean.length === 0) return ''
  if (clean.length === 1) return clean[0]
  return JSON.stringify(clean)
}

export function generateKodeTransaksi(
  tanggalTerima: string,
  existingRows: PenerimaanBarangRecord[]
): string {
  const ymd = (tanggalTerima || getJakartaDateIso()).replace(/-/g, '')
  const prefix = `BM-${ymd}-`
  let maxSeq = 0
  for (const r of existingRows) {
    if (String(r.kode_transaksi || '').startsWith(prefix)) {
      const numPart = Number(String(r.kode_transaksi).slice(prefix.length))
      if (!Number.isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`
}

function readLocalCache(): PenerimaanBarangRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LS_PENERIMAAN_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeLocalCache(rows: PenerimaanBarangRecord[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LS_PENERIMAAN_KEY, JSON.stringify(rows))
  } catch (err) {
    console.warn('Gagal menulis cache penerimaan barang:', err)
  }
}

function normalizeRow(raw: any, isLocalFallback = false): PenerimaanBarangRecord {
  return {
    id: String(raw.id || ''),
    created_at: String(raw.created_at || new Date().toISOString()),
    tanggal_terima: String(raw.tanggal_terima || '').slice(0, 10),
    waktu_terima: String(raw.waktu_terima || '00:00'),
    kode_transaksi: String(raw.kode_transaksi || '-'),
    supplier: String(raw.supplier || '-'),
    penerima_pic: String(raw.penerima_pic || '-'),
    kategori: String(raw.kategori || KATEGORI_BARANG_OPTIONS[0]),
    nama_barang: String(raw.nama_barang || '-'),
    jumlah: Number(raw.jumlah || 0),
    satuan: String(raw.satuan || 'kg'),
    kondisi: String(raw.kondisi || 'Layak / Segar'),
    catatan: String(raw.catatan || ''),
    foto_bukti_url: String(raw.foto_bukti_url || ''),
    isLocalFallback: isLocalFallback || Boolean(raw.isLocalFallback)
  }
}

export async function fetchPenerimaanBarang(): Promise<{
  records: PenerimaanBarangRecord[]
  cloudReady: boolean
  cloudError?: string
}> {
  const localRows = readLocalCache().map((r) => normalizeRow(r, true))

  try {
    const { data, error } = await supabase
      .from(PENERIMAAN_TABLE)
      .select('*')
      .order('tanggal_terima', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1000)

    if (error) {
      return {
        records: localRows,
        cloudReady: false,
        cloudError: error.message
      }
    }

    const cloudRows = (data || []).map((r) => normalizeRow(r, false))
    const mergedMap = new Map<string, PenerimaanBarangRecord>()
    for (const r of cloudRows) {
      mergedMap.set(r.id, r)
    }
    for (const r of localRows) {
      if (r.isLocalFallback && !mergedMap.has(r.id)) {
        mergedMap.set(r.id, r)
      }
    }

    const merged = Array.from(mergedMap.values()).sort((a, b) => {
      if (a.tanggal_terima !== b.tanggal_terima) {
        return b.tanggal_terima.localeCompare(a.tanggal_terima)
      }
      return b.created_at.localeCompare(a.created_at)
    })

    return { records: merged, cloudReady: true }
  } catch (err: any) {
    return {
      records: localRows,
      cloudReady: false,
      cloudError: err?.message || 'Gagal menghubungi Supabase'
    }
  }
}

async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Gagal membaca gambar'))
    reader.readAsDataURL(file)
  })
}

async function uploadSinglePhotoProof(
  file: File,
  tanggalTerima: string,
  kodeTransaksi: string,
  index: number
): Promise<{ url: string; uploadedToCloud: boolean; errorMsg?: string }> {
  let processedFile: Blob = file
  try {
    processedFile = await imageCompression(file, {
      maxSizeMB: 0.65,
      maxWidthOrHeight: 1400,
      useWebWorker: true
    })
  } catch {
    processedFile = file
  }

  const cleanDate = (tanggalTerima || getJakartaDateIso()).replace(/[^0-9-]/g, '')
  const cleanCode = kodeTransaksi.replace(/[^a-zA-Z0-9_-]/g, '')
  const path = `${cleanDate}/${cleanCode}_${index + 1}_${Date.now()}.jpg`

  try {
    const { data, error } = await supabase.storage
      .from(PENERIMAAN_BUCKET)
      .upload(path, processedFile, {
        contentType: processedFile.type || 'image/jpeg',
        cacheControl: '3600',
        upsert: true
      })

    if (!error && data) {
      const { data: pub } = supabase.storage
        .from(PENERIMAAN_BUCKET)
        .getPublicUrl(data.path || path)
      if (pub?.publicUrl) {
        return { url: pub.publicUrl, uploadedToCloud: true }
      }
    }

    const fallbackUrl = await fileToDataUrl(processedFile)
    return {
      url: fallbackUrl,
      uploadedToCloud: false,
      errorMsg: error?.message || 'Bucket storage belum tersedia'
    }
  } catch (err: any) {
    const fallbackUrl = await fileToDataUrl(processedFile)
    return {
      url: fallbackUrl,
      uploadedToCloud: false,
      errorMsg: err?.message || 'Upload storage gagal'
    }
  }
}

export async function saveBatchPenerimaanBarang(input: {
  tanggal_terima: string
  waktu_terima: string
  kode_transaksi: string
  supplier: string
  penerima_pic: string
  catatan: string
  photos: File[]
  items: Array<{
    kategori: string
    nama_barang: string
    jumlah: number
    satuan: string
    kondisi: string
  }>
}): Promise<{
  records: PenerimaanBarangRecord[]
  savedToCloud: boolean
  storageUploaded: boolean
  warningMessage?: string
}> {
  const uploadedUrls: string[] = []
  let storageUploadedAll = input.photos.length === 0
  let storageWarning = ''

  if (input.photos.length > 0) {
    let anyCloudSuccess = false
    for (let i = 0; i < Math.min(3, input.photos.length); i++) {
      const res = await uploadSinglePhotoProof(
        input.photos[i],
        input.tanggal_terima,
        input.kode_transaksi,
        i
      )
      if (res.url) uploadedUrls.push(res.url)
      if (res.uploadedToCloud) {
        anyCloudSuccess = true
      } else if (res.errorMsg) {
        storageWarning = res.errorMsg
      }
    }
    storageUploadedAll = anyCloudSuccess
  }

  const fotoUrlString = serializePhotoUrls(uploadedUrls)
  const payloads = input.items.map((item) => ({
    tanggal_terima: input.tanggal_terima,
    waktu_terima: input.waktu_terima || getJakartaTimeHHmm(),
    kode_transaksi: input.kode_transaksi,
    supplier: input.supplier.trim(),
    penerima_pic: input.penerima_pic.trim(),
    kategori: item.kategori,
    nama_barang: item.nama_barang.trim().toUpperCase(),
    jumlah: Number(item.jumlah),
    satuan: item.satuan,
    kondisi: item.kondisi,
    catatan: input.catatan.trim(),
    foto_bukti_url: fotoUrlString
  }))

  try {
    const { data, error } = await supabase
      .from(PENERIMAAN_TABLE)
      .insert(payloads)
      .select()

    if (!error && data) {
      const saved = (data || []).map((r) => normalizeRow(r, false))
      return {
        records: saved,
        savedToCloud: true,
        storageUploaded: storageUploadedAll,
        warningMessage:
          !storageUploadedAll && storageWarning
            ? `Data tersimpan di database, namun Storage '${PENERIMAAN_BUCKET}' belum siap (${storageWarning}).`
            : undefined
      }
    }

    // Local fallback when DB table hasn't been created yet
    const nowIso = new Date().toISOString()
    const localSaved: PenerimaanBarangRecord[] = payloads.map((p, idx) => ({
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `local-bm-${Date.now()}-${idx}`,
      created_at: nowIso,
      ...p,
      isLocalFallback: true
    }))
    const existing = readLocalCache()
    writeLocalCache([...localSaved, ...existing])

    return {
      records: localSaved,
      savedToCloud: false,
      storageUploaded: storageUploadedAll,
      warningMessage:
        error?.message ||
        'Tabel Supabase `penerimaan_barang` belum tersedia; tersimpan di penyimpanan lokal browser.'
    }
  } catch (err: any) {
    const nowIso = new Date().toISOString()
    const localSaved: PenerimaanBarangRecord[] = payloads.map((p, idx) => ({
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `local-bm-${Date.now()}-${idx}`,
      created_at: nowIso,
      ...p,
      isLocalFallback: true
    }))
    const existing = readLocalCache()
    writeLocalCache([...localSaved, ...existing])

    return {
      records: localSaved,
      savedToCloud: false,
      storageUploaded: storageUploadedAll,
      warningMessage:
        err?.message || 'Koneksi cloud bermasalah; tersimpan di browser.'
    }
  }
}

export async function updatePenerimaanBarangRow(
  record: PenerimaanBarangRecord,
  patch: Partial<
    Pick<
      PenerimaanBarangRecord,
      | 'tanggal_terima'
      | 'waktu_terima'
      | 'supplier'
      | 'penerima_pic'
      | 'kategori'
      | 'nama_barang'
      | 'jumlah'
      | 'satuan'
      | 'kondisi'
      | 'catatan'
    >
  >
): Promise<PenerimaanBarangRecord> {
  const cleanPatch = {
    ...patch,
    ...(patch.nama_barang !== undefined
      ? { nama_barang: String(patch.nama_barang).trim().toUpperCase() }
      : {}),
    ...(patch.supplier !== undefined
      ? { supplier: String(patch.supplier).trim() }
      : {}),
    ...(patch.penerima_pic !== undefined
      ? { penerima_pic: String(patch.penerima_pic).trim() }
      : {}),
    ...(patch.jumlah !== undefined ? { jumlah: Number(patch.jumlah) } : {})
  }

  if (record.isLocalFallback) {
    const existing = readLocalCache()
    const updated = existing.map((r) =>
      r.id === record.id ? normalizeRow({ ...r, ...cleanPatch }, true) : r
    )
    writeLocalCache(updated)
    const found = updated.find((r) => r.id === record.id)
    return found || normalizeRow({ ...record, ...cleanPatch }, true)
  }

  const { data, error } = await supabase
    .from(PENERIMAAN_TABLE)
    .update(cleanPatch)
    .eq('id', record.id)
    .select()
    .single()

  if (error) throw error
  return normalizeRow(data, false)
}

export async function deletePenerimaanBarangRow(
  record: PenerimaanBarangRecord
): Promise<boolean> {
  if (record.isLocalFallback) {
    const remaining = readLocalCache().filter((r) => r.id !== record.id)
    writeLocalCache(remaining)
    return true
  }

  try {
    const { error } = await supabase
      .from(PENERIMAAN_TABLE)
      .delete()
      .eq('id', record.id)
    if (error) {
      console.error('Delete penerimaan_barang error:', error)
      return false
    }
    const remaining = readLocalCache().filter((r) => r.id !== record.id)
    writeLocalCache(remaining)
    return true
  } catch (err) {
    console.error('Delete penerimaan_barang exception:', err)
    return false
  }
}

export function exportPenerimaanBarangExcel(
  records: PenerimaanBarangRecord[],
  filterTag: string
): string {
  const headers = [
    'No',
    'Tanggal Terima',
    'Jam',
    'Kode Transaksi',
    'Kategori',
    'Nama Barang',
    'Jumlah',
    'Satuan',
    'Supplier',
    'Kondisi',
    'PIC Penerima',
    'Catatan'
  ]

  const rows = records.map((r, idx) => [
    idx + 1,
    r.tanggal_terima,
    r.waktu_terima,
    r.kode_transaksi,
    r.kategori,
    r.nama_barang,
    Number(r.jumlah || 0),
    r.satuan,
    r.supplier,
    r.kondisi,
    r.penerima_pic,
    r.catatan || ''
  ])

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  ws['!autofilter'] = { ref: 'A1:L1' }
  ws['!cols'] = [
    { wch: 6 },  // No
    { wch: 14 }, // Tanggal
    { wch: 8 },  // Jam
    { wch: 18 }, // Kode
    { wch: 28 }, // Kategori
    { wch: 28 }, // Nama Barang
    { wch: 10 }, // Jumlah
    { wch: 10 }, // Satuan
    { wch: 24 }, // Supplier
    { wch: 20 }, // Kondisi
    { wch: 20 }, // PIC
    { wch: 26 }  // Catatan
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Barang Masuk')

  const cleanTag = (filterTag || getJakartaDateIso())
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
  const filename = `Rekap_Barang_Masuk_SPPG_${cleanTag}.xlsx`
  XLSX.writeFile(wb, filename)
  return filename
}
