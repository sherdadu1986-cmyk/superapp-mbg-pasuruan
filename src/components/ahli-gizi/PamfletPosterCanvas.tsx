'use client'

import React from 'react'

export interface GiziValues {
  energi: string
  protein: string
  lemak: string
  karbohidrat: string
  serat: string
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
}

export const LOCKED_INSTITUTION_LINE1 = 'BADAN GIZI NASIONAL'
export const LOCKED_INSTITUTION_LINE2 = 'SPPG PASURUAN WONOREJO WONOREJO'
export const LOCKED_SOCIAL_HANDLE = '@sppg_kiduldalem wonorejo'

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

/* Line-art Mangkuk Nasi / Sup Hangat dengan uap tipis + bintang kecil (kiri atas / samping judul) */
function SoupBowlLineArtSvg() {
  return (
    <svg
      width="92"
      height="92"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="absolute top-[56px] left-2 opacity-[0.10] pointer-events-none select-none z-0 text-[#D97706]"
    >
      <g
        transform="rotate(-10 50 55)"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Bowl */}
        <path d="M20 52 H80 C80 71 67 82 50 82 C33 82 20 71 20 52 Z" />
        <path d="M36 82 L39 88 H61 L64 82" />
        <path d="M27 52 C32 41 68 41 73 52" />
        {/* Rising steam */}
        <path d="M38 35 C35 28 42 25 39 18" />
        <path d="M50 32 C47 24 54 21 51 14" />
        <path d="M62 35 C59 28 66 25 63 18" />
        {/* Sparkle star accents */}
        <path d="M18 30 L20 25 L22 30 L27 32 L22 34 L20 39 L18 34 L13 32 Z" />
        <circle cx="80" cy="28" r="2.2" fill="currentColor" />
      </g>
    </svg>
  )
}

/* Line-art Apel / Jeruk & Daun Segar (samping kiri foto ompreng) */
function FruitLeafLineArtSvg() {
  return (
    <svg
      width="86"
      height="86"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="absolute top-[205px] left-2 opacity-[0.10] pointer-events-none select-none z-0 text-[#16213E]"
    >
      <g
        transform="rotate(-14 50 50)"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Apple / Citrus Silhouette */}
        <path d="M50 34 C41 28 24 33 24 52 C24 72 37 82 47 80 C49 79.5 51 79.5 53 80 C63 82 76 72 76 52 C76 33 59 28 50 34 Z" />
        {/* Stem */}
        <path d="M50 34 C50 24 54 18 60 15" />
        {/* Fresh Leaf */}
        <path d="M51 26 C44 14 29 14 25 22 C33 28 43 29 51 26 Z" />
        <path d="M31 22 C37 22 44 24 49 26" />
        {/* Subtle highlight arc */}
        <path d="M33 46 C31 53 33 61 37 66" />
      </g>
    </svg>
  )
}

/* Line-art Gelas Susu & Wortel Segar (samping kanan foto ompreng / kondimen) */
function CarrotMilkLineArtSvg() {
  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="absolute top-[200px] right-2 opacity-[0.11] pointer-events-none select-none z-0 text-[#D97706]"
    >
      <g
        transform="rotate(12 50 50)"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Milk Glass + Straw */}
        <path d="M26 36 H54 L50 82 H30 L26 36 Z" />
        <path d="M27.5 48 C34 45 45 51 52.5 48" />
        <path d="M44 36 L52 17 L61 14" />
        {/* Carrot beside Milk Glass */}
        <path d="M68 42 C76 42 82 48 80 56 L68 83 C66 86 63 85 63 82 L61 52 C60.5 46 63 42 68 42 Z" />
        <path d="M70 42 C68 34 63 31 60 32" />
        <path d="M71 42 C72 33 77 30 81 31" />
        <path d="M65 56 H72" />
        <path d="M65 66 H70" />
      </g>
    </svg>
  )
}

