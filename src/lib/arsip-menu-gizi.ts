import { supabase } from './supabase'
import type { GiziValues, PamfletMenuData } from '@/components/ahli-gizi/PamfletPosterCanvas'
import { compressMenuPamphlet, compressVolunteerPhoto } from '@/utils/imageCompressor'

export const ARSIP_MENU_TABLE = 'arsip_menu_gizi'
export const PAMFLET_BUCKET = 'pamflet-menu'
const LS_ARSIP_MENU_KEY = 'sppg_arsip_menu_gizi_cache_v1'

export type ArsipMenuStatus = 'draft' | 'published'

export interface DraftEditorPayload {
  logoUrl?: string
  tanggal?: string
  foodPhotoUrl?: string
  foodPhotoZoom?: number
  foodPhotoPosX?: number
  foodPhotoPosY?: number
  watermarkUrl?: string
  watermarkOpacity?: number
  menuItems?: string[]
  porsiKecil?: GiziValues
  porsiBesar?: GiziValues
}

export interface ArsipMenuGiziRecord {
  id: string
  created_at: string
  updated_at: string
  tanggal_menu: string // YYYY-MM-DD
  hari_tanggal_label: string
  items: string[]
  porsi_kecil: GiziValues
  porsi_besar: GiziValues
  poster_url: string
  caption_wa: string
  status: ArsipMenuStatus
  draft_payload?: DraftEditorPayload | null
  isLocalFallback?: boolean
}

export interface MenuDraftProgress {
  hasItems: boolean
  hasNutrition: boolean
  hasFoodPhoto: boolean
  completedSteps: number
  totalSteps: number
  missingReasons: string[]
}

const HARI_FULL_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const BULAN_FULL_ID = [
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
  'Desember',
]

export function formatFullTanggalIndonesia(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '-'
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) return isoDate
  const hari = HARI_FULL_ID[dt.getDay()] || ''
  const bulan = BULAN_FULL_ID[m - 1] || ''
  return `${hari}, ${d} ${bulan} ${y}`
}

export function hasUploadedFoodPhoto(url?: string | null): boolean {
  const clean = String(url || '').trim()
  return clean.length > 0 && clean !== '/menu-today.png'
}

function hasPositiveNutritionValues(gizi?: Partial<GiziValues> | null): boolean {
  if (!gizi) return false
  return [gizi.energi, gizi.protein, gizi.lemak, gizi.karbohidrat, gizi.serat].some((raw) => {
    const num = Number(String(raw ?? '0').replace(',', '.').trim())
    return Number.isFinite(num) && num > 0
  })
}

export function getMenuDraftProgress(input: {
  items?: string[]
  porsiKecil?: Partial<GiziValues> | null
  porsiBesar?: Partial<GiziValues> | null
  foodPhotoUrl?: string | null
  posterUrl?: string | null
  status?: ArsipMenuStatus
}): MenuDraftProgress {
  const hasItems = (input.items || []).some((m) => {
    const t = String(m || '').trim()
    return t.length > 0 && t !== '-'
  })
  const hasNutrition =
    hasPositiveNutritionValues(input.porsiKecil) &&
    hasPositiveNutritionValues(input.porsiBesar)
  const hasFoodPhoto =
    hasUploadedFoodPhoto(input.foodPhotoUrl) ||
    (input.status === 'published' && hasUploadedFoodPhoto(input.posterUrl))

  const missingReasons: string[] = []
  if (!hasItems) missingReasons.push('Daftar lauk/item menu belum diisi')
  if (!hasNutrition) missingReasons.push('Angka nilai gizi Porsi Kecil & Porsi Besar belum diisi')
  if (!hasFoodPhoto) missingReasons.push('Foto ompreng belum diupload')

  const completedSteps = [hasItems, hasNutrition, hasFoodPhoto].filter(Boolean).length
  return {
    hasItems,
    hasNutrition,
    hasFoodPhoto,
    completedSteps,
    totalSteps: 3,
    missingReasons,
  }
}

export function getRecordDraftProgress(rec: ArsipMenuGiziRecord): MenuDraftProgress {
  return getMenuDraftProgress({
    items: rec.draft_payload?.menuItems ?? rec.items,
    porsiKecil: rec.draft_payload?.porsiKecil ?? rec.porsi_kecil,
    porsiBesar: rec.draft_payload?.porsiBesar ?? rec.porsi_besar,
    foodPhotoUrl: rec.draft_payload?.foodPhotoUrl,
    posterUrl: rec.poster_url,
    status: rec.status,
  })
}

