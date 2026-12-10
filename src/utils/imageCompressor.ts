'use client'

export interface CompressedImageResult {
  blob: Blob
  dataUrl: string
  mimeType: 'image/webp' | 'image/jpeg'
  extension: 'webp' | 'jpg'
  sizeBytes: number
  sizeKB: number
  width: number
  height: number
}

let cachedWebpSupport: boolean | null = null

export function supportsCanvasWebp(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const url = canvas.toDataURL('image/webp')
    cachedWebpSupport = url.startsWith('data:image/webp')
    return cachedWebpSupport
  } catch {
    cachedWebpSupport = false
    return false
  }
}

async function resolveDrawSource(
  input: File | Blob | string | HTMLCanvasElement
): Promise<{
  source: HTMLImageElement | HTMLCanvasElement
  width: number
  height: number
  cleanup: () => void
}> {
  if (typeof input !== 'string' && !(input instanceof Blob)) {
    return {
      source: input,
      width: input.width,
      height: input.height,
      cleanup: () => {},
    }
  }

  let srcUrl = ''
  let shouldRevoke = false

  if (typeof input === 'string') {
    srcUrl = input
  } else {
    srcUrl = URL.createObjectURL(input)
    shouldRevoke = true
  }

  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        cleanup: () => {
          if (shouldRevoke) {
            try {
              URL.revokeObjectURL(srcUrl)
            } catch {
              // ignore
            }
          }
        },
      })
    }
    img.onerror = () => {
      if (shouldRevoke) {
        try {
          URL.revokeObjectURL(srcUrl)
        } catch {
          // ignore
        }
      }
      reject(new Error('Gagal memuat sumber gambar untuk kompresi'))
    }
    img.src = srcUrl
  })
}

async function encodeCanvas(
  canvas: HTMLCanvasElement,
  preferredMime: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<CompressedImageResult> {
  const actualMime: 'image/webp' | 'image/jpeg' =
    preferredMime === 'image/webp' && supportsCanvasWebp()
      ? 'image/webp'
      : 'image/jpeg'
  const extension: 'webp' | 'jpg' = actualMime === 'image/webp' ? 'webp' : 'jpg'

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b)
        else reject(new Error(`Gagal mengenkode gambar ke ${actualMime}`))
      },
      actualMime,
      quality
    )
  })

  const dataUrl = canvas.toDataURL(actualMime, quality)
  const sizeBytes = blob.size
  const sizeKB = Math.max(1, Math.round(sizeBytes / 1024))

  return {
    blob,
    dataUrl,
    mimeType: actualMime,
    extension,
    sizeBytes,
    sizeKB,
    width: canvas.width,
    height: canvas.height,
  }
}

/**
 * Profil A — Kompresi Foto & Kolase Laporan Relawan:
 * - Dimensi terpanjang maksimal 800px (rasio aspek asli terjaga)
 * - Ekspor ke image/webp kualitas 0.55 (fallback image/jpeg kualitas 0.55)
 * - Target ukuran akhir ~40 KB – 80 KB per gambar
 */
export async function compressVolunteerPhoto(
  fileOrDataUrl: File | Blob | string | HTMLCanvasElement
): Promise<CompressedImageResult> {
  const { source, width, height, cleanup } =
    await resolveDrawSource(fileOrDataUrl)
  try {
    const MAX_DIM = 800
    let targetW = width
    let targetH = height

    if (width > MAX_DIM || height > MAX_DIM) {
      if (width >= height) {
        targetW = MAX_DIM
        targetH = Math.max(1, Math.round((height * MAX_DIM) / width))
      } else {
        targetH = MAX_DIM
        targetW = Math.max(1, Math.round((width * MAX_DIM) / height))
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context tidak tersedia')
    }
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, targetW, targetH)

    return await encodeCanvas(canvas, 'image/webp', 0.55)
  } finally {
    cleanup()
  }
}

/**
 * Profil B — Kompresi Pamflet Menu Gizi untuk Arsip & Beranda:
 * - Mempertahankan resolusi tajam 1080 × 1350 px agar teks gizi terbaca jernih
 * - Konversi PNG -> image/webp kualitas 0.82 (fallback image/jpeg kualitas 0.85)
 * - Target ukuran akhir ~150 KB – 250 KB
 */
export async function compressMenuPamphlet(
  canvasOrDataUrl: HTMLCanvasElement | Blob | string
): Promise<CompressedImageResult> {
  const { source, cleanup } = await resolveDrawSource(canvasOrDataUrl)
  try {
    const TARGET_W = 1080
    const TARGET_H = 1350

    const canvas = document.createElement('canvas')
    canvas.width = TARGET_W
    canvas.height = TARGET_H
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context tidak tersedia')
    }
    // Paint clean light background before WebP/JPEG encoding
    ctx.fillStyle = '#F4F5F7'
    ctx.fillRect(0, 0, TARGET_W, TARGET_H)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, TARGET_W, TARGET_H)

    const useWebp = supportsCanvasWebp()
    return await encodeCanvas(
      canvas,
      useWebp ? 'image/webp' : 'image/jpeg',
      useWebp ? 0.82 : 0.85
    )
  } finally {
    cleanup()
  }
}
