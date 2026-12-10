import { supabase } from './supabase'
import type { GiziValues } from '@/components/ahli-gizi/PamfletPosterCanvas'

export const ARSIP_MENU_TABLE = 'arsip_menu_gizi'
export const PAMFLET_BUCKET = 'pamflet-menu'
const LS_ARSIP_MENU_KEY = 'sppg_arsip_menu_gizi_cache_v1'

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
  isLocalFallback?: boolean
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

  const todayRecord =
    records.find((r) => r.tanggal_menu === todayIso) || null
  const previousRecord =
    records.find((r) => r.tanggal_menu < todayIso) ||
    records.find((r) => r.tanggal_menu !== todayIso) ||
    null

  return {
    todayIso,
    todayRecord,
    previousRecord,
    cloudReady,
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
}): Promise<{
  record: ArsipMenuGiziRecord
  savedToCloud: boolean
  storageUploaded: boolean
  warningMessage?: string
}> {
  const cleanItems = input.items
    .map((m) => m.trim())
    .filter((m) => m.length > 0 && m !== '-')

  const filePath = `menu-${input.tanggalMenu}.png`
  let finalPosterUrl = input.pngDataUrl
  let storageUploaded = false
  let storageErrorMsg = ''

  try {
    const res = await fetch(input.pngDataUrl)
    const blob = await res.blob()

    const { error: uploadErr } = await supabase.storage
      .from(PAMFLET_BUCKET)
      .upload(filePath, blob, {
        upsert: true,
        contentType: 'image/png',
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
  const payload = {
    tanggal_menu: input.tanggalMenu,
    hari_tanggal_label: input.hariTanggalLabel,
    items: cleanItems,
    porsi_kecil: input.porsiKecil,
    porsi_besar: input.porsiBesar,
    poster_url: finalPosterUrl,
    caption_wa: input.captionWa,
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
    // Refresh local cache without stale local marker for this date
    const existingLocal = readLocalArsipCache().filter(
      (r) => r.tanggal_menu !== savedRecord.tanggal_menu
    )
    writeLocalArsipCache(sortByTanggalDesc([savedRecord, ...existingLocal]))

    return {
      record: savedRecord,
      savedToCloud: true,
      storageUploaded,
      warningMessage: !storageUploaded
        ? `Arsip tersimpan, tetapi Storage pamflet-menu belum aktif (${storageErrorMsg}).`
        : undefined,
    }
  } catch (err: any) {
    const fallbackRecord = normalizeRecord(
      {
        ...payload,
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
    // Best-effort delete storage object
    try {
      await supabase.storage
        .from(PAMFLET_BUCKET)
        .remove([`menu-${record.tanggal_menu}.png`])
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