/* Bottom-left & bottom-right navy + gold corner wave ornaments */
function CornerWavesSvg() {
  return (
    <>
      <svg
        width="76"
        height="56"
        viewBox="0 0 148 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute bottom-[-4px] left-[-2px] pointer-events-none select-none z-10"
      >
        <path
          d="M0 24 C36 22, 68 58, 128 92 L0 92 Z"
          fill="#F59E0B"
          fillOpacity="0.92"
        />
        <path d="M0 44 C34 42, 62 70, 102 92 L0 92 Z" fill="#16213E" />
      </svg>

      <svg
        width="76"
        height="56"
        viewBox="0 0 148 92"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute bottom-[-4px] right-[-2px] pointer-events-none select-none z-10"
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
        width="15"
        height="15"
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
        width="15"
        height="15"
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
        width="15"
        height="15"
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
        width="15"
        height="15"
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
      width="15"
      height="15"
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
  type: 'energi' | 'protein' | 'lemak' | 'karbo' | 'serat'
}) {
  if (type === 'energi') {
    return (
      <svg
        width="12"
        height="12"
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
        width="12"
        height="12"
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
  if (type === 'serat') {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    )
  }
  return (
    <svg
      width="12"
      height="12"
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
      width="13"
      height="13"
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
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" />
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
    key: 'energi' | 'protein' | 'lemak' | 'karbo' | 'serat'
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
    { key: 'serat', label: 'Serat', val: values.serat || '-', unit: 'gram' },
  ]

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200/90 bg-white">
      <div className="bg-[#16213E] text-white px-3 py-1.5 flex items-center gap-2 font-extrabold text-[13px]">
        {variant === 'kecil' ? (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="#FBBF24"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
        ) : (
          <svg
            width="14"
            height="14"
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

      <div className="p-2.5 space-y-1">
        {rows.map((row) => (
          <div
            key={row.key}
            className="grid grid-cols-[18px_72px_8px_1fr] items-center gap-1 text-[11.5px] leading-tight"
          >
            <span
              className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                row.key === 'serat'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-[#FEF3C7] text-[#D97706]'
              }`}
            >
              <NutritionIcon type={row.key} />
            </span>
            <span className="font-semibold text-slate-700">{row.label}</span>
            <span className="font-semibold text-slate-400 text-center">:</span>
            <span className="font-extrabold text-slate-900 text-right tabular-nums whitespace-nowrap">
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

  return (
    <div
      ref={posterRef}
      style={{
        width: '540px',
        height: '675px',
        fontFamily: 'var(--font-plus-jakarta-sans), var(--font-inter), sans-serif',
      }}
      className="w-[540px] h-[675px] rounded-none border-0 relative overflow-hidden bg-[#FBFBF9] text-[#111827] flex flex-col justify-between select-none shrink-0"
    >
      {/* Full-bleed gradient layer extending slightly beyond box to eliminate sub-pixel edge gaps */}
      <div
        aria-hidden="true"
        className="absolute -inset-1 pointer-events-none z-0 bg-gradient-to-b from-white via-[#FBFBF9] to-[#F4F5F7]"
      />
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

      {/* Background Culinary & Nutrition Line-Art Watermark Layer (z-0) */}
      <SpoonForkWatermarkSvg />
      <SoupBowlLineArtSvg />
      <FruitLeafLineArtSvg />
      <CarrotMilkLineArtSvg />

      {/* Bottom-left & Bottom-right Navy + Amber Corner Waves */}
      <CornerWavesSvg />

      {/* 1. TOP HEADER (LOCKED BGN + SPPG SINGLE-LINE | TOP-RIGHT DATE PILL) */}
      <header className="relative z-20 px-4 pt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-full bg-white border border-slate-200/90 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={data.logoUrl || '/logo-bgn.png'}
              alt="Logo Badan Gizi Nasional"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="border-l-2 border-slate-800 pl-2.5 min-w-0">
            <p className="text-[10px] font-bold tracking-wider text-slate-600 uppercase leading-none">
              {LOCKED_INSTITUTION_LINE1}
            </p>
            <p className="text-[11.5px] font-extrabold text-[#111827] leading-tight uppercase mt-0.5 whitespace-nowrap">
              {LOCKED_INSTITUTION_LINE2}
            </p>
          </div>
        </div>

        {/* Top-Right Date Pill */}
        <div className="bg-white border border-slate-200/90 rounded-full px-3 py-1 inline-flex items-center gap-1.5 shrink-0">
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
          <span className="text-[11px] font-bold text-slate-800 whitespace-nowrap">
            {hari}, {tanggal}
          </span>
        </div>
      </header>

      {/* 2. CENTERED SINGLE-LINE "Today's Menu" + TAGLINE BELOW */}
      <div className="relative z-20 px-4 pt-0.5 flex flex-col items-center text-center">
        <div className="inline-flex items-baseline justify-center gap-2">
          <span className="text-[36px] leading-none font-extrabold tracking-tight text-[#111827]">
            Today&apos;s
          </span>

          {/* "Menu" with top-right 3 golden sparks + curved underline directly below */}
          <span className="relative inline-flex flex-col items-center">
            <svg
              width="22"
              height="22"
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

            <span className="text-[36px] leading-none font-extrabold italic text-[#F59E0B] pr-1">
              Menu
            </span>

            <svg
              width="108"
              height="8"
              viewBox="0 0 136 12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="mt-0.5"
            >
              <path
                d="M4 8.5C40 2.5 96 2.5 132 8"
                stroke="#F59E0B"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </span>
        </div>

        {/* Centered Tagline Below Title */}
        <div className="mt-0.5 inline-flex items-center justify-center gap-2.5">
          <span className="h-px w-8 bg-slate-300/90" />
          <p className="text-[11.5px] italic font-semibold text-slate-600 tracking-wide leading-tight">
            Gizi Sehat, Generasi Kuat
          </p>
          <span className="h-px w-8 bg-slate-300/90" />
        </div>
      </div>

      {/* 3. VERTICAL CENTERED TRAY PHOTO (330x235 FIXED) + LOCKED 2-ROW MENU PILLS BELOW */}
      <div className="relative z-20 px-4 flex flex-col items-center">
        {/* Centered Balanced 4:3 Tray Frame (w-[330px] h-[235px]) */}
        <div className="w-[330px] h-[235px] mx-auto rounded-[24px] bg-gradient-to-br from-white to-[#FEF3C7]/70 p-1 border-2 border-[#FDE68A] shrink-0">
          <div className="relative w-full h-full rounded-[19px] overflow-hidden bg-slate-100">
            {data.foodPhotoUrl && data.foodPhotoUrl.trim().length > 0 ? (
              <img
                src={data.foodPhotoUrl}
                alt="Foto Ompreng Menu Makanan"
                style={{
                  transform: `scale(${data.foodPhotoZoom || 1}) translate(${data.foodPhotoPosX || 0}%, ${data.foodPhotoPosY || 0}%)`,
                  transformOrigin: 'center center',
                }}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center px-5 bg-gradient-to-br from-amber-50/80 via-white to-slate-100 border-2 border-dashed border-amber-300/80 rounded-[19px]">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mb-2">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                    <circle cx="12" cy="13" r="3" />
                  </svg>
                </div>
                <p className="text-[12px] font-extrabold text-slate-800">
                  Foto Ompreng Belum Diupload
                </p>
                <p className="text-[10.5px] font-medium text-slate-500 mt-0.5">
                  Mode Draft — Lengkapi foto sebelum diterbitkan
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Menu Condiments Locked 2 Rows Below Photo */}
        {(() => {
          const pills =
            visibleItems.length > 0 ? visibleItems : ['Menu Harian SPPG']
          const renderPill = (item: string, idx: number) => (
            <div
              key={`${idx}-${item}`}
              className={`bg-white rounded-full border border-slate-200/90 inline-flex items-center gap-1.5 ${
                denseItems ? 'px-2.5 py-1' : 'px-3.5 py-1.5'
              }`}
            >
              <span
                className={`bg-[#FEF3C7] text-[#B45309] rounded-full flex items-center justify-center shrink-0 ${
                  denseItems ? 'w-5 h-5' : 'w-6 h-6'
                }`}
              >
                <MenuCategoryLineIcon index={idx} />
              </span>
              <span
                className={`font-bold text-slate-900 whitespace-nowrap leading-none ${
                  denseItems ? 'text-[10.5px]' : 'text-[12px]'
                }`}
              >
                {item}
              </span>
            </div>
          )

          if (pills.length === 5) {
            return (
              <div className="max-w-[470px] mx-auto mt-2 flex flex-col items-center gap-1.5">
                <div className="flex flex-wrap justify-center gap-1.5">
                  {pills.slice(0, 3).map((item, idx) => renderPill(item, idx))}
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {pills
                    .slice(3, 5)
                    .map((item, idx) => renderPill(item, idx + 3))}
                </div>
              </div>
            )
          }

          return (
            <div
              className={`max-w-[470px] mx-auto flex flex-wrap justify-center ${
                denseItems ? 'gap-1 mt-1.5' : 'gap-1.5 mt-2'
              }`}
            >
              {pills.map((item, idx) => renderPill(item, idx))}
            </div>
          )
        })()}
      </div>

      {/* 4. SIDE-BY-SIDE NUTRITION CARDS (SAFE BOTTOM MARGIN mb-4 BEFORE SOCIAL FOOTER) */}
      <div className="relative z-20 px-6 mb-4">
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

      {/* 5. LOCKED SOCIAL MEDIA BAR (CENTERED WHITE AREA ABOVE CORNERS) */}
      <footer className="relative z-20 px-14 pb-3 flex items-center justify-center gap-5 min-h-[28px]">
        <div className="inline-flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-[#16213E] text-white flex items-center justify-center shrink-0">
            <InstagramIcon />
          </span>
          <span className="text-[11.5px] font-bold text-[#111827] tracking-tight whitespace-nowrap">
            {LOCKED_SOCIAL_HANDLE}
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full bg-[#16213E] text-white flex items-center justify-center shrink-0">
            <TikTokIcon />
          </span>
          <span className="text-[11.5px] font-bold text-[#111827] tracking-tight whitespace-nowrap">
            {LOCKED_SOCIAL_HANDLE}
          </span>
        </div>
      </footer>
    </div>
  )
}
