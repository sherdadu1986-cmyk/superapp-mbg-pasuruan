'use client'

import React from 'react'

export interface GiziValues {
  energi: string
  protein: string
  lemak: string
  karbohidrat: string
}

export interface SocialMediaConfig {
  instagram: {
    enabled: boolean
    handle: string
  }
  tiktok: {
    enabled: boolean
    handle: string
  }
  socialOther: {
    enabled: boolean
    platform: 'facebook' | 'youtube'
    handle: string
  }
}

export interface PamfletMenuData {
  logoUrl: string
  tanggal: string // YYYY-MM-DD
  foodPhotoUrl: string
  foodPhotoZoom: number
  foodPhotoPosX: number
  foodPhotoPosY: number
  watermarkUrl: string
  watermarkOpacity: number
  menuItems: string[]
  porsiKecil: GiziValues
  porsiBesar: GiziValues
  socials: SocialMediaConfig
}

export const LOCKED_INSTITUTION_LINE1 = 'BADAN GIZI NASIONAL'
export const LOCKED_INSTITUTION_LINE2 = 'SPPG PASURUAN WONOREJO WONOREJO'

interface PamfletPosterCanvasProps {
  data: PamfletMenuData
  posterRef?: React.RefObject<HTMLDivElement | null>
}

const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

const BULAN_PENDEK_INDONESIA = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

export function formatTanggalBadgeIndonesia(isoDate: string): {
  hari: string
  tanggal: string
} {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return { hari: 'Kamis', tanggal: '10 Des 2026' }
  }
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) {
    return { hari: 'Kamis', tanggal: '10 Des 2026' }
  }
  const hari = HARI_INDONESIA[dt.getDay()] || 'Hari'
  const bulan = BULAN_PENDEK_INDONESIA[m - 1] || 'Jan'
  const dd = String(d).padStart(2, '0')
  return {
    hari,
    tanggal: `${dd} ${bulan} ${y}`,
  }
}

/* Transparent thin-line spoon & fork decorative illustration at top-right */
function SpoonForkWatermarkSvg() {
  return (
    <svg
      width="150"
      height="150"
      viewBox="0 0 170 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="absolute -top-3 -right-3 opacity-10 pointer-events-none select-none z-0 text-[#16213E]"
    >
      <g
        transform="rotate(-24 85 85)"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M52 24 V58 C52 70 68 70 68 58 V24" />
        <path d="M60 24 V146" />
        <path d="M52 24 V44" />
        <path d="M68 24 V44" />
        <ellipse cx="106" cy="46" rx="14" ry="22" />
        <path d="M106 68 V146" />
      </g>
    </svg>
  )
}

/* Bottom-left & bottom-right navy + gold corner wave ornaments */
function CornerWavesSvg() {
  return (
    <>
      <svg
        width="104"
        height="64"
        viewBox="0 0 148 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute bottom-0 left-0 pointer-events-none select-none z-10"
      >
        <path
          d="M0 24 C36 22, 68 58, 128 92 L0 92 Z"
          fill="#F59E0B"
          fillOpacity="0.92"
        />
        <path d="M0 44 C34 42, 62 70, 102 92 L0 92 Z" fill="#16213E" />
      </svg>

      <svg
        width="104"
        height="64"
        viewBox="0 0 148 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute bottom-0 right-0 pointer-events-none select-none z-10"
      >
        <path
          d="M148 24 C112 22, 80 58, 20 92 L148 92 Z"
          fill="#F59E0B"
          fillOpacity="0.92"
        />
        <path d="M148 44 C114 42, 86 70, 46 92 L148 92 Z" fill="#16213E" />
      </svg>
    </>
  )
}

function MenuCategoryLineIcon({ index }: { index: number }) {
  const slot = index % 5
  if (slot === 0) {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 12h16a8 8 0 0 1-16 0Z" />
        <path d="M7 12a5 5 0 0 1 10 0" />
        <path d="M9 5c0 1.2 1 1.5 1 2.7" />
        <path d="M14 4.5c0 1.2 1 1.5 1 2.7" />
      </svg>
    )
  }
  if (slot === 1) {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23" />
        <path d="m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0 3.54 3.54l2.6-2.6" />
      </svg>
    )
  }
  if (slot === 2) {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    )
  }
  if (slot === 3) {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M5 10h14l-1.5 9a2 2 0 0 1-2 1.7H8.5a2 2 0 0 1-2-1.7L5 10Z" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        <path d="M10 14h4" />
      </svg>
    )
  }
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20.94c1.5 0 2.75 1.06 4 1.06 3 0 6-8 6-12.22A4.91 4.91 0 0 0 17 5c-2.22 0-3.2 1.5-5 1.5S9.22 5 7 5a4.91 4.91 0 0 0-5 4.78C2 14 5 22 8 22c1.25 0 2.5-1.06 4-1.06Z" />
      <path d="M12 6.5c0-2 1-3.5 3-4.5" />
    </svg>
  )
}

