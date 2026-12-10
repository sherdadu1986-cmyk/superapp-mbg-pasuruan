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
  watermarkOpacity: number // 0.05 - 0.15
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

function GeometricSubtleOrnaments() {
  return (
    <>
      {/* Subtle Top-Right Geometric Accent */}
      <svg
        width="160"
        height="160"
        viewBox="0 0 160 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute top-0 right-0 pointer-events-none select-none z-0"
      >
        <circle cx="160" cy="0" r="130" fill="#FDE68A" fillOpacity="0.22" />
        <circle
          cx="160"
          cy="0"
          r="98"
          stroke="#D97706"
          strokeOpacity="0.16"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        <circle
          cx="160"
          cy="0"
          r="66"
          stroke="#0F172A"
          strokeOpacity="0.08"
          strokeWidth="1"
        />
      </svg>

      {/* Subtle Bottom-Left Geometric Accent */}
      <svg
        width="140"
        height="140"
        viewBox="0 0 140 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="absolute bottom-10 left-0 pointer-events-none select-none z-0"
      >
        <circle cx="0" cy="140" r="110" fill="#FDE68A" fillOpacity="0.18" />
        <circle
          cx="0"
          cy="140"
          r="78"
          stroke="#0F172A"
          strokeOpacity="0.07"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
      </svg>
    </>
  )
}

function InstagramIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-amber-300 shrink-0"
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
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="text-amber-300 shrink-0"
      aria-hidden="true"
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" />
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="text-amber-300 shrink-0"
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

function YouTubeIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="text-amber-300 shrink-0"
      aria-hidden="true"
    >
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#0F172A" />
    </svg>
  )
}

