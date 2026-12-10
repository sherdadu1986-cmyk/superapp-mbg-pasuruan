'use client'

import React from 'react'

export interface GiziValues {
  energi: string
  protein: string
  lemak: string
  karbohidrat: string
}

export interface PamfletMenuData {
  sppgTitle: string
  logoUrl: string
  tanggal: string // YYYY-MM-DD
  foodPhotoUrl: string
  foodPhotoZoom: number
  foodPhotoPosX: number
  foodPhotoPosY: number
  watermarkUrl: string
  watermarkOpacity: number // 0 - 0.25
  menuItems: string[]
  porsiKecil: GiziValues
  porsiBesar: GiziValues
}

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
    return { hari: 'Rabu', tanggal: '01 Okt 2025' }
  }
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  if (Number.isNaN(dt.getTime())) {
    return { hari: 'Rabu', tanggal: '01 Okt 2025' }
  }
  const hari = HARI_INDONESIA[dt.getDay()] || 'Hari'
  const bulan = BULAN_PENDEK_INDONESIA[m - 1] || 'Jan'
  const dd = String(d).padStart(2, '0')
  return {
    hari,
    tanggal: `${dd} ${bulan} ${y}`,
  }
}

function BatikCornerOrnament() {
  return (
    <svg
      width="132"
      height="132"
      viewBox="0 0 132 132"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none select-none"
    >
      {/* Subtle quarter circular motif */}
      <circle cx="132" cy="0" r="118" fill="#1E293B" fillOpacity="0.06" />
      <circle cx="132" cy="0" r="96" stroke="#1E293B" strokeOpacity="0.16" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="132" cy="0" r="76" fill="#1E293B" fillOpacity="0.92" />
      <circle cx="132" cy="0" r="64" stroke="#FDE08D" strokeWidth="1.5" strokeOpacity="0.7" />

      {/* Kawung-inspired Indonesian batik petals */}
      <g fill="#FDE08D" fillOpacity="0.9">
        <ellipse cx="98" cy="14" rx="9" ry="4.5" transform="rotate(-18 98 14)" />
        <ellipse cx="108" cy="34" rx="9" ry="4.5" transform="rotate(-48 108 34)" />
        <ellipse cx="122" cy="48" rx="9" ry="4.5" transform="rotate(-76 122 48)" />
      </g>
      <g stroke="#FAF6EE" strokeOpacity="0.35" strokeWidth="1.2">
        <path d="M72 0 C74 28, 102 58, 132 60" />
        <path d="M88 0 C90 22, 110 42, 132 44" />
      </g>
      {/* Decorative dots */}
      <circle cx="80" cy="22" r="2.2" fill="#D99B26" />
      <circle cx="91" cy="42" r="2.2" fill="#D99B26" />
      <circle cx="110" cy="54" r="2.2" fill="#D99B26" />
      <circle cx="62" cy="12" r="2" fill="#1E293B" fillOpacity="0.35" />
      <circle cx="70" cy="35" r="2" fill="#1E293B" fillOpacity="0.35" />
      <circle cx="84" cy="56" r="2" fill="#1E293B" fillOpacity="0.35" />
      <circle cx="105" cy="70" r="2" fill="#1E293B" fillOpacity="0.35" />
    </svg>
  )
}

