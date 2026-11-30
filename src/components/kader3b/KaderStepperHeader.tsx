'use client'

import React from 'react'
import {
  ShieldCheck,
  MapPin,
  Lock,
  HeartPulse,
  Baby,
  Smile,
  CheckCircle2,
  Sparkles,
  Save,
  Layers
} from 'lucide-react'
import {
  type KaderSubKategoriKey,
  type KaderTabKey,
  OFFICIAL_POSYANDU_OPTIONS
} from '@/lib/kader3b'

export const SUB_KATEGORI_CARDS: Array<{
  key: KaderSubKategoriKey
  title: string
  description: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  accentRing: string
  accentBg: string
  iconBg: string
  iconColor: string
}> = [
  {
    key: 'POS - Ibu Hamil',
    title: 'Ibu Hamil',
    description: 'Ibu hamil & tanggal HPHT (maks. 11 bln)',
    icon: HeartPulse,
    accentRing: 'border-rose-600 ring-rose-600/15',
    accentBg: 'bg-rose-50/80',
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-700'
  },
  {
    key: 'POS - Ibu Menyusui',
    title: 'Ibu Menyusui',
    description: 'Ibu menyusui & NIK/TTL anak (6–24 bln)',
    icon: Baby,
    accentRing: 'border-amber-600 ring-amber-600/15',
    accentBg: 'bg-amber-50/80',
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700'
  },
  {
    key: 'POS - Balita',
    title: 'Balita',
    description: 'Anak usia 6–59 bulan & data NIK ibu',
    icon: Smile,
    accentRing: 'border-blue-600 ring-blue-600/15',
    accentBg: 'bg-blue-50/80',
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-700'
  }
]

export interface SubKategoriStatsMap {
  [key: string]: { total: number; valid: number; invalid: number }
}

interface KaderStepperHeaderProps {
  selectedPosyandu: string
  onChangePosyandu: (name: string) => void
  activeTab: KaderTabKey
  onSelectTab: (tab: KaderTabKey) => void
  isAdminUnlocked: boolean
  onLockAdmin: () => void
  lastSavedText: string
  subKategoriCounts: SubKategoriStatsMap
  all3BStats: { total: number; valid: number; invalid: number }
}

function KaderStepperHeader({
  selectedPosyandu,
  onChangePosyandu,
  activeTab,
  onSelectTab,
  isAdminUnlocked,
  onLockAdmin,
  lastSavedText,
  subKategoriCounts,
  all3BStats
}: KaderStepperHeaderProps) {
  const isAllSelected = activeTab === 'ALL_3B'

  return (
    <>
      {/* TOP HEADER CARD */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
              <ShieldCheck size={13} className="text-amber-700 shrink-0" />
              <span>Pra-Verifikasi Mandiri Kader Posyandu</span>
            </div>
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              Portal Kader 3B — Cek NIK &amp; Tanggal Lahir
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-3xl">
              Data tersimpan otomatis sebagai draft di HP/perangkat ini. Pastikan seluruh kartu/baris berstatus{' '}
              <strong className="text-emerald-700">Valid</strong> lalu unduh Excel Siap Master.
            </p>
          </div>

          <div className="shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-600">
              <Save size={14} className="text-emerald-600 shrink-0" />
              <span>{lastSavedText || 'Draft otomatis aktif'}</span>
            </span>
          </div>
        </div>
      </section>

      {/* STEP 1 & STEP 2: PILIH POSYANDU + 4 SUB-KATEGORI CARDS */}
      <section className="w-full max-w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 md:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
          <div className="md:col-span-7 min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-2">
            <label className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                1
              </span>
              <span>Pilih Posyandu</span>
            </label>

            <div className="relative">
              <MapPin
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-700 pointer-events-none"
              />
              <select
                value={selectedPosyandu}
                onChange={(e) => onChangePosyandu(e.target.value)}
                className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 cursor-pointer"
              >
                {OFFICIAL_POSYANDU_OPTIONS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-5 min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <Sparkles size={14} className="text-indigo-700 shrink-0" />
                <span>Jenis Data Sasaran</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                <Lock size={10} />
                <span>TERKUNCI</span>
              </span>
            </div>

            <div className="h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">Data 3B</span>
              <span className="text-[11px] font-medium text-slate-500">
                Bumil · Busui · Balita
              </span>
            </div>
          </div>
        </div>

        {/* Step 2: Pilih Sub-Kategori Sasaran (4 Kartu: 3 Subkategori + 1 Kartu 3B Semua Admin) */}
        <div className="space-y-2.5">
          <span className="text-xs font-bold text-slate-900 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-700 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">
              2
            </span>
            <span>Pilih Sub-Kategori Sasaran</span>
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SUB_KATEGORI_CARDS.map((card) => {
              const IconComp = card.icon
              const selected = activeTab === card.key
              const stats = subKategoriCounts[card.key] || { total: 0, valid: 0, invalid: 0 }
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => onSelectTab(card.key)}
                  className={`w-full text-left rounded-2xl border p-4 transition-all active:scale-[0.99] cursor-pointer flex items-start gap-3 ${
                    selected
                      ? `${card.accentBg} ${card.accentRing} ring-2 shadow-xs`
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg} ${card.iconColor}`}
                  >
                    <IconComp size={22} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {card.title}
                      </h3>
                      {selected && (
                        <CheckCircle2 size={17} className="text-emerald-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">
                      {card.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10.5px] font-bold text-slate-700">
                        {stats.total} Data
                      </span>
                      {stats.valid > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                          {stats.valid} Valid
                        </span>
                      )}
                      {stats.invalid > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10.5px] font-bold">
                          {stats.invalid} Cek
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              )
            })}

            {/* Card 4: 3B Semua (Khusus Admin, Proteksi PIN 1922) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectTab('ALL_3B')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectTab('ALL_3B')
                }
              }}
              className={`relative w-full text-left rounded-2xl border p-4 transition-all active:scale-[0.99] cursor-pointer flex items-start gap-3 ${
                isAllSelected
                  ? 'bg-slate-900/5 border-slate-900 ring-2 ring-slate-900/15 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  isAdminUnlocked
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-900 text-white'
                }`}
              >
                {isAdminUnlocked ? <Layers size={22} /> : <Lock size={20} />}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-1.5">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                    3B Semua
                  </h3>

                  {isAdminUnlocked ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onLockAdmin()
                      }}
                      title="Kunci kembali Mode Admin"
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-800 text-[10px] font-bold transition cursor-pointer"
                    >
                      <Lock size={10} />
                      <span>Kunci Mode Admin</span>
                    </button>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">
                      <Lock size={10} />
                      <span>PIN</span>
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] text-slate-600 mt-0.5 leading-snug">
                  {isAdminUnlocked
                    ? 'Mode Admin Terbuka · Gabungan 3B'
                    : 'Khusus Admin • Butuh PIN'}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10.5px] font-bold">
                    {all3BStats.total} Total
                  </span>
                  {all3BStats.valid > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                      {all3BStats.valid} Valid
                    </span>
                  )}
                  {all3BStats.invalid > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10.5px] font-bold">
                      {all3BStats.invalid} Cek
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

export default React.memo(KaderStepperHeader)