export function getTodayJakartaIso(): string {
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

function normalizeGizi(raw: any): GiziValues {
  return {
    energi: String(raw?.energi ?? '0'),
    protein: String(raw?.protein ?? '0'),
    lemak: String(raw?.lemak ?? '0'),
    karbohidrat: String(raw?.karbohidrat ?? '0'),
    serat: String(raw?.serat ?? '0'),
  }
}

function normalizeRecord(raw: any, isLocal = false): ArsipMenuGiziRecord {
  const statusVal: ArsipMenuStatus =
    String(raw?.status || 'published').toLowerCase() === 'draft' ? 'draft' : 'published'
  const draftPayload: DraftEditorPayload | null =
    raw?.draft_payload && typeof raw.draft_payload === 'object'
      ? (raw.draft_payload as DraftEditorPayload)
      : null

  return {
    id: String(raw?.id || `local-${raw?.tanggal_menu || Date.now()}`),
    created_at: String(raw?.created_at || new Date().toISOString()),
    updated_at: String(raw?.updated_at || new Date().toISOString()),
    tanggal_menu: String(raw?.tanggal_menu || '').slice(0, 10),
    hari_tanggal_label: String(raw?.hari_tanggal_label || ''),
    items: Array.isArray(raw?.items)
      ? raw.items.map((x: any) => String(x)).filter((x: string) => x.trim() && x !== '-')
      : [],
    porsi_kecil: normalizeGizi(raw?.porsi_kecil),
    porsi_besar: normalizeGizi(raw?.porsi_besar),
    poster_url: String(raw?.poster_url || ''),
    caption_wa: String(raw?.caption_wa || ''),
    status: statusVal,
    draft_payload: draftPayload,
    isLocalFallback: isLocal || Boolean(raw?.isLocalFallback),
  }
}

function readLocalArsipCache(): ArsipMenuGiziRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(LS_ARSIP_MENU_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.map((r) => normalizeRecord(r, Boolean(r?.isLocalFallback)))
      : []
  } catch {
    return []
  }
}

function writeLocalArsipCache(records: ArsipMenuGiziRecord[]): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LS_ARSIP_MENU_KEY, JSON.stringify(records.slice(0, 45)))
  } catch {
    // If large dataUrls hit localStorage quota, store up to 8 newest entries
    try {
      localStorage.setItem(LS_ARSIP_MENU_KEY, JSON.stringify(records.slice(0, 8)))
    } catch {
      // ignore
    }
  }
}

function sortByTanggalDesc(rows: ArsipMenuGiziRecord[]): ArsipMenuGiziRecord[] {
  return [...rows].sort((a, b) => {
    if (a.tanggal_menu !== b.tanggal_menu) {
      return b.tanggal_menu.localeCompare(a.tanggal_menu)
    }
    return b.updated_at.localeCompare(a.updated_at)
  })
}

export async function fetchArsipMenuGiziList(): Promise<{
  records: ArsipMenuGiziRecord[]
  cloudReady: boolean
  cloudError?: string
}> {
  const localRows = readLocalArsipCache()
  try {
    const { data, error } = await supabase
      .from(ARSIP_MENU_TABLE)
      .select('*')
      .order('tanggal_menu', { ascending: false })
      .limit(200)

    if (error) {
      return {
        records: sortByTanggalDesc(localRows),
        cloudReady: false,
        cloudError: error.message,
      }
    }

    const cloudRows = (data || []).map((r) => normalizeRecord(r, false))
    const byDate = new Map<string, ArsipMenuGiziRecord>()
    for (const r of cloudRows) {
      byDate.set(r.tanggal_menu, r)
    }
    for (const r of localRows) {
      if (r.isLocalFallback && !byDate.has(r.tanggal_menu)) {
        byDate.set(r.tanggal_menu, r)
      }
    }

    return {
      records: sortByTanggalDesc(Array.from(byDate.values())),
      cloudReady: true,
    }
  } catch (err: any) {
    return {
      records: sortByTanggalDesc(localRows),
      cloudReady: false,
      cloudError: err?.message || 'Gagal mengambil data arsip menu',
    }
  }
}