function NutritionCard({
  title,
  values,
}: {
  title: string
  values: GiziValues
}) {
  const rows = [
    { label: 'Energi', val: values.energi || '-', unit: 'kkal' },
    { label: 'Protein', val: values.protein || '-', unit: 'gram' },
    { label: 'Lemak', val: values.lemak || '-', unit: 'gram' },
    { label: 'Karbohidrat', val: values.karbohidrat || '-', unit: 'gram' },
  ]

  return (
    <div className="rounded-xl overflow-hidden shadow-sm border border-[#D9A441]/40 bg-[#FDE69A]">
      <div className="bg-[#1E293B] text-white text-center py-1.5 px-3">
        <span className="text-[12px] font-extrabold tracking-[0.08em] uppercase">
          {title}
        </span>
      </div>
      <div className="px-3.5 py-2.5 space-y-1 text-[11.5px] leading-snug text-slate-900">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[78px_10px_1fr] items-baseline"
          >
            <span className="font-semibold text-slate-800">{row.label}</span>
            <span className="font-bold text-slate-700 text-center">:</span>
            <span className="font-extrabold text-slate-900 text-right tabular-nums">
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
  const compactItems = itemCount >= 7
  const slightlyCompact = itemCount === 6

  return (
    <div
      ref={posterRef}
      style={{
        width: '540px',
        height: '675px',
        fontFamily: 'var(--font-montserrat), var(--font-inter), sans-serif',
      }}
      className="relative overflow-hidden bg-[#FAF6EE] text-slate-900 flex flex-col justify-between select-none shrink-0"
    >
      {/* Warm gradient ambient backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 18% 20%, rgba(253, 224, 141, 0.25) 0%, transparent 48%), radial-gradient(circle at 86% 85%, rgba(253, 230, 154, 0.30) 0%, transparent 52%), linear-gradient(180deg, #FFFDF9 0%, #FAF4E6 100%)',
        }}
      />

      {/* Optional Background Watermark */}
      {data.watermarkUrl ? (
        <img
          src={data.watermarkUrl}
          alt="Watermark Background"
          style={{ opacity: Math.min(0.25, Math.max(0.05, data.watermarkOpacity)) }}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      ) : null}

      {/* Top-right Navy Batik Ornament */}
      <div className="absolute top-0 right-0 z-10 pointer-events-none">
        <BatikCornerOrnament />
      </div>

      {/* Bottom-left subtle accent corner */}
      <div
        className="absolute -bottom-10 -left-10 w-36 h-36 rounded-full pointer-events-none"
        style={{ backgroundColor: 'rgba(30, 41, 59, 0.05)' }}
      />

      {/* TOP SECTION: Header + Title & Date Badge */}
      <div className="relative z-20 pt-4">
        {/* Header Row: BGN Logo + SPPG Name */}
        <div className="px-5 pr-24 flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white shadow-sm ring-2 ring-[#1E293B]/15 p-1 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={data.logoUrl || '/logo-bgn.png'}
              alt="Logo BGN"
              className="w-full h-full object-contain rounded-full"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-[#1E293B] leading-tight break-words">
              {data.sppgTitle || 'SATUAN PELAYANAN PEMENUHAN GIZI KIDULDALEM'}
            </p>
            <div className="mt-1 h-[2.5px] w-16 rounded-full bg-[#E5A93B]" />
          </div>
        </div>

        {/* Date Badge (flush left) + Today's Menu Typography */}
        <div className="mt-4 relative flex items-center min-h-[94px]">
          {/* Flush-left Navy Date Badge */}
          <div className="bg-[#1E293B] text-white rounded-r-xl pl-5 pr-5 py-2.5 shadow-md z-20 min-w-[126px]">
            <div className="text-[20px] font-extrabold leading-tight tracking-tight text-white">
              {hari}
            </div>
            <div className="text-[11px] font-semibold tracking-wide text-[#FDE08D] mt-0.5">
              {tanggal}
            </div>
          </div>

          {/* Center-right "Today's Menu" Heading */}
          <div className="flex-1 flex flex-col items-center justify-center pr-8 -ml-2">
            <div
              style={{
                fontFamily: 'var(--font-dancing-script), Georgia, serif',
              }}
              className="text-[48px] leading-[0.88] font-bold text-[#1E293B] -rotate-2"
            >
              Today&apos;s
            </div>
            <div
              className="text-[40px] leading-[0.95] font-black uppercase tracking-[0.04em] text-[#D99B26] mt-0.5"
              style={{
                textShadow: '0 2px 0 rgba(30, 41, 59, 0.14)',
              }}
            >
              Menu
            </div>
          </div>
        </div>
      </div>

      {/* MIDDLE SECTION: 2 Columns (Left Food Ompreng Frame + Right Menu Pills) */}
      <div className="relative z-20 px-5 my-auto py-2 grid grid-cols-[1.08fr_0.92fr] gap-4 items-center">
        {/* Left: Yellow Rounded Frame wrapping Food Photo */}
        <div className="rounded-2xl bg-[#FDE08D] p-2.5 shadow-md border border-[#E5A93B]/35">
          <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-amber-50">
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

        {/* Right: Stack of Yellow Menu Pills */}
        <div
          className={`flex flex-col justify-center ${
            compactItems ? 'gap-1.5' : slightlyCompact ? 'gap-2' : 'gap-2.5'
          }`}
        >
          {(visibleItems.length > 0 ? visibleItems : ['Menu Harian SPPG']).map(
            (item, idx) => (
              <div
                key={`${idx}-${item}`}
                className={`w-full rounded-full bg-[#FDE08D] text-slate-900 font-bold text-center shadow-sm border border-[#E5A93B]/35 flex items-center justify-center leading-tight ${
                  compactItems
                    ? 'px-3 py-1.5 text-[11.5px]'
                    : slightlyCompact
                      ? 'px-3.5 py-2 text-[12.5px]'
                      : 'px-4 py-2.5 text-[13.5px]'
                }`}
              >
                <span className="line-clamp-2">{item}</span>
              </div>
            )
          )}
        </div>
      </div>

      {/* BOTTOM SECTION: 2 Nutrition Cards Side-by-Side + Subtle Institutional Footer */}
      <div className="relative z-20 px-5 pb-3.5">
        <div className="grid grid-cols-2 gap-3.5">
          <NutritionCard title="Porsi Kecil" values={data.porsiKecil} />
          <NutritionCard title="Porsi Besar" values={data.porsiBesar} />
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[9.5px] font-semibold text-slate-500 tracking-wide">
          <span>PROGRAM MAKAN BERGIZI GRATIS (MBG)</span>
          <span>BADAN GIZI NASIONAL</span>
        </div>
      </div>
    </div>
  )
}
