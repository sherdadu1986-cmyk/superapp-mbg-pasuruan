import { supabase } from './supabase'

const CLEANUP_LAST_RUN_KEY = 'sppg_laporan_cleanup_last_run_v1'
const LAPORAN_BUCKET = 'laporan-relawan'
const PAMFLET_BUCKET = 'pamflet-menu'
const ONE_DAY_MS = 24 * 60 * 60 * 1000
export const SUPABASE_FREE_QUOTA_BYTES = 1024 * 1024 * 1024 // 1 GB

export interface CloudStorageSummary {
  totalBytes: number
  totalFiles: number
  quotaBytes: number
  usagePercent: number
  laporanBytes: number
  laporanFiles: number
  pamfletBytes: number
  pamfletFiles: number
  isLiveBucketScan: boolean
}

export function getCutoffDateIso(retentionDays = 60): string {
  const now = new Date()
  const cutoff = new Date(now.getTime() - retentionDays * ONE_DAY_MS)
  return cutoff.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

function extractStoragePathFromUrl(
  url: string,
  bucketName: string
): string | null {
  if (!url || url.startsWith('data:')) return null
  const cleanUrl = url.split('?')[0]
  const marker = `/storage/v1/object/public/${bucketName}/`
  const idx = cleanUrl.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(cleanUrl.slice(idx + marker.length))
}

/**
 * Pembersihan otomatis foto Laporan Relawan > 60 hari di Supabase Storage.
 * Berjalan maksimal 1x setiap 24 jam per browser (dicek via localStorage).
 */
export async function cleanupOldVolunteerPhotos(
  retentionDays = 60
): Promise<{
  ran: boolean
  deletedFiles: number
}> {
  if (typeof window === 'undefined') {
    return { ran: false, deletedFiles: 0 }
  }

  try {
    const lastRunRaw = localStorage.getItem(CLEANUP_LAST_RUN_KEY)
    const lastRunTs = lastRunRaw ? Number(lastRunRaw) : 0
    if (lastRunTs && Date.now() - lastRunTs < ONE_DAY_MS) {
      return { ran: false, deletedFiles: 0 }
    }
  } catch {
    // proceed if localStorage inaccessible
  }

  const cutoffIso = getCutoffDateIso(retentionDays)
  const pathsToRemove = new Set<string>()

  try {
    // 1. Scan date-prefixed folders inside `laporan-relawan` bucket
    const { data: rootEntries, error: rootErr } = await supabase.storage
      .from(LAPORAN_BUCKET)
      .list('', { limit: 250, sortBy: { column: 'name', order: 'asc' } })

    if (!rootErr && Array.isArray(rootEntries)) {
      for (const entry of rootEntries) {
        if (!entry?.name) continue
        // Folder pattern YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}$/.test(entry.name)) {
          if (entry.name < cutoffIso) {
            const { data: children } = await supabase.storage
              .from(LAPORAN_BUCKET)
              .list(entry.name, { limit: 500 })
            if (Array.isArray(children)) {
              for (const child of children) {
                if (child?.name) {
                  pathsToRemove.add(`${entry.name}/${child.name}`)
                }
              }
            }
          }
        } else if (entry.created_at) {
          const createdDate = String(entry.created_at).slice(0, 10)
          if (/^\d{4}-\d{2}-\d{2}$/.test(createdDate) && createdDate < cutoffIso) {
            pathsToRemove.add(entry.name)
          }
        }
      }
    }

    // 2. Also inspect database records older than retentionDays
    const { data: oldRows } = await supabase
      .from('laporan_relawan')
      .select('id, tanggal_laporan, kode_foto, image_url')
      .lt('tanggal_laporan', cutoffIso)
      .limit(300)

    if (Array.isArray(oldRows)) {
      for (const row of oldRows) {
        const parsedPath = extractStoragePathFromUrl(
          row.image_url || '',
          LAPORAN_BUCKET
        )
        if (parsedPath) {
          pathsToRemove.add(parsedPath)
        } else if (row.tanggal_laporan && row.kode_foto) {
          pathsToRemove.add(`${row.tanggal_laporan}/${row.kode_foto}.webp`)
          pathsToRemove.add(`${row.tanggal_laporan}/${row.kode_foto}.jpg`)
        }
      }
    }

    const allPaths = Array.from(pathsToRemove)
    let deletedCount = 0

    for (let i = 0; i < allPaths.length; i += 50) {
      const batch = allPaths.slice(i, i + 50)
      const { data: removed, error: removeErr } = await supabase.storage
        .from(LAPORAN_BUCKET)
        .remove(batch)
      if (!removeErr && Array.isArray(removed)) {
        deletedCount += removed.length
      }
    }

    try {
      localStorage.setItem(CLEANUP_LAST_RUN_KEY, String(Date.now()))
    } catch {
      // ignore
    }

    return { ran: true, deletedFiles: deletedCount }
  } catch {
    return { ran: true, deletedFiles: 0 }
  }
}