function NutritionCard({
  subtitle,
  values,
}: {
  subtitle: string
  values: GiziValues
}) {
  const rows = [
    { label: 'Energi', val: values.energi || '-', unit: 'kkal' },
    { label: 'Protein', val: values.protein || '-', unit: 'gram' },
    { label: 'Lemak', val: values.lemak || '-', unit: 'gram' },
    { label: 'Karbohidrat', val: values.karbohidrat || '-', unit: 'gram' },
  ]

  return (
    <div className="rounded-2xl overflow-hidden shadow-sm border border-amber-300 bg-[#FDE68A]/90">
      <div className="bg-[#0F172A] text-white py-2 px-3 text-center">
        <span className="text-[11.5px] font-extrabold tracking-[0.1em] uppercase">
          Nilai Gizi
        </span>
      </div>
      <div className="px-3.5 py-2.5">
        <div className="text-center text-[12px] font-extrabold text-[#0F172A] uppercase tracking-wider pb-1.5 mb-1 border-b border-amber-500/40">
          {subtitle}
        </div>
        <div className="divide-y divide-amber-400/40">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between py-1 text-[11px] leading-tight"
            >
              <span className="font-semibold text-slate-800">{row.label}</span>
              <span className="font-extrabold text-[#0F172A] text-right tabular-nums">
                {row.val} {row.unit}
              </span>
            </div>
          ))}
        </div>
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
  const compactItems = itemCount >= 7
  const slightlyCompact = itemCount === 6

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
        fontFamily: 'var(--font-montserrat), var(--font-inter), sans-serif',
      }}
      className="relative overflow-hidden bg-[#FFFDF7] text-[#0F172A] flex flex-col justify-between select-none shrink-0"
    >
      {/* Clean Institutional Warm Cream Backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, #FFFFFF 0%, #FFFDF7 48%, #FEF9EB 100%)',
        }}
      />

      {/* Optional Kitchen Watermark Background (8–12% opacity) */}
      {data.watermarkUrl ? (
        <img
          src={data.watermarkUrl}
          alt="Watermark Dapur"
          style={{
            opacity: Math.min(0.18, Math.max(0.05, data.watermarkOpacity)),
          }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      ) : null}

      {/* Subtle Corner Geometric Accents */}
      <GeometricSubtleOrnaments />

      {/* 1. LOCKED INSTITUTIONAL HEADER + ROUNDED DATE BADGE */}
      <header className="relative z-20 px-5 pt-4 flex items-center justify-between gap-3">
        {/* Left: BGN Logo + 2-Line Locked Institution Text */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 rounded-full bg-white shadow-sm ring-2 ring-[#0F172A]/12 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={data.logoUrl || '/logo-bgn.png'}
              alt="Logo Badan Gizi Nasional"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[9px] font-bold tracking-[0.22em] uppercase text-[#B45309] leading-none">
              {LOCKED_INSTITUTION_LINE1}
            </p>
            <p className="text-[12.5px] font-black uppercase tracking-[0.02em] text-[#0F172A] leading-tight mt-1">
              {LOCKED_INSTITUTION_LINE2}
            </p>
          </div>
        </div>

        {/* Right: Modern Rounded Date Badge Card */}
        <div className="bg-[#0F172A] text-white border-l-4 border-amber-400 rounded-xl px-3.5 py-2 shadow-md shrink-0 min-w-[116px]">
          <div className="text-[16px] font-extrabold leading-none tracking-tight text-white">
            {hari}
          </div>
          <div className="text-[10.5px] font-semibold tracking-wide text-amber-300 mt-1 leading-none">
            {tanggal}
          </div>
        </div>
      </header>

      {/* 2. CENTERED MODERN TITLE */}
      <div className="relative z-20 px-5 pt-2 text-center flex flex-col items-center">
        <div
          style={{
            fontFamily: 'var(--font-great-vibes), Georgia, cursive',
          }}
          className="text-[48px] leading-[0.85] text-[#0F172A] font-normal"
        >
          Today&apos;s
        </div>
        <div className="-mt-1 text-[34px] leading-[0.95] font-black uppercase tracking-[0.16em] text-[#D97706]">
          MENU
        </div>
        <p className="text-[9px] font-bold tracking-[0.26em] uppercase text-slate-500 mt-1.5">
          PROGRAM MAKAN BERGIZI GRATIS
        </p>
      </div>

      {/* 3. HERO AREA: 2 BALANCED COLUMNS (55% Landscape Food Frame | 45% Numbered Menu Pills) */}
      <div className="relative z-20 px-5 my-auto py-1 grid grid-cols-[55fr_45fr] gap-3.5 items-center">
        {/* Left Column (55%): 4:3 Landscape Food Frame */}
        <div className="bg-[#FDE08D] p-2.5 rounded-3xl shadow-lg border border-amber-300/70">
          <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-amber-50">
            <img
              src={data.foodPhotoUrl || '/menu-today.png'}
              alt="Foto Menu Makanan"
              style={{
                transform: `scale(${data.foodPhotoZoom || 1}) translate(${data.foodPhotoPosX || 0}%, ${data.foodPhotoPosY || 0}%)`,
                transformOrigin: 'center center',
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Right Column (45%): Modern Numbered Menu Capsules */}
        <div
          className={`flex flex-col justify-center ${
            compactItems ? 'gap-1.5' : slightlyCompact ? 'gap-2' : 'gap-2.5'
          }`}
        >
          {(visibleItems.length > 0 ? visibleItems : ['Menu Harian SPPG']).map(
            (item, idx) => (
              <div
                key={`${idx}-${item}`}
                className={`bg-[#FEF3C7] border border-amber-300/80 rounded-2xl shadow-sm flex items-center gap-2.5 ${
                  compactItems
                    ? 'px-2.5 py-1.5'
                    : slightlyCompact
                      ? 'px-3 py-2'
                      : 'px-3.5 py-2.5'
                }`}
              >
                <span
                  className={`rounded-full bg-[#0F172A] text-white font-extrabold flex items-center justify-center shrink-0 ${
                    compactItems
                      ? 'w-4 h-4 text-[9px]'
                      : 'w-5 h-5 text-[10px]'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`font-bold text-[#0F172A] text-left leading-tight line-clamp-2 ${
                    compactItems
                      ? 'text-[10.5px]'
                      : slightlyCompact
                        ? 'text-[11.5px]'
                        : 'text-[12px]'
                  }`}
                >
                  {item}
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* 4. NUTRITION CARDS SIDE-BY-SIDE */}
      <div className="relative z-20 px-5 pb-3">
        <div className="grid grid-cols-2 gap-4">
          <NutritionCard subtitle="Porsi Kecil" values={data.porsiKecil} />
          <NutritionCard subtitle="Porsi Besar" values={data.porsiBesar} />
        </div>
      </div>

      {/* 5. OFFICIAL SOCIAL MEDIA FOOTER BAR */}
      <footer
        className={`relative z-20 bg-[#0F172A] text-white px-6 py-3 flex items-center border-t-2 border-amber-400/80 ${
          activeSocials.length === 1
            ? 'justify-center'
            : activeSocials.length === 2
              ? 'justify-around'
              : 'justify-between'
        }`}
      >
        {activeSocials.length > 0 ? (
          activeSocials.map((soc) => (
            <div
              key={soc.key}
              className="flex items-center gap-1.5 min-w-0"
            >
              {soc.icon}
              <span className="text-[10.5px] font-semibold tracking-wide text-slate-100 truncate">
                {soc.handle}
              </span>
            </div>
          ))
        ) : (
          <div className="w-full text-center text-[10px] font-semibold tracking-[0.2em] uppercase text-amber-300">
            {LOCKED_INSTITUTION_LINE1} • {LOCKED_INSTITUTION_LINE2}
          </div>
        )}
      </footer>
    </div>
  )
}
