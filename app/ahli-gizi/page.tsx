'use client'

import React, { useEffect, useRef, useState } from 'react'
import { toJpeg, toPng } from 'html-to-image'
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Camera,
  Download,
  Eye,
  FileImage,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Utensils,
  ZoomIn,
} from 'lucide-react'
import PamfletPosterCanvas, {
  formatTanggalBadgeIndonesia,
  GiziValues,
  LOCKED_INSTITUTION_LINE1,
  LOCKED_INSTITUTION_LINE2,
  PamfletMenuData,
} from '@/components/ahli-gizi/PamfletPosterCanvas'
import { useToast } from '@/components/toast'

const DRAFT_STORAGE_KEY = 'sppg_ahli_gizi_pamflet_draft_v2'

function getJakartaTodayIso(): string {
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

function createDefaultDraft(): PamfletMenuData {
  return {
    logoUrl: '/logo-bgn.png',
    tanggal: getJakartaTodayIso(),
    foodPhotoUrl: '/menu-today.png',
    foodPhotoZoom: 1,
    foodPhotoPosX: 0,
    foodPhotoPosY: 0,
    watermarkUrl: '',
    watermarkOpacity: 0.1,
    menuItems: [
      'Nasi',
      'Ayam Suir Kecap',
      'Perkedel Tahu',
      'Tumis Wortel, Buncis',
      'Jeruk',
    ],
    porsiKecil: {
      energi: '510',
      protein: '18.5',
      lemak: '14.2',
      karbohidrat: '74.0',
    },
    porsiBesar: {
      energi: '685',
      protein: '24.8',
      lemak: '19.0',
      karbohidrat: '102.5',
    },
    socials: {
      instagram: { enabled: true, handle: '@sppg.wonorejo' },
      tiktok: { enabled: true, handle: '@sppg.wonorejo' },
      socialOther: {
        enabled: true,
        platform: 'youtube',
        handle: 'SPPG Wonorejo',
      },
    },
  }
}

async function fileToResizedDataUrl(
  file: File,
  maxDimension: number,
  preservePngAlpha = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Gagal membaca file gambar'))
    reader.onload = () => {
      const img = new window.Image()
      img.onerror = () => reject(new Error('Format gambar tidak valid'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, width)
        canvas.height = Math.max(1, height)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result || ''))
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        const mime =
          preservePngAlpha || file.type === 'image/png'
            ? 'image/png'
            : 'image/jpeg'
        const output =
          mime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.88)
        resolve(output)
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

export default function AhliGiziPamfletPage() {
  const { showToast } = useToast()
  const [data, setData] = useState<PamfletMenuData>(createDefaultDraft)
  const [hydrated, setHydrated] = useState(false)
  const [draftStatus, setDraftStatus] = useState<string>('')
  const [isExporting, setIsExporting] = useState<'png' | 'jpg' | null>(null)
  const [previewScale, setPreviewScale] = useState<number>(1)

  const posterRef = useRef<HTMLDivElement | null>(null)
  const previewContainerRef = useRef<HTMLDivElement | null>(null)
  const previewSectionRef = useRef<HTMLDivElement | null>(null)
  const formSectionRef = useRef<HTMLDivElement | null>(null)

  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const foodInputRef = useRef<HTMLInputElement | null>(null)
  const watermarkInputRef = useRef<HTMLInputElement | null>(null)

  // Hydrate draft from localStorage once on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PamfletMenuData>
        const defaults = createDefaultDraft()
        setData({
          logoUrl: parsed.logoUrl || defaults.logoUrl,
          tanggal: parsed.tanggal || defaults.tanggal,
          foodPhotoUrl: parsed.foodPhotoUrl || defaults.foodPhotoUrl,
          foodPhotoZoom:
            typeof parsed.foodPhotoZoom === 'number' ? parsed.foodPhotoZoom : 1,
          foodPhotoPosX:
            typeof parsed.foodPhotoPosX === 'number' ? parsed.foodPhotoPosX : 0,
          foodPhotoPosY:
            typeof parsed.foodPhotoPosY === 'number' ? parsed.foodPhotoPosY : 0,
          watermarkUrl: parsed.watermarkUrl || '',
          watermarkOpacity:
            typeof parsed.watermarkOpacity === 'number'
              ? parsed.watermarkOpacity
              : 0.1,
          menuItems:
            Array.isArray(parsed.menuItems) && parsed.menuItems.length > 0
              ? parsed.menuItems
              : defaults.menuItems,
          porsiKecil: {
            energi: parsed.porsiKecil?.energi ?? defaults.porsiKecil.energi,
            protein: parsed.porsiKecil?.protein ?? defaults.porsiKecil.protein,
            lemak: parsed.porsiKecil?.lemak ?? defaults.porsiKecil.lemak,
            karbohidrat:
              parsed.porsiKecil?.karbohidrat ?? defaults.porsiKecil.karbohidrat,
          },
          porsiBesar: {
            energi: parsed.porsiBesar?.energi ?? defaults.porsiBesar.energi,
            protein: parsed.porsiBesar?.protein ?? defaults.porsiBesar.protein,
            lemak: parsed.porsiBesar?.lemak ?? defaults.porsiBesar.lemak,
            karbohidrat:
              parsed.porsiBesar?.karbohidrat ?? defaults.porsiBesar.karbohidrat,
          },
          socials: {
            instagram: {
              enabled:
                parsed.socials?.instagram?.enabled ??
                defaults.socials.instagram.enabled,
              handle:
                parsed.socials?.instagram?.handle ??
                defaults.socials.instagram.handle,
            },
            tiktok: {
              enabled:
                parsed.socials?.tiktok?.enabled ??
                defaults.socials.tiktok.enabled,
              handle:
                parsed.socials?.tiktok?.handle ??
                defaults.socials.tiktok.handle,
            },
            socialOther: {
              enabled:
                parsed.socials?.socialOther?.enabled ??
                defaults.socials.socialOther.enabled,
              platform:
                parsed.socials?.socialOther?.platform === 'facebook'
                  ? 'facebook'
                  : 'youtube',
              handle:
                parsed.socials?.socialOther?.handle ??
                defaults.socials.socialOther.handle,
            },
          },
        })
        setDraftStatus('Draft terakhir dimuat')
      }
    } catch {
      // Ignore corrupt draft
    } finally {
      setHydrated(true)
    }
  }, [])

  // Auto-save draft to localStorage
  useEffect(() => {
    if (!hydrated) return
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data))
      setDraftStatus('Tersimpan otomatis di browser')
    } catch {
      try {
        const lightDraft: PamfletMenuData = {
          ...data,
          logoUrl: data.logoUrl.startsWith('data:') ? '/logo-bgn.png' : data.logoUrl,
          foodPhotoUrl: data.foodPhotoUrl.startsWith('data:')
            ? '/menu-today.png'
            : data.foodPhotoUrl,
          watermarkUrl: data.watermarkUrl.startsWith('data:')
            ? ''
            : data.watermarkUrl,
        }
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(lightDraft))
        setDraftStatus('Teks & nilai gizi tersimpan (foto terlalu besar untuk cache)')
      } catch {
        setDraftStatus('Gagal menyimpan draft lokal')
      }
    }
  }, [data, hydrated])

  // Observe preview container width & viewport height so full 4:5 poster fits unclipped
  useEffect(() => {
    const el = previewContainerRef.current
    if (!el) return
    const updateScale = () => {
      const style = window.getComputedStyle(el)
      const padX =
        (parseFloat(style.paddingLeft) || 0) +
        (parseFloat(style.paddingRight) || 0)
      const availableWidth = Math.max(0, el.clientWidth - padX)
      const isDesktopSticky = window.innerWidth >= 1280
      const maxHeightScale = isDesktopSticky
        ? Math.max(0.55, (window.innerHeight - 175) / 675)
        : 1
      if (availableWidth > 0) {
        setPreviewScale(Math.min(1, availableWidth / 540, maxHeightScale))
      }
    }
    updateScale()
    const observer = new ResizeObserver(updateScale)
    observer.observe(el)
    window.addEventListener('resize', updateScale)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', updateScale)
    }
  }, [])

  const tanggalBadge = formatTanggalBadgeIndonesia(data.tanggal)

  const handleUploadImage = async (
    file: File | undefined,
    field: 'logoUrl' | 'foodPhotoUrl' | 'watermarkUrl'
  ) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast('File harus berupa gambar (PNG/JPG/WebP)', 'error')
      return
    }
    try {
      const maxDim = field === 'logoUrl' ? 400 : 1200
      const keepAlpha = field === 'logoUrl' || field === 'watermarkUrl'
      const dataUrl = await fileToResizedDataUrl(file, maxDim, keepAlpha)
      setData((prev) => ({
        ...prev,
        [field]: dataUrl,
        ...(field === 'foodPhotoUrl'
          ? { foodPhotoZoom: 1, foodPhotoPosX: 0, foodPhotoPosY: 0 }
          : {}),
      }))
      showToast(
        field === 'logoUrl'
          ? 'Logo BGN berhasil diperbarui'
          : field === 'watermarkUrl'
            ? 'Watermark dapur terpasang'
            : 'Foto menu makanan berhasil diunggah',
        'success'
      )
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal memproses gambar',
        'error'
      )
    }
  }

  const handleMenuItemChange = (index: number, value: string) => {
    setData((prev) => {
      const next = [...prev.menuItems]
      next[index] = value
      return { ...prev, menuItems: next }
    })
  }

  const handleAddMenuItem = () => {
    setData((prev) => {
      if (prev.menuItems.length >= 9) {
        showToast('Maksimal 9 item menu agar tata letak poster tetap rapi', 'warning')
        return prev
      }
      return { ...prev, menuItems: [...prev.menuItems, ''] }
    })
  }

  const handleRemoveMenuItem = (index: number) => {
    setData((prev) => {
      if (prev.menuItems.length <= 1) return prev
      return {
        ...prev,
        menuItems: prev.menuItems.filter((_, i) => i !== index),
      }
    })
  }

  const handleMoveMenuItem = (index: number, direction: -1 | 1) => {
    setData((prev) => {
      const target = index + direction
      if (target < 0 || target >= prev.menuItems.length) return prev
      const next = [...prev.menuItems]
      const temp = next[index]
      next[index] = next[target]
      next[target] = temp
      return { ...prev, menuItems: next }
    })
  }

  const handleNutritionChange = (
    porsi: 'porsiKecil' | 'porsiBesar',
    field: keyof GiziValues,
    value: string
  ) => {
    setData((prev) => ({
      ...prev,
      [porsi]: {
        ...prev[porsi],
        [field]: value,
      },
    }))
  }

  const handleResetDefault = () => {
    const fresh = createDefaultDraft()
    setData(fresh)
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // ignore
    }
    showToast('Form dikembalikan ke template default', 'success')
  }

  const handleExport = async (format: 'png' | 'jpg') => {
    const node = posterRef.current
    if (!node) {
      showToast('Canvas poster belum siap', 'error')
      return
    }
    setIsExporting(format)
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready
      }

      const commonOptions = {
        width: 540,
        height: 675,
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#FFFFFF',
        skipAutoScale: true,
      }

      // Warm-up pass ensures local webfonts & embedded images serialize crisply
      await toPng(node, commonOptions)

      const dataUrl =
        format === 'png'
          ? await toPng(node, commonOptions)
          : await toJpeg(node, { ...commonOptions, quality: 0.95 })

      const safeDate = data.tanggal || getJakartaTodayIso()
      const filename = `Menu_SPPG_${safeDate}.${format}`

      const link = document.createElement('a')
      link.download = filename
      link.href = dataUrl
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      showToast(
        `Berhasil mengunduh ${filename} (1080 × 1350 px HD)`,
        'success'
      )
    } catch (err) {
      console.error('Export pamflet error:', err)
      showToast(
        'Gagal mengekspor gambar pamflet. Silakan coba lagi.',
        'error'
      )
    } finally {
      setIsExporting(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-14">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Page Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <Utensils size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Pamflet Menu Gizi Harian
                </h1>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  Ahli Gizi • 4:5 HD (1080×1350)
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-0.5">
                Generator resmi pamflet menu &amp; nilai gizi {LOCKED_INSTITUTION_LINE2}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {draftStatus ? (
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                {draftStatus}
              </span>
            ) : null}

            <button
              type="button"
              onClick={() =>
                previewSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
              className="xl:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Eye size={16} />
              Lihat Preview / Download
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw size={15} />
              Reset Default
            </button>
          </div>
        </div>

        {/* Split-Screen Main Content */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT PANEL: FORM INPUT */}
          <div ref={formSectionRef} className="xl:col-span-6 space-y-5">
            {/* 1. Kop Instansi Paten & Tanggal */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={18} className="text-slate-800" />
                  <h2 className="text-base font-bold text-slate-900">
                    1. Kop Instansi Resmi &amp; Tanggal Menu
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200">
                  <Lock size={11} />
                  Terkunci Paten
                </span>
              </div>

              {/* Read-only Locked Institutional Identity */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center gap-3">
                <div className="w-11 h-11 rounded-full border border-slate-200 bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                  <img
                    src={data.logoUrl || '/logo-bgn.png'}
                    alt="Logo BGN"
                    className="w-full h-full object-contain rounded-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-amber-700">
                    {LOCKED_INSTITUTION_LINE1}
                  </p>
                  <p className="text-sm font-extrabold uppercase text-slate-900 truncate">
                    {LOCKED_INSTITUTION_LINE2}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImage(e.target.files?.[0], 'logoUrl')
                      e.target.value = ''
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Upload size={13} />
                    Ganti Logo
                  </button>
                  {data.logoUrl !== '/logo-bgn.png' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          logoUrl: '/logo-bgn.png',
                        }))
                      }
                      className="inline-flex items-center px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                  Tanggal Menu
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1">
                    <Calendar
                      size={16}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                    />
                    <input
                      type="date"
                      value={data.tanggal}
                      onChange={(e) =>
                        setData((prev) => ({ ...prev, tanggal: e.target.value }))
                      }
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                    />
                  </div>
                  <div className="px-3.5 py-2 rounded-full bg-white text-slate-800 border border-slate-200 shadow-xs text-xs font-semibold shrink-0">
                    Pill Tanggal:{' '}
                    <span className="font-extrabold text-[#111827]">
                      {tanggalBadge.hari}, {tanggalBadge.tanggal}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Foto Ompreng (4:3 Landscape) & Watermark Dapur */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Camera size={18} className="text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900">
                  2. Foto Menu Makanan (Ompreng) &amp; Watermark
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-4 items-start">
                <div className="w-44 aspect-[16/11] rounded-2xl bg-white p-1.5 border border-slate-200 shadow-sm shrink-0 overflow-hidden mx-auto sm:mx-0">
                  <div className="w-full h-full rounded-xl overflow-hidden bg-white">
                    <img
                      src={data.foodPhotoUrl || '/menu-today.png'}
                      alt="Preview Foto Menu"
                      style={{
                        transform: `scale(${data.foodPhotoZoom || 1}) translate(${data.foodPhotoPosX || 0}%, ${data.foodPhotoPosY || 0}%)`,
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <input
                    ref={foodInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImage(e.target.files?.[0], 'foodPhotoUrl')
                      e.target.value = ''
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => foodInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <Upload size={14} />
                      Upload Foto Makanan
                    </button>
                    {data.foodPhotoUrl !== '/menu-today.png' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            foodPhotoUrl: '/menu-today.png',
                            foodPhotoZoom: 1,
                            foodPhotoPosX: 0,
                            foodPhotoPosY: 0,
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                      >
                        Pakai Foto Contoh
                      </button>
                    ) : null}
                  </div>

                  {/* Subtle Framing / Crop Sliders */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1">
                        <ZoomIn size={13} />
                        Atur Zoom &amp; Geser X/Y
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            foodPhotoZoom: 1,
                            foodPhotoPosX: 0,
                            foodPhotoPosY: 0,
                          }))
                        }
                        className="text-[11px] text-emerald-700 hover:underline cursor-pointer"
                      >
                        Reset Posisi
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-600">
                      <label className="block">
                        <span>Zoom ({data.foodPhotoZoom.toFixed(2)}×)</span>
                        <input
                          type="range"
                          min={1}
                          max={1.6}
                          step={0.05}
                          value={data.foodPhotoZoom}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              foodPhotoZoom: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 mt-1"
                        />
                      </label>
                      <label className="block">
                        <span>Geser X ({data.foodPhotoPosX}%)</span>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={data.foodPhotoPosX}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              foodPhotoPosX: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 mt-1"
                        />
                      </label>
                      <label className="block">
                        <span>Geser Y ({data.foodPhotoPosY}%)</span>
                        <input
                          type="range"
                          min={-25}
                          max={25}
                          step={1}
                          value={data.foodPhotoPosY}
                          onChange={(e) =>
                            setData((prev) => ({
                              ...prev,
                              foodPhotoPosY: Number(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-600 mt-1"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Watermark Background Upload (Optional, 8-12%) */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5">
                      <Layers size={14} className="text-slate-500" />
                      Tekstur Watermark Dapur (Opsional)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Latar foto dapur transparan halus (opacity 8–12%) di belakang poster.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      ref={watermarkInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadImage(e.target.files?.[0], 'watermarkUrl')
                        e.target.value = ''
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => watermarkInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <ImageIcon size={13} />
                      {data.watermarkUrl ? 'Ganti Watermark' : 'Upload Watermark'}
                    </button>
                    {data.watermarkUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({ ...prev, watermarkUrl: '' }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Hapus
                      </button>
                    ) : null}
                  </div>
                </div>

                {data.watermarkUrl ? (
                  <div className="mt-2.5 flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <span className="text-xs font-medium text-slate-700 shrink-0">
                      Opacity: {Math.round(data.watermarkOpacity * 100)}%
                    </span>
                    <input
                      type="range"
                      min={0.05}
                      max={0.18}
                      step={0.01}
                      value={data.watermarkOpacity}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          watermarkOpacity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-slate-800"
                    />
                  </div>
                ) : null}
              </div>
            </section>

            {/* 3. Daftar Item Menu */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    3. Daftar Item Menu
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tampil bertumpuk 2 baris terpusat di bawah foto ompreng dengan ikon kategori makanan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddMenuItem}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Plus size={14} />
                  Tambah Item
                </button>
              </div>

              <div className="space-y-2.5">
                {data.menuItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-[#0F172A] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleMenuItemChange(idx, e.target.value)}
                      placeholder={`Item menu ke-${idx + 1} (misal: Nasi)`}
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleMoveMenuItem(idx, -1)}
                      disabled={idx === 0}
                      title="Naikkan"
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveMenuItem(idx, 1)}
                      disabled={idx === data.menuItems.length - 1}
                      title="Turunkan"
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveMenuItem(idx)}
                      disabled={data.menuItems.length <= 1}
                      title="Hapus item"
                      className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* 4. Akun Media Sosial */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3.5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Share2 size={18} className="text-amber-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    4. Akun Media Sosial
                  </h2>
                  <p className="text-xs text-slate-500">
                    Centang kanal yang ingin ditampilkan pada footer bar bagian paling bawah poster.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {/* Instagram */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="inline-flex items-center gap-2 min-w-[130px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.socials.instagram.enabled}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          socials: {
                            ...prev.socials,
                            instagram: {
                              ...prev.socials.instagram,
                              enabled: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-4 h-4 rounded accent-[#0F172A] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      Instagram
                    </span>
                  </label>
                  <input
                    type="text"
                    disabled={!data.socials.instagram.enabled}
                    value={data.socials.instagram.handle}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        socials: {
                          ...prev.socials,
                          instagram: {
                            ...prev.socials.instagram,
                            handle: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="@sppg.wonorejo"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                {/* TikTok */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <label className="inline-flex items-center gap-2 min-w-[130px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.socials.tiktok.enabled}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          socials: {
                            ...prev.socials,
                            tiktok: {
                              ...prev.socials.tiktok,
                              enabled: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="w-4 h-4 rounded accent-[#0F172A] cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      TikTok
                    </span>
                  </label>
                  <input
                    type="text"
                    disabled={!data.socials.tiktok.enabled}
                    value={data.socials.tiktok.handle}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        socials: {
                          ...prev.socials,
                          tiktok: {
                            ...prev.socials.tiktok,
                            handle: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="@sppg.wonorejo"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                {/* Facebook / YouTube */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between sm:justify-start gap-2 min-w-[130px]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.socials.socialOther.enabled}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            socials: {
                              ...prev.socials,
                              socialOther: {
                                ...prev.socials.socialOther,
                                enabled: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="w-4 h-4 rounded accent-[#0F172A] cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-800">
                        FB / YT
                      </span>
                    </label>

                    <select
                      value={data.socials.socialOther.platform}
                      disabled={!data.socials.socialOther.enabled}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          socials: {
                            ...prev.socials,
                            socialOther: {
                              ...prev.socials.socialOther,
                              platform:
                                e.target.value === 'facebook'
                                  ? 'facebook'
                                  : 'youtube',
                            },
                          },
                        }))
                      }
                      className="text-[11px] font-bold px-2 py-1 rounded-md border border-slate-300 bg-white text-slate-800"
                    >
                      <option value="youtube">YouTube</option>
                      <option value="facebook">Facebook</option>
                    </select>
                  </div>

                  <input
                    type="text"
                    disabled={!data.socials.socialOther.enabled}
                    value={data.socials.socialOther.handle}
                    onChange={(e) =>
                      setData((prev) => ({
                        ...prev,
                        socials: {
                          ...prev.socials,
                          socialOther: {
                            ...prev.socials.socialOther,
                            handle: e.target.value,
                          },
                        },
                      }))
                    }
                    placeholder="SPPG Wonorejo"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>
              </div>
            </section>

            {/* 5. Tabel Nilai Gizi (2 Kolom) */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  5. Nilai Gizi per Porsi (2 Kolom)
                </h2>
                <p className="text-xs text-slate-500">
                  Isi kandungan gizi untuk Porsi Kecil (Balita/PAUD/SD Kls 1–3) dan Porsi Besar (SD Kls 4–6/SMP/SMA/Bumil/Busui).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    {
                      key: 'porsiKecil',
                      title: 'Porsi Kecil',
                      badge: 'PAUD / TK / SD 1–3 / Balita',
                    },
                    {
                      key: 'porsiBesar',
                      title: 'Porsi Besar',
                      badge: 'SD 4–6 / SMP / SMA / 3B Dewasa',
                    },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.key}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/50"
                  >
                    <div className="bg-[#0F172A] text-white px-3.5 py-2.5 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider">
                        {group.title}
                      </span>
                      <span className="text-[10px] text-amber-300 font-semibold">
                        {group.badge}
                      </span>
                    </div>
                    <div className="p-3.5 space-y-2.5">
                      {(
                        [
                          { field: 'energi', label: 'Energi (kkal)' },
                          { field: 'protein', label: 'Protein (gram)' },
                          { field: 'lemak', label: 'Lemak (gram)' },
                          { field: 'karbohidrat', label: 'Karbohidrat (gram)' },
                        ] as const
                      ).map((item) => (
                        <div key={item.field}>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {item.label}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={data[group.key][item.field]}
                            onChange={(e) =>
                              handleNutritionChange(
                                group.key,
                                item.field,
                                e.target.value
                              )
                            }
                            placeholder="0"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT PANEL: LIVE PREVIEW PAMFLET & DOWNLOAD */}
          <div
            id="preview-pamflet"
            ref={previewSectionRef}
            className="xl:col-span-6 xl:sticky xl:top-6 space-y-4"
          >
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
              {/* Preview Toolbar + Download Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FileImage size={18} className="text-emerald-600" />
                    Live Preview Pamflet (Rasio 4:5)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Hasil unduhan resolusi HD{' '}
                    <span className="font-semibold text-slate-700">
                      1080 × 1350 px
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExport('png')}
                    disabled={isExporting !== null}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    <Download size={16} />
                    {isExporting === 'png'
                      ? 'Menyiapkan PNG...'
                      : 'Download Foto Pamflet (PNG)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('jpg')}
                    disabled={isExporting !== null}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    <Download size={15} />
                    {isExporting === 'jpg' ? 'Memproses...' : 'Download JPG'}
                  </button>
                </div>
              </div>

              {/* Scaled 4:5 Poster Viewport */}
              <div
                ref={previewContainerRef}
                className="w-full flex justify-center bg-slate-100/90 rounded-2xl p-3 sm:p-4 border border-slate-200/80"
              >
                <div
                  style={{
                    width: `${Math.ceil(540 * previewScale)}px`,
                    height: `${Math.ceil(675 * previewScale)}px`,
                  }}
                  className="relative rounded-xl shadow-[0_14px_38px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/10 overflow-hidden"
                >
                  <div
                    style={{
                      width: '540px',
                      height: '675px',
                      transform: `scale(${previewScale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <PamfletPosterCanvas data={data} posterRef={posterRef} />
                  </div>
                </div>
              </div>

              {/* Mobile helper button back to form */}
              <div className="xl:hidden flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() =>
                    formSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                >
                  Kembali ke Form Input di Atas
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
