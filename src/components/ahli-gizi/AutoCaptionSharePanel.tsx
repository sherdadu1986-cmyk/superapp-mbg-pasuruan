'use client'

import React, { useMemo, useState } from 'react'
import {
  Archive,
  Check,
  Copy,
  Instagram,
  Loader2,
  MessageCircle,
  Music2,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react'
import {
  formatTanggalBadgeIndonesia,
  PamfletMenuData,
} from '@/components/ahli-gizi/PamfletPosterCanvas'
import { useToast } from '@/components/toast'

export type SharePlatform = 'whatsapp' | 'instagram' | 'tiktok'

export function buildMenuCaptions(
  data: PamfletMenuData
): Record<SharePlatform, string> {
  const { hari, tanggal } = formatTanggalBadgeIndonesia(data.tanggal)
  const items = data.menuItems
    .map((m) => m.trim())
    .filter((m) => m.length > 0 && m !== '-')
  const bulletList = items.map((m) => `• ${m}`).join('\n')

  const kecil = data.porsiKecil
  const besar = data.porsiBesar

  const whatsapp = [
    '*MENU MAKAN BERGIZI GRATIS (MBG) HARI INI* 🍱',
    `📅 *${hari}, ${tanggal}*`,
    '🏢 *SPPG Pasuruan Wonorejo – Kidul Dalem*',
    ...(items.length > 0 ? ['', '*Daftar Menu:*', bulletList] : []),
    '',
    '*Informasi Nilai Gizi:*',
    `⚡ *Porsi Kecil:* Energi ${kecil.energi || '0'} kkal | Protein ${kecil.protein || '0'} gr | Lemak ${kecil.lemak || '0'} gr | Karbohidrat ${kecil.karbohidrat || '0'} gr | Serat ${kecil.serat || '0'} gr`,
    `⭐ *Porsi Besar:* Energi ${besar.energi || '0'} kkal | Protein ${besar.protein || '0'} gr | Lemak ${besar.lemak || '0'} gr | Karbohidrat ${besar.karbohidrat || '0'} gr | Serat ${besar.serat || '0'} gr`,
    '',
    '_Gizi Sehat, Generasi Kuat_ 🇮🇩',
  ].join('\n')

  const instagram = [
    `Menu Makan Bergizi Gratis Hari Ini! 🍽️✨`,
    `📅 ${hari}, ${tanggal}`,
    '',
    `Halo Ayah, Bunda, dan Adik-Adik hebat! Berikut sajian bergizi seimbang yang disiapkan khusus hari ini oleh SPPG Pasuruan Wonorejo – Kidul Dalem:`,
    ...(items.length > 0 ? ['', bulletList] : []),
    '',
    `📊 Ringkasan Gizi:`,
    `• Porsi Kecil: ${kecil.energi || '0'} kkal (Protein ${kecil.protein || '0'}g | Lemak ${kecil.lemak || '0'}g | Karbo ${kecil.karbohidrat || '0'}g | Serat ${kecil.serat || '0'}g)`,
    `• Porsi Besar: ${besar.energi || '0'} kkal (Protein ${besar.protein || '0'}g | Lemak ${besar.lemak || '0'}g | Karbo ${besar.karbohidrat || '0'}g | Serat ${besar.serat || '0'}g)`,
    '',
    `Yuk habiskan makanannya agar tumbuh sehat, cerdas, dan bertenaga! 💪😊`,
    '',
    `#MakanBergiziGratis #BadanGiziNasional #SPPGWonorejo #GiziSehatGenerasiKuat #MenuMBG`,
  ].join('\n')

  const tiktok = [
    `Spill menu MBG hari ini (${hari}, ${tanggal})! 🍱🔥`,
    '',
    ...(items.length > 0 ? [items.join(' • ')] : []),
    `⚡ Porsi Kecil: ${kecil.energi || '0'} kkal (Serat ${kecil.serat || '0'} gr) | ⭐ Porsi Besar: ${besar.energi || '0'} kkal (Serat ${besar.serat || '0'} gr)`,
    '',
    `Lauk lengkap, segar, dan terukur nutrisinya oleh Ahli Gizi SPPG Wonorejo! Gizi Sehat, Generasi Kuat 🇮🇩`,
    '',
    `#MakanBergiziGratis #MBG #SPPGWonorejo #MenuSehat #BGN`,
  ].join('\n')

  return { whatsapp, instagram, tiktok }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

interface AutoCaptionSharePanelProps {
  data: PamfletMenuData
  generatePosterPngDataUrl: () => Promise<string>
  onSaveArchive?: (pngDataUrl: string, captionWa: string) => Promise<void>
}

export default function AutoCaptionSharePanel({
  data,
  generatePosterPngDataUrl,
  onSaveArchive,
}: AutoCaptionSharePanelProps) {
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<SharePlatform>('whatsapp')
  const [overrides, setOverrides] = useState<
    Partial<Record<SharePlatform, string>>
  >({})
  const [copiedJustNow, setCopiedJustNow] = useState(false)
  const [sharingPlatform, setSharingPlatform] = useState<SharePlatform | null>(
    null
  )
  const [isSavingArchiveOnly, setIsSavingArchiveOnly] = useState(false)

  const autoCaptions = useMemo(() => buildMenuCaptions(data), [data])

  const getCaptionFor = (platform: SharePlatform) =>
    overrides[platform] !== undefined
      ? (overrides[platform] as string)
      : autoCaptions[platform]

  const currentCaption = getCaptionFor(activeTab)
  const isManuallyEdited = overrides[activeTab] !== undefined

  const handleCopyCaption = async () => {
    const ok = await copyTextToClipboard(currentCaption)
    if (ok) {
      setCopiedJustNow(true)
      showToast('Caption berhasil disalin!', 'success')
      setTimeout(() => setCopiedJustNow(false), 1800)
    } else {
      showToast('Gagal menyalin ke clipboard browser', 'error')
    }
  }

  const handleResetTabCaption = () => {
    setOverrides((prev) => {
      const next = { ...prev }
      delete next[activeTab]
      return next
    })
    showToast('Caption disinkronkan ulang dengan data form', 'success')
  }

  const handleSmartShare = async (platform: SharePlatform) => {
    setActiveTab(platform)
    const targetCaption = getCaptionFor(platform)
    setSharingPlatform(platform)

    try {
      await copyTextToClipboard(targetCaption)

      const pngDataUrl = await generatePosterPngDataUrl()
      const safeDate = data.tanggal || 'hari-ini'
      const filename = `Menu_SPPG_${safeDate}.png`

      // Auto-archive in background to Supabase Storage & arsip_menu_gizi when sharing to WhatsApp
      if (platform === 'whatsapp' && onSaveArchive) {
        void onSaveArchive(pngDataUrl, targetCaption)
      }

      const res = await fetch(pngDataUrl)
      const blob = await res.blob()
      const imageFile = new File([blob], filename, { type: 'image/png' })

      const canNativeShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [imageFile] })

      if (canNativeShareFiles) {
        try {
          await navigator.share({
            files: [imageFile],
            title: 'Menu MBG Hari Ini',
            text: targetCaption,
          })
          showToast(
            'Caption tersalin & pamflet siap dibagikan!',
            'success'
          )
          return
        } catch (shareErr) {
          if (
            shareErr instanceof Error &&
            shareErr.name === 'AbortError'
          ) {
            return
          }
          // Fall through to desktop/fallback download + open URL
        }
      }

      // Desktop / non-file-share fallback: download PNG + copy caption + open platform tab
      const link = document.createElement('a')
      link.download = filename
      link.href = pngDataUrl
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      showToast(
        'Gambar terunduh & caption tersalin! Silakan paste di tab yang terbuka',
        'success'
      )

      const targetUrl =
        platform === 'whatsapp'
          ? `https://wa.me/?text=${encodeURIComponent(targetCaption)}`
          : platform === 'instagram'
            ? 'https://www.instagram.com/'
            : 'https://www.tiktok.com/upload'

      window.open(targetUrl, '_blank', 'noopener,noreferrer')
    } catch (err) {
      console.error('Smart share error:', err)
      showToast('Gagal menyiapkan pamflet untuk dibagikan', 'error')
    } finally {
      setSharingPlatform(null)
    }
  }

  const tabs: Array<{
    id: SharePlatform
    label: string
    sub: string
  }> = [
    { id: 'whatsapp', label: 'Grup WhatsApp', sub: 'Sekolah / Posyandu' },
    { id: 'instagram', label: 'Instagram', sub: 'Feed / Story' },
    { id: 'tiktok', label: 'TikTok', sub: 'Photo Post' },
  ]

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Sparkles size={18} className="text-amber-500" />
            Auto-Caption &amp; Bagikan ke WA, IG, &amp; TikTok
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Caption otomatis mengikuti Tanggal, Daftar Menu, &amp; Nilai Gizi di atas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isManuallyEdited ? (
            <button
              type="button"
              onClick={handleResetTabCaption}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <RefreshCw size={12} />
              Sinkronkan Ulang
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            {copiedJustNow ? (
              <>
                <Check size={14} className="text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy size={14} />
                Salin Caption
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3 Platform Tabs */}
      <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1 rounded-xl">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-2 rounded-lg text-center transition-all cursor-pointer ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <div className="text-xs font-bold leading-tight">{tab.label}</div>
              <div className="text-[10px] text-slate-500 leading-tight hidden sm:block mt-0.5">
                {tab.sub}
              </div>
            </button>
          )
        })}
      </div>

      {/* Editable Live Caption Box */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-slate-500">
          <span>
            Pratinjau &amp; Edit Caption ({tabs.find((t) => t.id === activeTab)?.label})
          </span>
          {isManuallyEdited ? (
            <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
              Diedit manual
            </span>
          ) : (
            <span className="font-medium text-emerald-700">
              Auto-sync aktif
            </span>
          )}
        </div>

        <textarea
          rows={9}
          value={currentCaption}
          onChange={(e) =>
            setOverrides((prev) => ({
              ...prev,
              [activeTab]: e.target.value,
            }))
          }
          className="w-full p-3.5 rounded-xl border border-slate-300 bg-slate-50/70 focus:bg-white text-slate-800 text-xs sm:text-[13px] leading-relaxed font-mono sm:font-sans focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 resize-y"
        />
      </div>

      {/* 3 Smart Share Buttons */}
      <div className="pt-1 space-y-2">
        <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
          <Send size={12} />
          Bagikan Langsung (otomatis salin caption + kirim/unduh poster HD PNG):
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* WhatsApp */}
          <button
            type="button"
            disabled={sharingPlatform !== null}
            onClick={() => handleSmartShare('whatsapp')}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            {sharingPlatform === 'whatsapp' ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Menyiapkan HD...
              </>
            ) : (
              <>
                <MessageCircle size={16} />
                Bagikan ke Grup WA
              </>
            )}
          </button>

          {/* Instagram */}
          <button
            type="button"
            disabled={sharingPlatform !== null}
            onClick={() => handleSmartShare('instagram')}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:brightness-105 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer"
          >
            {sharingPlatform === 'instagram' ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Menyiapkan HD...
              </>
            ) : (
              <>
                <Instagram size={16} />
                Bagikan ke Instagram
              </>
            )}
          </button>

          {/* TikTok */}
          <button
            type="button"
            disabled={sharingPlatform !== null || isSavingArchiveOnly}
            onClick={() => handleSmartShare('tiktok')}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            {sharingPlatform === 'tiktok' ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Menyiapkan HD...
              </>
            ) : (
              <>
                <Music2 size={16} />
                Bagikan ke TikTok
              </>
            )}
          </button>
        </div>

        {/* Optional Archive Without Sharing */}
        {onSaveArchive ? (
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              Ingin menjadwalkan menu besok lebih awal tanpa mengirim ke grup?
            </p>
            <button
              type="button"
              disabled={sharingPlatform !== null || isSavingArchiveOnly}
              onClick={async () => {
                setIsSavingArchiveOnly(true)
                try {
                  const pngDataUrl = await generatePosterPngDataUrl()
                  await onSaveArchive(pngDataUrl, getCaptionFor('whatsapp'))
                } catch (err) {
                  console.error('Archive-only error:', err)
                  showToast('Gagal menyimpan pamflet ke Arsip', 'error')
                } finally {
                  setIsSavingArchiveOnly(false)
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 text-indigo-900 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              {isSavingArchiveOnly ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Menyimpan Arsip...
                </>
              ) : (
                <>
                  <Archive size={14} />
                  Simpan ke Arsip Tanpa Share
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