function NutritionIcon({
  type,
}: {
  type: 'energi' | 'protein' | 'lemak' | 'karbo'
}) {
  if (type === 'energi') {
    return (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2c.7 3.2-1.2 5.4-2.8 7.3-1.3 1.5-2.2 2.9-2.2 4.9a5 5 0 0 0 10 0c0-3.2-2.2-5.4-3.7-7.7-.6-1-.9-2.3-1.3-4.5Z" />
      </svg>
    )
  }
  if (type === 'protein') {
    return (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 11c0-3-2-5-4.5-5-1.4 0-2.5.8-3 2l-1 3H7a3 3 0 0 0-3 3c0 2.2 1.8 4 4 4h7.5a3.5 3.5 0 0 0 2.5-7Z" />
        <path d="M9.5 14.5c1.5-1 3.5-1 5 0" />
      </svg>
    )
  }
  if (type === 'lemak') {
    return (
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v18" />
        <path d="m12 8 4-3" />
        <path d="m12 8-4-3" />
        <path d="m12 13 4-3" />
        <path d="m12 13-4-3" />
        <path d="m12 18 4-3" />
        <path d="m12 18-4-3" />
      </svg>
    )
  }
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2.5C12 2.5 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z" />
    </svg>
  )
}

function InstagramIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function TikTokIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" />
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

function YouTubeIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#16213E" />
    </svg>
  )
}