export async function fetchTodayAndPreviousMenuGizi(): Promise<{
  todayIso: string
  todayRecord: ArsipMenuGiziRecord | null
  previousRecord: ArsipMenuGiziRecord | null
  cloudReady: boolean
}> {
  const todayIso = getTodayJakartaIso()
  const { records, cloudReady } = await fetchArsipMenuGiziList()
  const publishedRecords = records.filter((r) => r.status === 'published')

  const todayRecord =
    publishedRecords.find((r) => r.tanggal_menu === todayIso) || null
  const previousRecord =
    publishedRecords.find((r) => r.tanggal_menu < todayIso) ||
    publishedRecords.find((r) => r.tanggal_menu !== todayIso) ||
    null

  return {
    todayIso,
    todayRecord,
    previousRecord,
    cloudReady,
  }
}

function isMissingDraftSchemaColumnError(msg: string): boolean {
  const m = msg.toLowerCase()
  return (
    (m.includes('status') || m.includes('draft_payload')) &&
    (m.includes('does not exist') || m.includes('could not find'))
  )
}

async function uploadDataUrlAssetIfNeeded(
  rawUrl: string,
  storagePathPrefix: string
): Promise<string> {
  const clean = String(rawUrl || '').trim()
  if (!clean || !clean.startsWith('data:') || typeof document === 'undefined') {
    return clean
  }
  try {
    const compressed = await compressVolunteerPhoto(clean)
    const filePath = `${storagePathPrefix}.${compressed.extension}`
    const { error: uploadErr } = await supabase.storage
      .from(PAMFLET_BUCKET)
      .upload(filePath, compressed.blob, {
        upsert: true,
        contentType: compressed.mimeType,
        cacheControl: '3600',
      })
    if (!uploadErr) {
      const { data: pubData } = supabase.storage
        .from(PAMFLET_BUCKET)
        .getPublicUrl(filePath)
      if (pubData?.publicUrl) {
        return `${pubData.publicUrl}?t=${Date.now()}`
      }
    }
    return compressed.dataUrl
  } catch {
    return clean
  }
}

export async function saveDraftMenuGizi(input: {
  tanggalMenu: string
  hariTanggalLabel: string
  draftData: PamfletMenuData
  captionWa: string
}): Promise<{
  record: ArsipMenuGiziRecord
  savedToCloud: boolean
  warningMessage?: string
}> {
  const cleanItems = input.draftData.menuItems
    .map((m) => m.trim())
    .filter((m) => m.length > 0 && m !== '-')

  const persistedFoodPhotoUrl = hasUploadedFoodPhoto(input.draftData.foodPhotoUrl)
    ? await uploadDataUrlAssetIfNeeded(
        input.draftData.foodPhotoUrl,
        `draft-food-${input.tanggalMenu}`
      )
    : ''

  const persistedWatermarkUrl = input.draftData.watermarkUrl
    ? await uploadDataUrlAssetIfNeeded(
        input.draftData.watermarkUrl,
        `draft-wm-${input.tanggalMenu}`
      )
    : ''

  const draftPayload: DraftEditorPayload = {
    logoUrl: input.draftData.logoUrl,
    tanggal: input.tanggalMenu,
    foodPhotoUrl: persistedFoodPhotoUrl,
    foodPhotoZoom: input.draftData.foodPhotoZoom,
    foodPhotoPosX: input.draftData.foodPhotoPosX,
    foodPhotoPosY: input.draftData.foodPhotoPosY,
    watermarkUrl: persistedWatermarkUrl,
    watermarkOpacity: input.draftData.watermarkOpacity,
    menuItems: [...input.draftData.menuItems],
    porsiKecil: { ...input.draftData.porsiKecil },
    porsiBesar: { ...input.draftData.porsiBesar },
  }

  const nowIso = new Date().toISOString()
  const payload = {
    tanggal_menu: input.tanggalMenu,
    hari_tanggal_label: input.hariTanggalLabel,
    items: cleanItems,
    porsi_kecil: input.draftData.porsiKecil,
    porsi_besar: input.draftData.porsiBesar,
    poster_url: '',
    caption_wa: input.captionWa,
    status: 'draft' as const,
    draft_payload: draftPayload,
    updated_at: nowIso,
  }

  try {
    const { data, error } = await supabase
      .from(ARSIP_MENU_TABLE)
      .upsert(payload, { onConflict: 'tanggal_menu' })
      .select()
      .single()

    if (error) {
      throw new Error(error.message)
    }

    const savedRecord = normalizeRecord(data, false)
    const existingLocal = readLocalArsipCache().filter(
      (r) => r.tanggal_menu !== savedRecord.tanggal_menu
    )
    writeLocalArsipCache(sortByTanggalDesc([savedRecord, ...existingLocal]))

    return {
      record: savedRecord,
      savedToCloud: true,
    }
  } catch (err: any) {
    const msg = String(err?.message || '')
    const fallbackRecord = normalizeRecord(
      {
        ...payload,
        id: `local-draft-${input.tanggalMenu}`,
        created_at: nowIso,
      },
      true
    )
    const existingLocal = readLocalArsipCache().filter(
      (r) => r.tanggal_menu !== fallbackRecord.tanggal_menu
    )
    writeLocalArsipCache(sortByTanggalDesc([fallbackRecord, ...existingLocal]))

    return {
      record: fallbackRecord,
      savedToCloud: false,
      warningMessage: isMissingDraftSchemaColumnError(msg)
        ? 'Draft tersimpan di browser. Jalankan SQL migration_arsip_menu_gizi_draft.sql di Supabase agar Draft tersinkronisasi antar perangkat.'
        : msg || 'Draft tersimpan di cache lokal browser.',
    }
  }
}