async function scanBucketUsage(bucketName: string): Promise<{
  bytes: number
  files: number
  ok: boolean
}> {
  try {
    const { data: entries, error } = await supabase.storage
      .from(bucketName)
      .list('', { limit: 300 })

    if (error || !Array.isArray(entries)) {
      return { bytes: 0, files: 0, ok: false }
    }

    let totalBytes = 0
    let totalFiles = 0

    for (const entry of entries) {
      if (!entry?.name) continue
      const metaSize = Number((entry as any)?.metadata?.size || 0)
      if (metaSize > 0 || entry.id) {
        totalBytes += metaSize
        totalFiles += 1
      } else {
        // Folder entry (no id/metadata size) -> list nested files
        const { data: nested } = await supabase.storage
          .from(bucketName)
          .list(entry.name, { limit: 300 })
        if (Array.isArray(nested)) {
          for (const child of nested) {
            if (!child?.name) continue
            const childSize = Number((child as any)?.metadata?.size || 0)
            totalBytes += childSize > 0 ? childSize : 65 * 1024
            totalFiles += 1
          }
        }
      }
    }

    return { bytes: totalBytes, files: totalFiles, ok: true }
  } catch {
    return { bytes: 0, files: 0, ok: false }
  }
}

export async function fetchCloudStorageSummary(fallbackHints?: {
  laporanCount?: number
  pamfletCount?: number
}): Promise<CloudStorageSummary> {
  const [laporanScan, pamfletScan] = await Promise.all([
    scanBucketUsage(LAPORAN_BUCKET),
    scanBucketUsage(PAMFLET_BUCKET),
  ])

  const isLiveBucketScan = laporanScan.ok || pamfletScan.ok

  let laporanBytes = laporanScan.bytes
  let laporanFiles = laporanScan.files
  let pamfletBytes = pamfletScan.bytes
  let pamfletFiles = pamfletScan.files

  if (!laporanScan.ok && fallbackHints?.laporanCount) {
    laporanFiles = fallbackHints.laporanCount
    laporanBytes = laporanFiles * 65 * 1024
  }
  if (!pamfletScan.ok && fallbackHints?.pamfletCount) {
    pamfletFiles = fallbackHints.pamfletCount
    pamfletBytes = pamfletFiles * 185 * 1024
  }

  const totalBytes = laporanBytes + pamfletBytes
  const totalFiles = laporanFiles + pamfletFiles
  const usagePercent = Math.min(
    100,
    (totalBytes / SUPABASE_FREE_QUOTA_BYTES) * 100
  )

  return {
    totalBytes,
    totalFiles,
    quotaBytes: SUPABASE_FREE_QUOTA_BYTES,
    usagePercent,
    laporanBytes,
    laporanFiles,
    pamfletBytes,
    pamfletFiles,
    isLiveBucketScan,
  }
}

export function formatStorageBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