function NutritionCard({
  title,
  variant,
  values,
}: {
  title: string
  variant: 'kecil' | 'besar'
  values: GiziValues
}) {
  const rows: Array<{
    key: 'energi' | 'protein' | 'lemak' | 'karbo'
    label: string
    val: string
    unit: string
  }> = [
    { key: 'energi', label: 'Energi', val: values.energi || '-', unit: 'kkal' },
    { key: 'protein', label: 'Protein', val: values.protein || '-', unit: 'gram' },
    { key: 'lemak', label: 'Lemak', val: values.lemak || '-', unit: 'gram' },
    {
      key: 'karbo',
      label: 'Karbohidrat',
      val: values.karbohidrat || '-',
      unit: 'gram',
    },
  ]

  return (
    <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-100 bg-white">
      <div className="bg-[#16213E] text-white px-3.5 py-1.5 flex items-center gap-2 font-bold text-[11.5px]">
        {variant === 'kecil' ? (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="#FBBF24"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        ) : (
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="#FBBF24"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        )}
        <span>{title}</span>
      </div>

      <div className="px-3 py-1.5 space-y-1">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid grid-cols-[16px_68px_8px_1fr] items-center gap-1 text-[10px] leading-tight"
          >
            <span className="w-4 h-4 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <NutritionIcon type={row.key} />
            </span>
            <span className="font-semibold text-slate-600">{row.label}</span>
            <span className="font-semibold text-slate-400 text-center">:</span>
            <span className="font-extrabold text-[#111827] text-right tabular-nums whitespace-nowrap">
              {row.val} {row.unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function PamfletPosterCanvas({
  data,
  posterRef,
}: PamfletPosterCanvasProps) {
  const { hari, tanggal } = formatTanggalBadgeIndonesia(data.tanggal)
  const visibleItems = data.menuItems
    .map((item) => item.trim())
    .filter((item) => item.length > 0)

  const itemCount = visibleItems.length
  const denseItems = itemCount >= 7

  const activeSocials: Array<{
    key: string
    icon: React.ReactNode
    handle: string
  }> = []

  if (data.socials.instagram.enabled && data.socials.instagram.handle.trim()) {
    activeSocials.push({
      key: 'instagram',
      icon: <InstagramIcon />,
      handle: data.socials.instagram.handle.trim(),
    })
  }
  if (data.socials.tiktok.enabled && data.socials.tiktok.handle.trim()) {
    activeSocials.push({
      key: 'tiktok',
      icon: <TikTokIcon />,
      handle: data.socials.tiktok.handle.trim(),
    })
  }
  if (
    data.socials.socialOther.enabled &&
    data.socials.socialOther.handle.trim()
  ) {
    activeSocials.push({
      key: 'socialOther',
      icon:
        data.socials.socialOther.platform === 'youtube' ? (
          <YouTubeIcon />
        ) : (
          <FacebookIcon />
        ),
      handle: data.socials.socialOther.handle.trim(),
    })
  }

  return (
    <div
      ref={posterRef}
      style={{
        width: '540px',
        height: '675px',
        fontFamily: 'var(--font-plus-jakarta-sans), var(--font-inter), sans-serif',
      }}
      className="relative overflow-hidden bg-gradient-to-b from-white via-[#FBFBF9] to-[#F4F5F7] text-[#111827] flex flex-col justify-between select-none shrink-0"
    >
      {/* Optional Kitchen Photo Watermark */}
      {data.watermarkUrl ? (
        <img
          src={data.watermarkUrl}
          alt="Watermark Dapur"
          style={{
            opacity: Math.min(0.18, Math.max(0.05, data.watermarkOpacity)),
          }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
        />
      ) : null}

      {/* Top-right Transparent Spoon & Fork Line-Art */}
      <SpoonForkWatermarkSvg />

      {/* Bottom-left & Bottom-right Navy + Amber Corner Waves */}
      <CornerWavesSvg />

      {/* 1. TOP HEADER (LOCKED BGN + SPPG | TOP-RIGHT DATE PILL) */}
      <header className="relative z-20 px-5 pt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-white shadow-xs ring-1 ring-slate-200 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={data.logoUrl || '/logo-bgn.png'}
              alt="Logo Badan Gizi Nasional"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="border-l-2 border-slate-800 pl-2.5 min-w-0">
            <p className="text-[9px] font-bold tracking-wider text-slate-600 uppercase leading-none">
              {LOCKED_INSTITUTION_LINE1}
            </p>
            <p className="text-[10.5px] font-extrabold text-[#111827] leading-tight uppercase mt-0.5">
              {LOCKED_INSTITUTION_LINE2}
            </p>
          </div>
        </div>

        {/* Top-Right Date Pill */}
        <div className="bg-white shadow-sm border border-slate-100 rounded-full px-3 py-1 inline-flex items-center gap-1.5 shrink-0">
          <span className="w-4 h-4 rounded-full bg-[#1E293B] text-white flex items-center justify-center shrink-0">
            <svg
              width="9"
              height="9"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
          </span>
          <span className="text-[10.5px] font-bold text-slate-800 whitespace-nowrap">
            {hari}, {tanggal}
          </span>
        </div>
      </header>

      {/* 2. CENTERED SINGLE-LINE "Today's Menu" + TAGLINE BELOW */}
      <div className="relative z-20 px-5 pt-1 flex flex-col items-center text-center">
        <div className="inline-flex items-baseline justify-center gap-2.5">
          <span className="text-[38px] leading-none font-extrabold tracking-tight text-[#111827]">
            Today&apos;s
          </span>

          {/* "Menu" with top-right 3 golden sparks + curved underline directly below */}
          <span className="relative inline-flex flex-col items-center">
            <svg
              width="24"
              height="24"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="absolute -top-2 -right-5 text-[#F59E0B]"
            >
              <path
                d="M5 10L8 3"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M11 14L20 7"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M13 19L23 16"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </svg>

            <span className="text-[38px] leading-none font-extrabold italic text-[#F59E0B] pr-1">
              Menu
            </span>

            <svg
              width="106"
              height="9"
              viewBox="0 0 136 12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="mt-0.5"
            >
              <path
                d="M4 8.5C40 2.5 96 2.5 132 8"
                stroke="#F59E0B"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </div>

        {/* Centered Tagline Below Title */}
        <div className="mt-1 inline-flex items-center justify-center gap-2.5">
          <span className="h-px w-8 bg-slate-300/90" />
          <p className="text-[11px] italic font-medium text-slate-600 tracking-wide">
            Gizi Sehat, Generasi Kuat
          </p>
          <span className="h-px w-8 bg-slate-300/90" />
        </div>
      </div>

      {/* 3. VERTICAL CENTERED TRAY PHOTO (LANDSCAPE 16:11) + 2-ROW MENU PILLS BELOW */}
      <div className="relative z-20 px-5 flex flex-col items-center">
        {/* Centered Landscape Tray Frame (w-[78%] mx-auto) */}
        <div className="w-[78%] mx-auto rounded-3xl bg-gradient-to-br from-white to-[#FEF3C7]/70 p-1.5 shadow-md border border-amber-200/70">
          <div className="relative w-full aspect-[16/11] rounded-2xl overflow-hidden bg-slate-100">
            <img
              src={data.foodPhotoUrl || '/menu-today.png'}
              alt="Foto Ompreng Menu Makanan"
              style={{
                transform: `scale(${data.foodPhotoZoom || 1}) translate(${data.foodPhotoPosX || 0}%, ${data.foodPhotoPosY || 0}%)`,
                transformOrigin: 'center center',
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Menu Condiments Stacked in Centered Rows Directly Below Photo */}
        <div
          className={`flex flex-wrap justify-center max-w-[92%] mx-auto ${
            denseItems ? 'gap-1 mt-1.5' : 'gap-1.5 mt-2'
          }`}
        >
          {(visibleItems.length > 0 ? visibleItems : ['Menu Harian SPPG']).map(
            (item, idx) => (
              <div
                key={`${idx}-${item}`}
                className={`bg-white rounded-full shadow-sm border border-slate-100 inline-flex items-center gap-1.5 ${
                  denseItems ? 'px-2.5 py-0.5' : 'px-3 py-1'
                }`}
              >
                <span
                  className={`bg-[#FEF3C7] text-[#B45309] rounded-full flex items-center justify-center shrink-0 ${
                    denseItems ? 'w-4 h-4' : 'w-5 h-5'
                  }`}
                >
                  <MenuCategoryLineIcon index={idx} />
                </span>
                <span
                  className={`font-bold text-slate-800 whitespace-nowrap leading-none ${
                    denseItems ? 'text-[10px]' : 'text-[11px]'
                  }`}
                >
                  {item}
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* 4. SIDE-BY-SIDE NUTRITION CARDS */}
      <div className="relative z-20 px-5">
        <div className="grid grid-cols-2 gap-3.5">
          <NutritionCard
            title="Porsi Kecil"
            variant="kecil"
            values={data.porsiKecil}
          />
          <NutritionCard
            title="Porsi Besar"
            variant="besar"
            values={data.porsiBesar}
          />
        </div>
      </div>

      {/* 5. CENTERED BOTTOM SOCIAL MEDIA BAR */}
      <footer className="relative z-20 px-14 pb-2.5 pt-0.5 flex items-center justify-center flex-nowrap gap-x-3.5 min-h-[28px] overflow-hidden">
        {activeSocials.length > 0 ? (
          activeSocials.map((soc) => (
            <div
              key={soc.key}
              className="inline-flex items-center gap-1.5 min-w-0"
            >
              <span className="w-5 h-5 rounded-full bg-[#16213E] text-white flex items-center justify-center shrink-0 shadow-xs">
                {soc.icon}
              </span>
              <span className="text-[10.5px] font-bold text-[#111827] tracking-tight truncate">
                {soc.handle}
              </span>
            </div>
          ))
        ) : (
          <span className="text-[9.5px] font-bold tracking-wider uppercase text-slate-500">
            {LOCKED_INSTITUTION_LINE1} • {LOCKED_INSTITUTION_LINE2}
          </span>
        )}
      </footer>
    </div>
  )
}
