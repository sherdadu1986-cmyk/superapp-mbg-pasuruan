'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { toJpeg, toPng } from 'html-to-image'
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileEdit,
  FileImage,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Plus,
  Rocket,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react'
import PamfletPosterCanvas, {
  formatTanggalBadgeIndonesia,
  GiziValues,
  LOCKED_INSTITUTION_LINE1,
  LOCKED_INSTITUTION_LINE2,
  LOCKED_SOCIAL_HANDLE,
  PamfletMenuData,
} from '@/components/ahli-gizi/PamfletPosterCanvas'
import AutoCaptionSharePanel, {
  buildMenuCaptions,
} from '@/components/ahli-gizi/AutoCaptionSharePanel'
import ArsipMenuSection from '@/components/ahli-gizi/ArsipMenuSection'
import MenuEntryGateModal from '@/components/ahli-gizi/MenuEntryGateModal'
import MenuItemQuickInputList from '@/components/ahli-gizi/MenuItemQuickInputList'
import {
  ARSIP_MENU_TABLE,
  ArsipMenuGiziRecord,
  deleteArsipMenuGiziRow,
  fetchArsipMenuGiziList,
  getMenuDraftProgress,
  hasUploadedFoodPhoto,
  saveArsipMenuGizi,
  saveDraftMenuGizi,
} from '@/lib/arsip-menu-gizi'
import { supabase } from '@/lib/supabase'
import {
  buildDefaultMenuDictionary,
  learnAllMenuItems,
  learnMenuItem,
  loadMenuDictionary,
  MenuDictionaryMap,
  removeCustomMenuItem,
} from '@/lib/menu-dictionary'
import {
  clearAllPamfletDraftStorage,
  DRAFT_STORAGE_KEY,
  hasNonDefaultDraftData,
  isDraftExpired,
  readLastActivityAt,
  StoredDraftEnvelope,
  touchDraftActivity,
} from '@/lib/ahli-gizi-draft'
import { useToast } from '@/components/toast'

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

const INITIAL_DATA: Omit<PamfletMenuData, 'tanggal'> = {
  logoUrl: '/logo-bgn.png',
  foodPhotoUrl: '',
  foodPhotoZoom: 1,
  foodPhotoPosX: 0,
  foodPhotoPosY: 0,
  watermarkUrl: '',
  watermarkOpacity: 0.1,
  menuItems: ['-', '-', '-', '-', '-'],
  porsiKecil: {
    energi: '0',
    protein: '0',
    lemak: '0',
    karbohidrat: '0',
    serat: '0',
  },
  porsiBesar: {
    energi: '0',
    protein: '0',
    lemak: '0',
    karbohidrat: '0',
    serat: '0',
  },
}

