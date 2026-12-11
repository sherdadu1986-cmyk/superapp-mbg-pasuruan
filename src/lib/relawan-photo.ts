import { supabase } from './supabase'
import { digitsOnly } from './relawan-sppg'

export const FOTO_RELAWAN_BUCKET = 'foto-relawan'
export const RELAWAN_PHOTO_MAX_DIM = 600
export const RELAWAN_PHOTO_JPEG_QUALITY = 0.85

export interface CompressedRelawanPhoto {
  blob: Blob
  dataUrl: string
  width: number
  height: number
  sizeKB: number
}

export interface StrictUploadRelawanPhotoResult {
  success: boolean
  url: string
  previewDataUrl: string
  sizeKB: number
  width: number
  height: number
  errorMessage?: string
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Gagal memuat file gambar'))
    img.src = src
  })
}

export function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDim = RELAWAN_PHOTO_MAX_DIM
): { width: number; height: number } {
  if (!srcWidth || !srcHeight) return { width: maxDim, height: maxDim }
  if (srcWidth <= maxDim && srcHeight <= maxDim) {
    return { width: Math.round(srcWidth), height: Math.round(srcHeight) }
  }
  const scale = Math.min(maxDim / srcWidth, maxDim / srcHeight)
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  }
}

export async function compressRelawanProfilePhoto(
  file: File
): Promise<CompressedRelawanPhoto> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImageElement(objectUrl)
    const { width, height } = computeTargetDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      RELAWAN_PHOTO_MAX_DIM
    )

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Browser tidak mendukung HTML5 Canvas')
    }

    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)

    const blob: Blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b)
          else reject(new Error('Gagal mengompresi foto ke JPG'))
        },
        'image/jpeg',
        RELAWAN_PHOTO_JPEG_QUALITY
      )
    })

    const dataUrl = canvas.toDataURL('image/jpeg', RELAWAN_PHOTO_JPEG_QUALITY)
    const sizeKB = Math.max(1, Math.round(blob.size / 1024))

    return { blob, dataUrl, width, height, sizeKB }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

/**
 * Strict fail-fast upload to Supabase Storage `foto-relawan`.
 * Never falls back to base64 dataUrl or null URL.
 */
export async function uploadRelawanProfilePhotoStrict(
  file: File,
  nik?: string
): Promise<StrictUploadRelawanPhotoResult> {
  const compressed = await compressRelawanProfilePhoto(file)
  const cleanNik = digitsOnly(nik) || 'relawan'
  const filePath = `${cleanNik}-${Date.now()}.jpg`

  try {
    const { error: uploadError } = await supabase.storage
      .from(FOTO_RELAWAN_BUCKET)
      .upload(filePath, compressed.blob, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadError) {
      return {
        success: false,
        url: '',
        previewDataUrl: compressed.dataUrl,
        sizeKB: compressed.sizeKB,
        width: compressed.width,
        height: compressed.height,
        errorMessage:
          'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.',
      }
    }

    const { data: pub } = supabase.storage
      .from(FOTO_RELAWAN_BUCKET)
      .getPublicUrl(filePath)

    const publicUrl = String(pub?.publicUrl || '').trim()
    if (!publicUrl || !/^https?:\/\//i.test(publicUrl)) {
      return {
        success: false,
        url: '',
        previewDataUrl: compressed.dataUrl,
        sizeKB: compressed.sizeKB,
        width: compressed.width,
        height: compressed.height,
        errorMessage:
          'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.',
      }
    }

    return {
      success: true,
      url: publicUrl,
      previewDataUrl: compressed.dataUrl,
      sizeKB: compressed.sizeKB,
      width: compressed.width,
      height: compressed.height,
    }
  } catch {
    return {
      success: false,
      url: '',
      previewDataUrl: compressed.dataUrl,
      sizeKB: compressed.sizeKB,
      width: compressed.width,
      height: compressed.height,
      errorMessage:
        'Gagal mengunggah pas foto. Periksa koneksi internet Anda lalu coba unggah ulang foto sebelum mengirim data.',
    }
  }
}

export function getRelawanInitials(name?: string | null): string {
  const clean = String(name || '')
    .replace(/^(h\.|hjh\.|dr\.|drs\.|ir\.|s\.pd\.|s\.gz\.|m\.pd\.)\s+/i, '')
    .trim()
  if (!clean) return 'RL'
  const words = clean.split(/\s+/).filter(Boolean)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