export async function saveArsipMenuGizi(input: {
  pngDataUrl: string
  tanggalMenu: string
  hariTanggalLabel: string
  items: string[]
  porsiKecil: GiziValues
  porsiBesar: GiziValues
  captionWa: string
  draftPayload?: DraftEditorPayload | null
}): Promise<{
  record: ArsipMenuGiziRecord
  savedToCloud: boolean
  storageUploaded: boolean
  compressedSizeKB?: number
  compressedExtension?: 'webp' | 'jpg'
  warningMessage?: string
}> {
  const cleanItems = input.items
    .map((m) => m.trim())
    .filter((m) => m.length > 0 && m !== '-')

  // Compress 1080x1350 PNG -> crisp WebP (0.82) / fallback JPEG (0.85) before cloud upload
  let uploadBlob: Blob
  let uploadContentType = 'image/webp'
  let fileExtension: 'webp' | 'jpg' | 'png' = 'webp'
  let fallbackPosterUrl = input.pngDataUrl
  let compressedSizeKB: number | undefined

  if (typeof document !== 'undefined') {
    try {
      const compressed = await compressMenuPamphlet(input.pngDataUrl)
      uploadBlob = compressed.blob
      uploadContentType = compressed.mimeType
      fileExtension = compressed.extension
      fallbackPosterUrl = compressed.dataUrl
      compressedSizeKB = compressed.sizeKB
    } catch {
      const res = await fetch(input.pngDataUrl)
      uploadBlob = await res.blob()
      uploadContentType = 'image/png'
      fileExtension = 'png'
    }
  } else {
    const res = await fetch(input.pngDataUrl)
    uploadBlob = await res.blob()
    uploadContentType = 'image/png'
    fileExtension = 'png'
  }

  const filePath = `menu-${input.tanggalMenu}.${fileExtension}`
  let finalPosterUrl = fallbackPosterUrl
  let storageUploaded = false
  let storageErrorMsg = ''

  try {
    const { error: uploadErr } = await supabase.storage
      .from(PAMFLET_BUCKET)
      .upload(filePath, uploadBlob, {
        upsert: true,
        contentType: uploadContentType,
        cacheControl: '3600',
      })

    if (uploadErr) {
      storageErrorMsg = uploadErr.message
    } else {
      const { data: pubData } = supabase.storage
        .from(PAMFLET_BUCKET)
        .getPublicUrl(filePath)
      if (pubData?.publicUrl) {
        finalPosterUrl = `${pubData.publicUrl}?t=${Date.now()}`
        storageUploaded = true
      }
    }
  } catch (err: any) {
    storageErrorMsg = err?.message || 'Gagal mengunggah gambar ke Storage'
  }

  const nowIso = new Date().toISOString()
  const basePayload = {
    tanggal_menu: input.tanggalMenu,
    hari_tanggal_label: input.hariTanggalLabel,
    items: cleanItems,
    porsi_kecil: input.porsiKecil,
    porsi_besar: input.porsiBesar,
    poster_url: finalPosterUrl,
    caption_wa: input.captionWa,
    updated_at: nowIso,
  }
  const fullPayload = {
    ...basePayload,
    status: 'published' as const,
    draft_payload: input.draftPayload ?? null,
  }

  try {
    let { data, error } = await supabase
      .from(ARSIP_MENU_TABLE)
      .upsert(fullPayload, { onConflict: 'tanggal_menu' })
      .select()
      .single()

    if (error && isMissingDraftSchemaColumnError(error.message)) {
      const retry = await supabase
        .from(ARSIP_MENU_TABLE)
        .upsert(basePayload, { onConflict: 'tanggal_menu' })
        .select()
        .single()
      data = retry.data
      error = retry.error
    }

    if (error) {
      throw new Error(error.message)
    }

    const savedRecord = normalizeRecord(data, false)
    // Refresh local cache without stale local marker for this date
    const existingLocal = readLocalArsipCache().filter(
      (r) => r.tanggal_menu !== savedRecord.tanggal_menu
    )
    writeLocalArsipCache(sortByTanggalDesc([savedRecord, ...existingLocal]))

    return {
      record: savedRecord,
      savedToCloud: true,
      storageUploaded,
      compressedSizeKB,
      compressedExtension: fileExtension === 'jpg' ? 'jpg' : 'webp',
      warningMessage: !storageUploaded
        ? `Arsip tersimpan, tetapi Storage pamflet-menu belum aktif (${storageErrorMsg}).`
        : undefined,
    }
  } catch (err: any) {
    const fallbackRecord = normalizeRecord(
      {
        ...fullPayload,
        id: `local-${input.tanggalMenu}`,
        created_at: nowIso,
      },
      true
    )
    const existingLocal = readLocalArsipCache().filter(
      (r) => r.tanggal_menu !== fallbackRecord.tanggal_menu
    )
    writeLocalArsipCache(sortByTanggalDesc([fallbackRecord, ...existingLocal]))

    return {
      record: fallbackRecord,
      savedToCloud: false,
      storageUploaded,
      compressedSizeKB,
      compressedExtension: fileExtension === 'jpg' ? 'jpg' : 'webp',
      warningMessage:
        err?.message ||
        storageErrorMsg ||
        'Tabel arsip_menu_gizi belum aktif; tersimpan di cache lokal browser.',
    }
  }
}

