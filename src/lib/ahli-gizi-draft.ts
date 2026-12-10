import type { PamfletMenuData } from '@/components/ahli-gizi/PamfletPosterCanvas'

export const DRAFT_STORAGE_KEY = 'sppg_ahli_gizi_pamflet_draft_v3'
export const DRAFT_ACTIVITY_KEY = 'sppg_ahli_gizi_last_activity_at_v1'
export const LEGACY_DRAFT_KEYS = [
  'sppg_ahli_gizi_pamflet_draft_v1',
  'sppg_ahli_gizi_pamflet_draft_v2',
]
export const DRAFT_EXPIRY_MS = 10 * 60 * 1000 // 10 menit (600.000 ms)

export interface StoredDraftEnvelope {
  data: Partial<PamfletMenuData>
  lastActivityAt?: number
}

export function isDraftExpired(
  lastActivityAt: number | null,
  now = Date.now(),
  expiryMs = DRAFT_EXPIRY_MS
): boolean {
  if (lastActivityAt === null || !Number.isFinite(lastActivityAt)) {
    return false
  }
  return now - lastActivityAt >= expiryMs
}

export function readLastActivityAt(): number | null {
  if (typeof window === 'undefined') return null
  try {
    const rawTs = localStorage.getItem(DRAFT_ACTIVITY_KEY)
    if (rawTs) {
      const n = Number(rawTs)
      if (Number.isFinite(n) && n > 0) return n
    }
    const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY)
    if (rawDraft) {
      const parsed = JSON.parse(rawDraft) as StoredDraftEnvelope
      if (
        typeof parsed?.lastActivityAt === 'number' &&
        Number.isFinite(parsed.lastActivityAt)
      ) {
        return parsed.lastActivityAt
      }
    }
    return null
  } catch {
    return null
  }
}

export function touchDraftActivity(now = Date.now()): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(DRAFT_ACTIVITY_KEY, String(now))
  } catch {
    // ignore storage errors
  }
}

export function clearAllPamfletDraftStorage(): void {
  if (typeof window === 'undefined') return
  const keys = [DRAFT_STORAGE_KEY, DRAFT_ACTIVITY_KEY, ...LEGACY_DRAFT_KEYS]
  for (const key of keys) {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
    try {
      sessionStorage.removeItem(key)
    } catch {
      // ignore
    }
  }
}

export function hasNonDefaultDraftData(data: PamfletMenuData): boolean {
  if (data.foodPhotoUrl && data.foodPhotoUrl !== '/menu-today.png') return true
  if (data.watermarkUrl && data.watermarkUrl.trim().length > 0) return true
  if (data.logoUrl && data.logoUrl !== '/logo-bgn.png') return true
  if (
    data.menuItems.some((m) => {
      const t = m.trim()
      return t.length > 0 && t !== '-'
    })
  ) {
    return true
  }
  const giziFields = [
    data.porsiKecil.energi,
    data.porsiKecil.protein,
    data.porsiKecil.lemak,
    data.porsiKecil.karbohidrat,
    data.porsiKecil.serat,
    data.porsiBesar.energi,
    data.porsiBesar.protein,
    data.porsiBesar.lemak,
    data.porsiBesar.karbohidrat,
    data.porsiBesar.serat,
  ]
  return giziFields.some((v) => v.trim() !== '' && v.trim() !== '0')
}