function createInitialData(): PamfletMenuData {
  return {
    ...INITIAL_DATA,
    tanggal: getJakartaTodayIso(),
    menuItems: [...INITIAL_DATA.menuItems],
    porsiKecil: { ...INITIAL_DATA.porsiKecil },
    porsiBesar: { ...INITIAL_DATA.porsiBesar },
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
  const [data, setData] = useState<PamfletMenuData>(createInitialData)
  const [hydrated, setHydrated] = useState(false)
  const [draftStatus, setDraftStatus] = useState<string>(
    'Draft aktif (Auto-reset 10 menit jika ditinggal)'
  )
  const [isExporting, setIsExporting] = useState<'png' | 'jpg' | null>(null)
  const [previewScale, setPreviewScale] = useState<number>(1)
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false)
  const [lightboxDataUrl, setLightboxDataUrl] = useState<string | null>(null)
  const [isLoadingLightbox, setIsLoadingLightbox] = useState<boolean>(false)
  const [menuDict, setMenuDict] = useState<MenuDictionaryMap>(buildDefaultMenuDictionary)

  // Entry Gate Modal & Multi-Stage Draft Workflow States
  const [isGateModalOpen, setIsGateModalOpen] = useState<boolean>(true)
  const [editorMode, setEditorMode] = useState<'draft' | 'publish'>('publish')
  const [draftRecords, setDraftRecords] = useState<ArsipMenuGiziRecord[]>([])
  const [loadingDrafts, setLoadingDrafts] = useState<boolean>(true)
  const [deletingDraftDate, setDeletingDraftDate] = useState<string | null>(null)
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false)
  const [isPublishing, setIsPublishing] = useState<boolean>(false)
  const [publishErrors, setPublishErrors] = useState<string[]>([])

  const dataRef = useRef<PamfletMenuData>(data)
  dataRef.current = data
  const menuDictRef = useRef<MenuDictionaryMap>(menuDict)
  menuDictRef.current = menuDict
  const lastActivityThrottleRef = useRef<number>(0)

  const posterRef = useRef<HTMLDivElement | null>(null)
  const previewContainerRef = useRef<HTMLDivElement | null>(null)
  const previewSectionRef = useRef<HTMLDivElement | null>(null)
  const formSectionRef = useRef<HTMLDivElement | null>(null)
  const photoSectionRef = useRef<HTMLElement | null>(null)

  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const foodInputRef = useRef<HTMLInputElement | null>(null)
  const watermarkInputRef = useRef<HTMLInputElement | null>(null)

  const loadDraftList = useCallback(async () => {
    try {
      const res = await fetchArsipMenuGiziList()
      setDraftRecords(res.records.filter((r) => r.status === 'draft'))
    } finally {
      setLoadingDrafts(false)
    }
  }, [])

  useEffect(() => {
    loadDraftList()
    const handleRefresh = () => {
      loadDraftList()
    }
    window.addEventListener('sppg-arsip-menu-updated', handleRefresh)

    const channel = supabase
      .channel('ahli-gizi-draft-list-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: ARSIP_MENU_TABLE },
        () => {
          loadDraftList()
        }
      )
      .subscribe()

    return () => {
      window.removeEventListener('sppg-arsip-menu-updated', handleRefresh)
      supabase.removeChannel(channel)
    }
  }, [loadDraftList])

  // Hydrate draft from localStorage once on mount (checking 10-minute inactivity expiry)
  useEffect(() => {
    setMenuDict(loadMenuDictionary())
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY)
      const lastTs = readLastActivityAt()

      if (raw && isDraftExpired(lastTs, Date.now())) {
        clearAllPamfletDraftStorage()
        setData(createInitialData())
        setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
        showToast(
          'Sesi draft berakhir setelah 10 menit tidak aktif. Form telah di-reset bersih.',
          'warning'
        )
      } else if (raw) {
        const parsedRaw = JSON.parse(raw) as StoredDraftEnvelope | Partial<PamfletMenuData>
        const parsed =
          parsedRaw && typeof parsedRaw === 'object' && 'data' in parsedRaw && parsedRaw.data
            ? parsedRaw.data
            : (parsedRaw as Partial<PamfletMenuData>)
        const envelopeTs =
          parsedRaw && typeof parsedRaw === 'object' && 'lastActivityAt' in parsedRaw
            ? (parsedRaw as StoredDraftEnvelope).lastActivityAt ?? null
            : null

        if (isDraftExpired(envelopeTs, Date.now())) {
          clearAllPamfletDraftStorage()
          setData(createInitialData())
          showToast(
            'Sesi draft berakhir setelah 10 menit tidak aktif. Form telah di-reset bersih.',
            'warning'
          )
        } else {
          const defaults = createInitialData()
          setData({
            logoUrl: parsed.logoUrl || defaults.logoUrl,
            tanggal: parsed.tanggal || defaults.tanggal,
            foodPhotoUrl: parsed.foodPhotoUrl || '',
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
              serat: parsed.porsiKecil?.serat ?? defaults.porsiKecil.serat,
            },
            porsiBesar: {
              energi: parsed.porsiBesar?.energi ?? defaults.porsiBesar.energi,
              protein: parsed.porsiBesar?.protein ?? defaults.porsiBesar.protein,
              lemak: parsed.porsiBesar?.lemak ?? defaults.porsiBesar.lemak,
              karbohidrat:
                parsed.porsiBesar?.karbohidrat ?? defaults.porsiBesar.karbohidrat,
              serat: parsed.porsiBesar?.serat ?? defaults.porsiBesar.serat,
            },
          })
          touchDraftActivity(Date.now())
          setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
        }
      } else {
        setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
      }
    } catch {
      clearAllPamfletDraftStorage()
    } finally {
      setHydrated(true)
    }
  }, [showToast])

  // Auto-save draft to localStorage with lastActivityAt timestamp
  useEffect(() => {
    if (!hydrated) return
    if (!hasNonDefaultDraftData(data)) {
      return
    }
    const now = Date.now()
    touchDraftActivity(now)
    try {
      const envelope: StoredDraftEnvelope = { data, lastActivityAt: now }
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(envelope))
      setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
    } catch {
      try {
        const lightDraft: PamfletMenuData = {
          ...data,
          logoUrl: data.logoUrl.startsWith('data:') ? '/logo-bgn.png' : data.logoUrl,
          foodPhotoUrl: data.foodPhotoUrl.startsWith('data:')
            ? ''
            : data.foodPhotoUrl,
          watermarkUrl: data.watermarkUrl.startsWith('data:')
            ? ''
            : data.watermarkUrl,
        }
        const envelope: StoredDraftEnvelope = {
          data: lightDraft,
          lastActivityAt: now,
        }
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(envelope))
        setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
      } catch {
        setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
      }
    }
  }, [data, hydrated])

  // Monitor visibilitychange, focus, active inputs & 15s interval for 10-min auto-expiry
  useEffect(() => {
    if (!hydrated) return

    const expireAndReset = (): boolean => {
      const lastTs = readLastActivityAt()
      if (!isDraftExpired(lastTs, Date.now())) {
        return false
      }
      clearAllPamfletDraftStorage()
      setData(createInitialData())
      setIsLightboxOpen(false)
      setLightboxDataUrl(null)
      setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
      showToast(
        'Sesi draft berakhir setelah 10 menit tidak aktif. Form telah di-reset bersih.',
        'warning'
      )
      return true
    }

    const recordUserActivity = () => {
      const now = Date.now()
      if (now - lastActivityThrottleRef.current < 4000) return
      if (!hasNonDefaultDraftData(dataRef.current)) return
      lastActivityThrottleRef.current = now
      touchDraftActivity(now)
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        if (
          hasNonDefaultDraftData(dataRef.current) &&
          !isDraftExpired(readLastActivityAt(), Date.now())
        ) {
          touchDraftActivity(Date.now())
        }
      } else if (document.visibilityState === 'visible') {
        expireAndReset()
      }
    }

    const handleWindowFocus = () => {
      expireAndReset()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', handleWindowFocus)
    window.addEventListener('pointerdown', recordUserActivity, { passive: true })
    window.addEventListener('keydown', recordUserActivity, { passive: true })

    const intervalId = window.setInterval(expireAndReset, 15000)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', handleWindowFocus)
      window.removeEventListener('pointerdown', recordUserActivity)
      window.removeEventListener('keydown', recordUserActivity)
      window.clearInterval(intervalId)
    }
  }, [hydrated, showToast])

  const renderPosterDataUrl = useCallback(
    async (format: 'png' | 'jpg'): Promise<string> => {
      const node = posterRef.current
      if (!node) {
        throw new Error('Canvas poster belum siap')
      }
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready
      }

      // Ensure all <img> assets inside offscreen master poster have decoded (important on iOS Safari)
      const imgs = Array.from(node.querySelectorAll('img'))
      await Promise.all(
        imgs.map(async (img) => {
          if (!img.complete) {
            await new Promise<void>((resolve) => {
              img.addEventListener('load', () => resolve(), { once: true })
              img.addEventListener('error', () => resolve(), { once: true })
            })
          }
          if (typeof img.decode === 'function') {
            try {
              await img.decode()
            } catch {
              // ignore decode rejection on already broken images
            }
          }
        })
      )

      const commonOptions = {
        width: 540,
        height: 675,
        canvasWidth: 540,
        canvasHeight: 675,
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#F4F5F7',
        skipAutoScale: true,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
          margin: '0',
        },
      }

      // Two-pass render (warm-up first, capture second) ensures WebKit/iOS loads fonts & base64 images cleanly
      await toPng(node, commonOptions)
      await new Promise((resolve) => window.setTimeout(resolve, 40))

      return format === 'png'
        ? toPng(node, commonOptions)
        : toJpeg(node, { ...commonOptions, quality: 0.95 })
    },
    []
  )

  // Instant responsive CSS scaling via ResizeObserver (0ms typing latency)
  useEffect(() => {
    const el = previewContainerRef.current
    if (!el) return
    const updateScale = () => {
      const style = window.getComputedStyle(el)
      const padX =
        (parseFloat(style.paddingLeft) || 0) +
        (parseFloat(style.paddingRight) || 0)
      const availableWidth = Math.max(0, el.clientWidth - padX)
      const isDesktop = window.innerWidth >= 1280
      const maxHeightScale = isDesktop
        ? Math.max(0.6, (window.innerHeight - 175) / 675)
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

  // Close lightbox on Escape key
  useEffect(() => {
    if (!isLightboxOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isLightboxOpen])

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

  const handleSelectQuickChip = (index: number, chipName: string) => {
    handleMenuItemChange(index, chipName)
    const res = learnMenuItem(menuDictRef.current, index, chipName, {
      incrementExisting: true,
    })
    setMenuDict(res.nextDict)
  }

  const handleLearnTypedMenuItem = (index: number, rawValue: string) => {
    const res = learnMenuItem(menuDictRef.current, index, rawValue, {
      incrementExisting: true,
    })
    setMenuDict(res.nextDict)
    if (res.addedNew && res.matchedName) {
      showToast(`"${res.matchedName}" otomatis tersimpan ke kamus menu`, 'success')
    }
  }

  const handleDeleteCustomChip = (index: number, chipName: string) => {
    const nextDict = removeCustomMenuItem(menuDictRef.current, index, chipName)
    setMenuDict(nextDict)
    showToast(`"${chipName}" dihapus dari kamus menu`, 'success')
  }

  const syncMenuDictionaryFromCurrentItems = useCallback(() => {
    const res = learnAllMenuItems(menuDictRef.current, dataRef.current.menuItems, {
      incrementExisting: false,
    })
    if (res.newlyAdded.length > 0) {
      setMenuDict(res.nextDict)
    }
  }, [])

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
    clearAllPamfletDraftStorage()
    setData(createInitialData())
    setDraftStatus('Draft aktif (Auto-reset 10 menit jika ditinggal)')
    showToast('Form direset ke nilai awal (0 & -)', 'success')
  }

  const handleOpenLightbox = async () => {
    setIsLightboxOpen(true)
    setLightboxDataUrl(null)
    setIsLoadingLightbox(true)
    try {
      const url = await renderPosterDataUrl('png')
      setLightboxDataUrl(url)
    } catch {
      showToast('Gagal menyiapkan gambar zoom HD', 'error')
      setIsLightboxOpen(false)
    } finally {
      setIsLoadingLightbox(false)
    }
  }

  const liveProgress = getMenuDraftProgress({
    items: data.menuItems,
    porsiKecil: data.porsiKecil,
    porsiBesar: data.porsiBesar,
    foodPhotoUrl: data.foodPhotoUrl,
    status: editorMode === 'draft' ? 'draft' : 'published',
  })

  const handleSelectCreateDraftMode = () => {
    clearAllPamfletDraftStorage()
    setData(createInitialData())
    setEditorMode('draft')
    setPublishErrors([])
    setIsGateModalOpen(false)
    showToast(
      'Mode Draft aktif — Foto ompreng bersifat opsional. Silakan cicil pengisian.',
      'success'
    )
  }

  const handleSelectPublishDirectMode = () => {
    clearAllPamfletDraftStorage()
    setData(createInitialData())
    setEditorMode('publish')
    setPublishErrors([])
    setIsGateModalOpen(false)
    showToast(
      'Mode Siap Terbit aktif — Lengkapi daftar menu, nilai gizi, dan foto ompreng.',
      'success'
    )
  }

  const handleLoadDraftIntoEditor = (rec: ArsipMenuGiziRecord) => {
    const dp = rec.draft_payload
    const rawItems =
      dp?.menuItems && dp.menuItems.length > 0
        ? [...dp.menuItems]
        : [...rec.items]
    while (rawItems.length < 5) {
      rawItems.push('-')
    }

    const defaults = createInitialData()
    setData({
      logoUrl: dp?.logoUrl || defaults.logoUrl,
      tanggal: rec.tanggal_menu || dp?.tanggal || defaults.tanggal,
      foodPhotoUrl: dp?.foodPhotoUrl || '',
      foodPhotoZoom:
        typeof dp?.foodPhotoZoom === 'number' ? dp.foodPhotoZoom : 1,
      foodPhotoPosX: typeof dp?.foodPhotoPosX === 'number' ? dp.foodPhotoPosX : 0,
      foodPhotoPosY: typeof dp?.foodPhotoPosY === 'number' ? dp.foodPhotoPosY : 0,
      watermarkUrl: dp?.watermarkUrl || '',
      watermarkOpacity:
        typeof dp?.watermarkOpacity === 'number' ? dp.watermarkOpacity : 0.1,
      menuItems: rawItems,
      porsiKecil: {
        energi: dp?.porsiKecil?.energi ?? rec.porsi_kecil.energi ?? '0',
        protein: dp?.porsiKecil?.protein ?? rec.porsi_kecil.protein ?? '0',
        lemak: dp?.porsiKecil?.lemak ?? rec.porsi_kecil.lemak ?? '0',
        karbohidrat:
          dp?.porsiKecil?.karbohidrat ?? rec.porsi_kecil.karbohidrat ?? '0',
        serat: dp?.porsiKecil?.serat ?? rec.porsi_kecil.serat ?? '0',
      },
      porsiBesar: {
        energi: dp?.porsiBesar?.energi ?? rec.porsi_besar.energi ?? '0',
        protein: dp?.porsiBesar?.protein ?? rec.porsi_besar.protein ?? '0',
        lemak: dp?.porsiBesar?.lemak ?? rec.porsi_besar.lemak ?? '0',
        karbohidrat:
          dp?.porsiBesar?.karbohidrat ?? rec.porsi_besar.karbohidrat ?? '0',
        serat: dp?.porsiBesar?.serat ?? rec.porsi_besar.serat ?? '0',
      },
    })
    setEditorMode(rec.status === 'draft' ? 'draft' : 'publish')
    setPublishErrors([])
    setIsGateModalOpen(false)
    showToast(
      `Draft ${rec.hari_tanggal_label || rec.tanggal_menu} berhasil dimuat ke editor!`,
      'success'
    )
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleDeleteDraftFromGate = async (rec: ArsipMenuGiziRecord) => {
    setDeletingDraftDate(rec.tanggal_menu)
    try {
      await deleteArsipMenuGiziRow(rec)
      setDraftRecords((prev) =>
        prev.filter((r) => r.tanggal_menu !== rec.tanggal_menu)
      )
      window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
      showToast('Draft menu berhasil dihapus', 'success')
    } finally {
      setDeletingDraftDate(null)
    }
  }

  const handleSaveAsDraft = async () => {
    syncMenuDictionaryFromCurrentItems()
    const targetDate = data.tanggal || getJakartaTodayIso()
    const badge = formatTanggalBadgeIndonesia(targetDate)
    const captionWa = buildMenuCaptions({ ...data, tanggal: targetDate }).whatsapp

    setIsSavingDraft(true)
    setPublishErrors([])
    try {
      const res = await saveDraftMenuGizi({
        tanggalMenu: targetDate,
        hariTanggalLabel: `${badge.hari}, ${badge.tanggal}`,
        draftData: { ...data, tanggal: targetDate },
        captionWa,
      })
      setEditorMode('draft')
      window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
      await loadDraftList()
      if (res.savedToCloud) {
        showToast(
          'Draft menu berhasil disimpan! Anda dapat melanjutkannya kapan saja.',
          'success'
        )
      } else {
        showToast(
          `Draft menu berhasil disimpan! (${res.warningMessage || 'Cache lokal'})`,
          'warning'
        )
      }
    } catch (err) {
      console.error('Save draft error:', err)
      showToast('Gagal menyimpan draft menu. Silakan coba lagi.', 'error')
    } finally {
      setIsSavingDraft(false)
    }
  }

  const handlePublishPamflet = async () => {
    syncMenuDictionaryFromCurrentItems()
    const progress = getMenuDraftProgress({
      items: data.menuItems,
      porsiKecil: data.porsiKecil,
      porsiBesar: data.porsiBesar,
      foodPhotoUrl: data.foodPhotoUrl,
    })

    if (progress.missingReasons.length > 0) {
      setPublishErrors(progress.missingReasons)
      showToast(progress.missingReasons[0], 'error')
      if (!progress.hasFoodPhoto) {
        photoSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        })
      } else {
        formSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }
      return
    }

    if (!posterRef.current) {
      showToast('Canvas poster belum siap', 'error')
      return
    }

    setPublishErrors([])
    setIsPublishing(true)
    try {
      const targetDate = data.tanggal || getJakartaTodayIso()
      const badge = formatTanggalBadgeIndonesia(targetDate)
      const captionWa = buildMenuCaptions({ ...data, tanggal: targetDate }).whatsapp
      const pngDataUrl = await renderPosterDataUrl('png')

      const res = await saveArsipMenuGizi({
        pngDataUrl,
        tanggalMenu: targetDate,
        hariTanggalLabel: `${badge.hari}, ${badge.tanggal}`,
        items: data.menuItems,
        porsiKecil: data.porsiKecil,
        porsiBesar: data.porsiBesar,
        captionWa,
        draftPayload: { ...data, tanggal: targetDate },
      })

      setEditorMode('publish')
      window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
      await loadDraftList()

      if (res.savedToCloud) {
        showToast(
          'Pamflet resmi diterbitkan! Tayang di Beranda & Mode Layar TV serta siap diunduh PNG/JPG.',
          'success'
        )
      } else {
        showToast(
          'Pamflet diterbitkan di arsip lokal (jalankan SQL arsip_menu_gizi di Supabase untuk sync cloud).',
          'warning'
        )
      }
    } catch (err) {
      console.error('Publish pamflet error:', err)
      showToast('Gagal menerbitkan pamflet menu. Silakan coba lagi.', 'error')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleExport = async (format: 'png' | 'jpg') => {
    syncMenuDictionaryFromCurrentItems()
    if (!hasUploadedFoodPhoto(data.foodPhotoUrl)) {
      showToast(
        'Upload foto ompreng terlebih dahulu sebelum mengunduh pamflet JPG/PNG.',
        'warning'
      )
      photoSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      })
      return
    }
    if (!posterRef.current) {
      showToast('Canvas poster belum siap', 'error')
      return
    }
    setIsExporting(format)
    try {
      const dataUrl = await renderPosterDataUrl(format)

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

  const handleArchivePamflet = async (
    pngDataUrl: string,
    captionWa: string
  ) => {
    syncMenuDictionaryFromCurrentItems()
    if (!hasUploadedFoodPhoto(data.foodPhotoUrl)) {
      showToast(
        'Upload foto ompreng terlebih dahulu sebelum menerbitkan pamflet.',
        'warning'
      )
      return
    }
    const targetDate = data.tanggal || getJakartaTodayIso()
    const badge = formatTanggalBadgeIndonesia(targetDate)
    const res = await saveArsipMenuGizi({
      pngDataUrl,
      tanggalMenu: targetDate,
      hariTanggalLabel: `${badge.hari}, ${badge.tanggal}`,
      items: data.menuItems,
      porsiKecil: data.porsiKecil,
      porsiBesar: data.porsiBesar,
      captionWa,
      draftPayload: { ...data, tanggal: targetDate },
    })

    setEditorMode('publish')
    window.dispatchEvent(new CustomEvent('sppg-arsip-menu-updated'))
    await loadDraftList()

    if (res.savedToCloud) {
      showToast(
        res.compressedSizeKB
          ? `Pamflet terkompresi (${res.compressedSizeKB} KB), diterbitkan ke Arsip, Beranda & Layar TV!`
          : 'Pamflet diterbitkan ke Arsip, Beranda & Layar TV!',
        'success'
      )
    } else {
      showToast(
        'Pamflet tersimpan di cache arsip lokal (jalankan SQL arsip_menu_gizi di Supabase untuk sync cloud).',
        'warning'
      )
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-14">
      <div className="max-w-[1440px] mx-auto px-2 sm:px-6 lg:px-8 pt-4 sm:pt-6">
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

        {/* Bar Kontrol Draft & Publish di Atas Editor Pamflet */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm mb-6 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
            {/* Mode Indicator + 3 Progress Badges */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {editorMode === 'draft' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold">
                    <FileEdit size={13} />
                    Mode Draft (Cicil Bertahap • Foto Opsional)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-extrabold">
                    <Rocket size={13} />
                    Mode Siap Terbit (Tayang TV &amp; Beranda)
                  </span>
                )}

                <span className="text-xs font-semibold text-slate-500">
                  Target Tanggal:{' '}
                  <strong className="text-slate-900">
                    {tanggalBadge.hari}, {tanggalBadge.tanggal}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    liveProgress.hasItems
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {liveProgress.hasItems ? (
                    <>
                      <CheckCircle2 size={11} /> Daftar Lauk
                    </>
                  ) : (
                    '○ Daftar Lauk'
                  )}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    liveProgress.hasNutrition
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {liveProgress.hasNutrition ? (
                    <>
                      <CheckCircle2 size={11} /> Nilai Gizi
                    </>
                  ) : (
                    '○ Nilai Gizi'
                  )}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    liveProgress.hasFoodPhoto
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-100 text-amber-900 border-amber-300'
                  }`}
                >
                  {liveProgress.hasFoodPhoto ? (
                    <>
                      <CheckCircle2 size={11} /> Foto Ompreng
                    </>
                  ) : (
                    <>
                      <Clock size={11} /> Belum Ada Foto
                    </>
                  )}
                </span>
              </div>
            </div>

            {/* Action Buttons: Open Gate, Save Draft, Publish */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsGateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                <FolderOpen size={15} className="text-amber-600" />
                <span>Buka Gerbang / Daftar Draft ({draftRecords.length})</span>
              </button>

              <button
                type="button"
                disabled={isSavingDraft || isPublishing}
                onClick={handleSaveAsDraft}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-xs transition-colors cursor-pointer"
              >
                {isSavingDraft ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Menyimpan Draft...
                  </>
                ) : (
                  <>
                    <Save size={15} />
                    Simpan sebagai Draft
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isPublishing || isSavingDraft}
                onClick={handlePublishPamflet}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
              >
                {isPublishing ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Menerbitkan...
                  </>
                ) : (
                  <>
                    <Rocket size={15} />
                    Terbitkan Pamflet (Publish)
                  </>
                )}
              </button>
            </div>
          </div>

          {publishErrors.length > 0 ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex items-start gap-2 text-xs text-rose-800">
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">
                  Lengkapi syarat berikut sebelum klik Terbitkan Pamflet (atau simpan sebagai Draft dahulu):
                </p>
                <ul className="list-disc list-inside mt-1 space-y-0.5 font-semibold">
                  {publishErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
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

              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold">
                  <Lock size={12} className="text-slate-600 shrink-0" />
                  Footer Sosmed Paten: IG &amp; TikTok{' '}
                  <span className="font-extrabold text-slate-900">
                    {LOCKED_SOCIAL_HANDLE}
                  </span>
                </span>
              </div>
            </section>

            {/* 2. Foto Ompreng (4:3 Landscape) & Watermark Dapur */}
            <section
              ref={photoSectionRef}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Camera size={18} className="text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    2. Foto Menu Makanan (Ompreng) &amp; Watermark
                  </h2>
                </div>
                {hasUploadedFoodPhoto(data.foodPhotoUrl) ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 size={12} /> Foto Ompreng Siap
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                    <Clock size={12} />{' '}
                    {editorMode === 'draft'
                      ? 'Opsional di Mode Draft'
                      : 'Wajib untuk Terbitkan Pamflet'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[176px_1fr] gap-4 items-start">
                <div className="w-44 aspect-[330/235] rounded-[20px] bg-white p-1 border-2 border-[#FDE68A] shadow-sm shrink-0 overflow-hidden mx-auto sm:mx-0">
                  <div className="w-full h-full rounded-xl overflow-hidden bg-slate-50">
                    {data.foodPhotoUrl && data.foodPhotoUrl.trim().length > 0 ? (
                      <img
                        src={data.foodPhotoUrl}
                        alt="Preview Foto Menu"
                        style={{
                          transform: `scale(${data.foodPhotoZoom || 1}) translate(${data.foodPhotoPosX || 0}%, ${data.foodPhotoPosY || 0}%)`,
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-center px-3 border border-dashed border-amber-300 rounded-xl bg-amber-50/50">
                        <Camera size={22} className="text-amber-600 mb-1" />
                        <span className="text-[11px] font-bold text-slate-700 leading-tight">
                          Belum Ada Foto Ompreng
                        </span>
                      </div>
                    )}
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
                      setPublishErrors((prev) =>
                        prev.filter((err) => !err.toLowerCase().includes('foto'))
                      )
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
                    {data.foodPhotoUrl && data.foodPhotoUrl.trim().length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            foodPhotoUrl: '',
                            foodPhotoZoom: 1,
                            foodPhotoPosX: 0,
                            foodPhotoPosY: 0,
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 size={13} />
                        Hapus Foto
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
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    3. Daftar Item Menu
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ketuk chip siap pakai di bawah input atau ketik menu baru (tersimpan otomatis ke kamus permanen).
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

              <MenuItemQuickInputList
                menuItems={data.menuItems}
                menuDict={menuDict}
                onChangeItem={handleMenuItemChange}
                onSelectChip={handleSelectQuickChip}
                onLearnItem={handleLearnTypedMenuItem}
                onDeleteCustomChip={handleDeleteCustomChip}
                onMoveItem={handleMoveMenuItem}
                onRemoveItem={handleRemoveMenuItem}
              />
            </section>

            {/* 4. Tabel Nilai Gizi (2 Kolom) */}
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">
                  4. Nilai Gizi per Porsi (2 Kolom)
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
                          { field: 'serat', label: 'Serat (gram)' },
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

          {/* RIGHT PANEL: LIVE PREVIEW PAMFLET, DOWNLOAD & AUTO-CAPTION SHARE */}
          <div
            id="preview-pamflet"
            ref={previewSectionRef}
            className="xl:col-span-6 space-y-5"
          >
            <div className="bg-white border border-slate-200 rounded-2xl p-1.5 sm:p-5 shadow-sm space-y-3 sm:space-y-4">
              {/* Preview Toolbar + Download Actions */}
              <div className="px-1.5 sm:px-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FileImage size={18} className="text-emerald-600" />
                    Live Preview Pamflet (Rasio 4:5)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pratinjau instan real-time (0ms) • Ekspor HD{' '}
                    <span className="font-semibold text-slate-700">
                      1080 × 1350 px
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenLightbox}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    <ZoomIn size={15} />
                    Perbesar Preview (Zoom)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('png')}
                    disabled={isExporting !== null}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    {isExporting === 'png' ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        Menyiapkan HD...
                      </>
                    ) : (
                      <>
                        <Download size={16} />
                        Download Foto Pamflet (PNG)
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('jpg')}
                    disabled={isExporting !== null}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
                  >
                    {isExporting === 'jpg' ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        Menyiapkan HD...
                      </>
                    ) : (
                      <>
                        <Download size={15} />
                        Download JPG
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Instant Real-Time 0ms Scaled HTML Poster Canvas */}
              <div
                ref={previewContainerRef}
                className="w-full flex justify-center bg-transparent sm:bg-slate-100/90 rounded-2xl p-0 sm:p-4 border-0 sm:border sm:border-slate-200/80"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleOpenLightbox}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleOpenLightbox()
                    }
                  }}
                  title="Ketuk untuk perbesar preview HD"
                  style={{
                    width: `${Math.ceil(540 * previewScale)}px`,
                    height: `${Math.ceil(675 * previewScale)}px`,
                  }}
                  className="relative rounded-xl border border-slate-200 overflow-hidden cursor-zoom-in"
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

            <AutoCaptionSharePanel
              data={data}
              generatePosterPngDataUrl={() => {
                syncMenuDictionaryFromCurrentItems()
                return renderPosterDataUrl('png')
              }}
              onSaveArchive={handleArchivePamflet}
            />
          </div>
        </div>

        {/* Bottom Archive Section */}
        <ArsipMenuSection onContinueDraft={handleLoadDraftIntoEditor} />
      </div>

      {/* Entry Gate Modal */}
      <MenuEntryGateModal
        isOpen={isGateModalOpen}
        drafts={draftRecords}
        loadingDrafts={loadingDrafts}
        deletingDate={deletingDraftDate}
        onClose={() => setIsGateModalOpen(false)}
        onSelectCreateDraft={handleSelectCreateDraftMode}
        onSelectPublishDirect={handleSelectPublishDirectMode}
        onContinueDraft={handleLoadDraftIntoEditor}
        onDeleteDraft={handleDeleteDraftFromGate}
      />

      {/* Fullscreen Lightbox Modal (on-demand HD render, supports mobile pinch-to-zoom) */}
      {isLightboxOpen ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xs flex flex-col"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/95 border-b border-slate-800 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold leading-tight">
                Preview Pamflet HD (1080 × 1350 px)
              </p>
              <p className="text-[11px] text-slate-400">
                Gunakan dua jari (pinch) di HP untuk zoom atau geser detail gambar.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExport('png')}
                disabled={isExporting !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {isExporting === 'png' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                PNG
              </button>
              <button
                type="button"
                onClick={() => handleExport('jpg')}
                disabled={isExporting !== null}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
              >
                {isExporting === 'jpg' ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                JPG
              </button>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="Tutup Preview"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-200 text-xs font-bold cursor-pointer"
              >
                <X size={15} />
                Tutup
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto p-2 sm:p-6 flex items-center justify-center"
            style={{ touchAction: 'pinch-zoom pan-x pan-y' }}
          >
            {isLoadingLightbox || !lightboxDataUrl ? (
              <div className="flex flex-col items-center gap-2 text-white">
                <Loader2 size={28} className="animate-spin text-amber-400" />
                <span className="text-xs font-semibold">Menyiapkan HD...</span>
              </div>
            ) : (
              <img
                src={lightboxDataUrl}
                alt="Fullscreen Preview Pamflet Menu Gizi"
                onClick={(e) => e.stopPropagation()}
                className="max-w-full max-h-full w-auto h-auto rounded-xl object-contain"
              />
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