export async function deleteArsipMenuGiziRow(
  record: ArsipMenuGiziRecord
): Promise<{ deletedFromCloud: boolean; error?: string }> {
  // Always clean local cache
  const existingLocal = readLocalArsipCache().filter(
    (r) => r.id !== record.id && r.tanggal_menu !== record.tanggal_menu
  )
  writeLocalArsipCache(existingLocal)

  if (record.isLocalFallback) {
    return { deletedFromCloud: false }
  }

  try {
    // Best-effort delete storage object (.webp, .jpg, .png)
    try {
      await supabase.storage
        .from(PAMFLET_BUCKET)
        .remove([
          `menu-${record.tanggal_menu}.webp`,
          `menu-${record.tanggal_menu}.jpg`,
          `menu-${record.tanggal_menu}.png`,
        ])
    } catch {
      // ignore storage cleanup errors
    }

    const { error } = await supabase
      .from(ARSIP_MENU_TABLE)
      .delete()
      .eq('tanggal_menu', record.tanggal_menu)

    if (error) {
      return { deletedFromCloud: false, error: error.message }
    }
    return { deletedFromCloud: true }
  } catch (err: any) {
    return {
      deletedFromCloud: false,
      error: err?.message || 'Gagal menghapus arsip di cloud',
    }
  }
}

export async function downloadPosterUrlAsPng(
  posterUrl: string,
  filename: string
): Promise<void> {
  let srcUrl = posterUrl
  let revokeAfter = false

  if (!srcUrl.startsWith('data:')) {
    const res = await fetch(srcUrl)
    const blob = await res.blob()
    srcUrl = URL.createObjectURL(blob)
    revokeAfter = true
  }

  const pngHref = await new Promise<string>((resolve) => {
    const img = new window.Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth || 1080
      canvas.height = img.naturalHeight || 1350
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(srcUrl)
        return
      }
      ctx.drawImage(img, 0, 0)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => resolve(srcUrl)
    img.src = srcUrl
  })

  const link = document.createElement('a')
  link.download = filename
  link.href = pngHref
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  if (revokeAfter) {
    URL.revokeObjectURL(srcUrl)
  }
}
