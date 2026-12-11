"use client"

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Radio,
  RefreshCw,
  ShieldAlert,
  Truck,
  Users,
  Utensils,
  X,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type {
  KelompokPenerimaManfaat,
  MenuHarianDB,
  PenerimaManfaatBnba,
} from '@/lib/data-helpers'
import {
  fetchModeTvSnapshot,
  getJakartaTodayIso,
  type ModeTvSnapshot,
} from '@/lib/mode-tv-sync'

export interface KioskModeDisplayProps {
  isOpen: boolean
  onClose: () => void
  initialKpmList?: KelompokPenerimaManfaat[]
  initialBnbaList?: PenerimaManfaatBnba[]
  initialMenuDb?: MenuHarianDB | null
  liburKpmIds?: string[]
  distribusiSettings?: Record<string, { rute: 'Kiri' | 'Kanan'; no_hp_pic: string }>
}

function formatDateFullIndonesia(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function formatTimeWibHHMMSS(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

function getKondisiBadgeClass(kondisi: string): string {
  const lower = (kondisi || '').toLowerCase()
  if (lower.includes('tolak') || lower.includes('retur')) {
    return 'bg-rose-50 text-rose-700 border-rose-200'
  }
  if (lower.includes('kurang') || lower.includes('sortir')) {
    return 'bg-amber-50 text-amber-800 border-amber-200'
  }
  return 'bg-emerald-50 text-emerald-800 border-emerald-200'
}

function getKondisiShortLabel(kondisi: string): string {
  const lower = (kondisi || '').toLowerCase()
  if (lower.includes('tolak') || lower.includes('retur')) return 'Retur'
  if (lower.includes('kurang') || lower.includes('sortir')) return 'Sortir'
  return 'Layak'
}

export function KioskModeDisplay({
  isOpen,
  onClose,
  liburKpmIds = [],
  distribusiSettings = {},
}: KioskModeDisplayProps) {
  const [snapshot, setSnapshot] = useState<ModeTvSnapshot | null>(null)
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true)
  const [isSyncing, setIsSyncing] = useState<boolean>(false)
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false)
  const [currentTime, setCurrentTime] = useState<Date | null>(null)

  const loadSnapshot = useCallback(
    async (silent = false) => {
      if (silent) {
        setIsSyncing(true)
      }
      try {
        const fresh = await fetchModeTvSnapshot({
          liburKpmIds,
          distribusiSettings,
        })
        setSnapshot(fresh)
      } catch (err) {
        console.error('Mode TV live sync error:', err)
      } finally {
        setIsInitialLoading(false)
        if (silent) {
          setTimeout(() => setIsSyncing(false), 450)
        }
      }
    },
    [liburKpmIds, distribusiSettings]
  )

  // Initial fetch + Supabase Realtime subscription across all operational tables + 15s polling
  useEffect(() => {
    if (!isOpen) return

    loadSnapshot(false)

    const channel = supabase
      .channel('mode-tv-command-center-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'kelompok_penerima_manfaat' },
        () => loadSnapshot(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'penerima_manfaat_bnba' },
        () => loadSnapshot(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'menu_harian' },
        () => loadSnapshot(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'arsip_menu_gizi' },
        () => loadSnapshot(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'laporan_relawan' },
        () => loadSnapshot(true)
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'penerimaan_barang' },
        () => loadSnapshot(true)
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED')
      })

    const pollingInterval = setInterval(() => {
      loadSnapshot(true)
    }, 15000)

    const handleMenuUpdateEvent = () => loadSnapshot(true)
    window.addEventListener('sppg-arsip-menu-updated', handleMenuUpdateEvent)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(pollingInterval)
      window.removeEventListener('sppg-arsip-menu-updated', handleMenuUpdateEvent)
    }
  }, [isOpen, loadSnapshot])

  // Digital WIB Clock (1s tick)
  useEffect(() => {
    if (!isOpen) return
    setCurrentTime(new Date())
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [isOpen])

  // Escape key to exit TV mode
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {})
        }
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const lastSyncLabel = useMemo(() => {
    if (!snapshot?.syncedAtIso) return '--:--:--'
    const d = new Date(snapshot.syncedAtIso)
    return Number.isNaN(d.getTime()) ? '--:--:--' : formatTimeWibHHMMSS(d)
  }, [snapshot?.syncedAtIso])

  if (!isOpen) return null

  const metrics = snapshot?.metrics
  const menuToday = snapshot?.menuToday || null
  const divisionStatuses = snapshot?.divisionStatuses || []
  const reportedDivisionsCount = snapshot?.reportedDivisionsCount || 0
  const latestVolunteerTime = snapshot?.latestVolunteerTime || null
  const penerimaan = snapshot?.penerimaan
  const todayIso = snapshot?.todayIso || getJakartaTodayIso()

  const targetDiff =
    (metrics?.totalBnbaValid || 0) - (metrics?.totalTargetAlokasi || 0)

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen overflow-hidden flex flex-col bg-slate-100 text-slate-900 p-3 xl:p-4 gap-2.5 xl:gap-3 select-none font-sans">
      {/* TOP BAR KOMPAK (h-14) */}
      <header className="h-14 shrink-0 bg-white border border-slate-200/90 shadow-sm rounded-2xl px-3.5 xl:px-5 flex items-center justify-between gap-3">
        {/* Left: BGN Logo + SPPG Title + Live Sync Pill */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 p-1.5 flex items-center justify-center shrink-0">
            <img
              src="/logo-bgn.png"
              alt="Logo BGN"
              className="w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.src = '/icon.png'
              }}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm xl:text-lg font-extrabold tracking-tight text-[#0F294A] truncate uppercase">
                SPPG PASURUAN WONOREJO — KIDUL DALEM
              </h1>
              <button
                type="button"
                onClick={() => loadSnapshot(true)}
                title="Klik untuk sinkronisasi paksa sekarang"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[#059669] text-[11px] font-extrabold tracking-wide cursor-pointer hover:bg-emerald-100 transition-colors shrink-0"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#059669]" />
                </span>
                <span>● LIVE SYNC AKTIF</span>
                <span className="text-slate-400">|</span>
                <span className="font-mono text-[10.5px] text-emerald-800">
                  {realtimeConnected ? 'RT' : '15s'} · {lastSyncLabel}
                </span>
                <RefreshCw
                  size={11}
                  className={isSyncing ? 'animate-spin text-emerald-700' : 'text-emerald-700'}
                />
              </button>
            </div>
            <p className="text-[11px] font-semibold text-slate-500 truncate">
              Executive Command Center • Program Makan Bergizi Gratis (Badan Gizi Nasional)
            </p>
          </div>
        </div>

        {/* Right: Digital Clock WIB + Indonesian Date + Exit Button */}
        <div className="flex items-center gap-2.5 xl:gap-3 shrink-0">
          <div className="bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-1.5 flex items-center gap-2.5">
            <Clock size={18} className="text-[#0F294A] shrink-0" />
            <div className="text-right leading-tight">
              <div className="text-base xl:text-xl font-black font-mono tracking-wider text-[#0F294A]">
                {currentTime ? formatTimeWibHHMMSS(currentTime) : '--:--:--'}{' '}
                <span className="text-[11px] font-extrabold text-[#D97706]">WIB</span>
              </div>
              <div className="text-[10.5px] font-semibold text-slate-600">
                {currentTime ? formatDateFullIndonesia(currentTime) : todayIso}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {})
              }
              onClose()
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-300 hover:border-rose-300 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <X size={15} />
            <span>Keluar Mode TV (ESC)</span>
          </button>
        </div>
      </header>

      {/* BARIS 1 — 4 KARTU KPI UTAMA */}
      <section className="grid grid-cols-4 gap-2.5 xl:gap-3 shrink-0">
        {/* Kartu 1: Total Alokasi Harian */}
        <div className="bg-white border border-slate-200/90 border-l-4 border-l-[#0F294A] shadow-sm rounded-2xl px-4 py-2.5 xl:py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Total Alokasi Harian
            </span>
            <span className="p-1.5 rounded-lg bg-slate-100 text-[#0F294A]">
              <Users size={15} />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="text-2xl xl:text-3xl font-black font-mono tracking-tight text-[#0F294A]">
              {isInitialLoading
                ? '...'
                : (metrics?.totalTargetAlokasi || 0).toLocaleString('id-ID')}
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                targetDiff >= 0
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {targetDiff === 0
                ? '✓ 100% Sesuai BNBA'
                : targetDiff > 0
                  ? `+${targetDiff.toLocaleString('id-ID')} vs Target`
                  : `${targetDiff.toLocaleString('id-ID')} dr Target`}
            </span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500 mt-1 flex items-center justify-between">
            <span>Sekolah: {(metrics?.targetSekolah || 0).toLocaleString('id-ID')}</span>
            <span>Posyandu 3B: {(metrics?.targetPosyandu || 0).toLocaleString('id-ID')}</span>
          </div>
        </div>

        {/* Kartu 2: Realisasi BNBA Valid */}
        <div className="bg-white border border-slate-200/90 border-l-4 border-l-[#059669] shadow-sm rounded-2xl px-4 py-2.5 xl:py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Realisasi BNBA Valid
            </span>
            <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200 font-mono">
              {metrics?.pctKelengkapanValid ?? 0}%
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <span className="text-2xl xl:text-3xl font-black font-mono tracking-tight text-[#059669]">
              {isInitialLoading
                ? '...'
                : (metrics?.totalBnbaValid || 0).toLocaleString('id-ID')}
            </span>
            <span className="text-[11px] font-semibold text-slate-500">
              Terinput: {(metrics?.totalBnbaTerinput || 0).toLocaleString('id-ID')}
              {(metrics?.totalBnbaPerluCek || 0) > 0 && (
                <span className="text-rose-600 font-bold ml-1.5">
                  ({metrics?.totalBnbaPerluCek} Cek)
                </span>
              )}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden border border-slate-200/80">
            <div
              className="h-full bg-[#059669] rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, metrics?.pctKelengkapanValid || 0)}%` }}
            />
          </div>
        </div>

        {/* Kartu 3: Titik Distribusi Aktif */}
        <div className="bg-white border border-slate-200/90 border-l-4 border-l-sky-600 shadow-sm rounded-2xl px-4 py-2.5 xl:py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Titik Distribusi Aktif
            </span>
            <span className="p-1.5 rounded-lg bg-sky-50 text-sky-700">
              <Building2 size={15} />
            </span>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl xl:text-3xl font-black font-mono tracking-tight text-slate-900">
              {isInitialLoading ? '...' : metrics?.totalTitikAktif || 0}
            </span>
            <span className="text-xs font-bold text-slate-500">Titik Pengantaran</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-bold">
            <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
              {metrics?.sekolahAktifCount || 0} Lembaga Sekolah
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
              {metrics?.posyanduAktifCount || 0} Posyandu 3B
            </span>
          </div>
        </div>

        {/* Kartu 4: Kesiapan Operasional Hari Ini */}
        <div className="bg-white border border-slate-200/90 border-l-4 border-l-[#D97706] shadow-sm rounded-2xl px-4 py-2.5 xl:py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Kesiapan Operasional Hari Ini
            </span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-[#D97706]">
              <ClipboardCheck size={15} />
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-1">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1">
              <div className="text-lg xl:text-xl font-black font-mono text-[#0F294A] leading-tight">
                {reportedDivisionsCount}/7
              </div>
              <div className="text-[10px] font-bold text-slate-600 uppercase">Divisi Lapor</div>
            </div>
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1">
              <div className="text-lg xl:text-xl font-black font-mono text-[#059669] leading-tight">
                {penerimaan?.totalItemsToday || 0} Item
              </div>
              <div className="text-[10px] font-bold text-slate-600 uppercase">
                Bahan Masuk ({penerimaan?.layakCount || 0} Layak)
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BARIS 2 — 3 KOLOM UTAMA */}
      <section className="grid grid-cols-12 gap-2.5 xl:gap-3 flex-1 min-h-0">
        {/* KOLOM KIRI (col-span-4) — MENU & NUTRISI HARI INI */}
        <div className="col-span-4 min-h-0 bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[#D97706]">
                <Utensils size={16} />
              </span>
              <div>
                <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                  Menu &amp; Nutrisi Hari Ini
                </h2>
                <p className="text-[10.5px] font-semibold text-slate-500">
                  Sumber Database Real-Time · {menuToday?.hariTanggalLabel || todayIso}
                </p>
              </div>
            </div>
            <span
              className={`text-[10.5px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                menuToday
                  ? 'bg-emerald-50 text-[#059669] border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {menuToday ? menuToday.status : 'Belum Diset'}
            </span>
          </div>

          {!menuToday ? (
            <div className="flex-1 min-h-0 my-2 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2.5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#D97706]">
                <Calendar size={28} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base xl:text-lg font-extrabold text-slate-800">
                  Menu Hari Ini Belum Dijadwalkan
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Belum ada data menu aktif untuk tanggal <span className="font-mono font-bold text-slate-700">{todayIso}</span> dari Pamflet Ahli Gizi maupun Kelola Menu Harian.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 pt-2">
              {/* Proporsional Foto Menu / Pamflet */}
              <div className="flex-1 min-h-0 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 relative flex items-center justify-center">
                {menuToday.fotoUrl ? (
                  <img
                    key={menuToday.fotoUrl}
                    src={menuToday.fotoUrl}
                    alt={menuToday.namaMenu}
                    className={
                      menuToday.isPosterPortrait
                        ? 'w-full h-full object-contain'
                        : 'w-full h-full object-cover rounded-xl'
                    }
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
                    <Utensils size={28} />
                    <span className="text-xs font-semibold">Foto menu belum diunggah</span>
                  </div>
                )}
              </div>

              {/* Judul & Komponen Makanan */}
              <div className="shrink-0 space-y-1.5">
                <h3 className="text-sm xl:text-base font-extrabold text-slate-900 leading-snug line-clamp-2">
                  {menuToday.namaMenu}
                </h3>
                {menuToday.menuItems.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {menuToday.menuItems.slice(0, 6).map((item, idx) => (
                      <span
                        key={`${item}-${idx}`}
                        className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10.5px] font-bold"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* 5 Pill Nilai Gizi: Kalori, Protein, Lemak, Karbohidrat, Serat */}
              <div className="shrink-0 pt-1 space-y-1">
                <div className="grid grid-cols-5 gap-1.5">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-1.5 py-1.5 text-center">
                    <div className="text-[9.5px] font-bold text-amber-800 uppercase">Kalori</div>
                    <div className="text-xs xl:text-sm font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {menuToday.nutrition.kalori}
                    </div>
                    <div className="text-[9px] font-semibold text-amber-700">kkal</div>
                  </div>
                  <div className="bg-sky-50 border border-sky-200 rounded-xl px-1.5 py-1.5 text-center">
                    <div className="text-[9.5px] font-bold text-sky-800 uppercase">Protein</div>
                    <div className="text-xs xl:text-sm font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {menuToday.nutrition.protein}
                    </div>
                    <div className="text-[9px] font-semibold text-sky-700">gram</div>
                  </div>
                  <div className="bg-rose-50 border border-rose-200 rounded-xl px-1.5 py-1.5 text-center">
                    <div className="text-[9.5px] font-bold text-rose-800 uppercase">Lemak</div>
                    <div className="text-xs xl:text-sm font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {menuToday.nutrition.lemak}
                    </div>
                    <div className="text-[9px] font-semibold text-rose-700">gram</div>
                  </div>
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-1.5 py-1.5 text-center">
                    <div className="text-[9.5px] font-bold text-indigo-800 uppercase">Karbo</div>
                    <div className="text-xs xl:text-sm font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {menuToday.nutrition.karbohidrat}
                    </div>
                    <div className="text-[9px] font-semibold text-indigo-700">gram</div>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-1.5 py-1.5 text-center">
                    <div className="text-[9.5px] font-bold text-emerald-800 uppercase">Serat</div>
                    <div className="text-xs xl:text-sm font-black font-mono text-slate-900 leading-tight mt-0.5">
                      {menuToday.nutrition.serat}
                    </div>
                    <div className="text-[9px] font-semibold text-emerald-700">gram</div>
                  </div>
                </div>

                {menuToday.porsiKecilNutrition && menuToday.porsiBesarNutrition && (
                  <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 px-1">
                    <span>
                      Porsi Kecil: <strong className="text-slate-700">{menuToday.porsiKecilNutrition.kalori} kkal</strong> (P {menuToday.porsiKecilNutrition.protein}g / S {menuToday.porsiKecilNutrition.serat}g)
                    </span>
                    <span>
                      Porsi Besar: <strong className="text-slate-700">{menuToday.porsiBesarNutrition.kalori} kkal</strong>
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* KOLOM TENGAH (col-span-5) — DISTRIBUSI ARMADA & KOMPOSISI PORSI */}
        <div className="col-span-5 min-h-0 flex flex-col gap-2.5 xl:gap-3 overflow-hidden">
          {/* Panel Atas: Perbandingan Beban Muatan Rute Kiri vs Rute Kanan */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 shrink-0 flex flex-col gap-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-[#0F294A] text-white">
                  <Truck size={16} />
                </span>
                <div>
                  <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                    Distribusi Armada Pengantaran
                  </h2>
                  <p className="text-[10.5px] font-semibold text-slate-500">
                    Beban muatan porsi real-time Rute Barat vs Rute Timur
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold font-mono px-2.5 py-1 rounded-xl bg-slate-100 text-[#0F294A] border border-slate-200">
                {(metrics?.totalTargetAlokasi || 0).toLocaleString('id-ID')} Porsi
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Rute Kiri */}
              <div className="bg-slate-50 border border-slate-200/90 border-t-4 border-t-[#0F294A] rounded-xl p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0F294A]">
                    Rute Kiri (Armada Barat)
                  </span>
                  <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-blue-100 text-[#0F294A]">
                    {metrics?.pctKiri ?? 50}%
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl xl:text-3xl font-black font-mono text-[#0F294A]">
                    {(metrics?.ruteKiriPorsi || 0).toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs font-bold text-slate-500">porsi</span>
                </div>
                <div className="mt-1 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                  <span>Titik Pengiriman</span>
                  <span className="text-[#0F294A]">{metrics?.ruteKiriTitik || 0} Lokasi</span>
                </div>
              </div>

              {/* Rute Kanan */}
              <div className="bg-emerald-50/50 border border-emerald-200/90 border-t-4 border-t-[#059669] rounded-xl p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#059669]">
                    Rute Kanan (Armada Timur)
                  </span>
                  <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-emerald-100 text-[#059669]">
                    {metrics?.pctKanan ?? 50}%
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-2xl xl:text-3xl font-black font-mono text-[#059669]">
                    {(metrics?.ruteKananPorsi || 0).toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs font-bold text-slate-500">porsi</span>
                </div>
                <div className="mt-1 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                  <span>Titik Pengiriman</span>
                  <span className="text-[#059669]">{metrics?.ruteKananTitik || 0} Lokasi</span>
                </div>
              </div>
            </div>

            {/* Fleet Ratio Progress Bar */}
            <div className="space-y-1">
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
                <div
                  className="h-full bg-[#0F294A] transition-all duration-500"
                  style={{ width: `${metrics?.pctKiri ?? 50}%` }}
                />
                <div
                  className="h-full bg-[#059669] transition-all duration-500"
                  style={{ width: `${metrics?.pctKanan ?? 50}%` }}
                />
              </div>
              <div className="flex justify-between text-[10.5px] font-bold text-slate-500">
                <span>Rute Barat: {metrics?.pctKiri ?? 50}% Beban</span>
                <span>Rute Timur: {metrics?.pctKanan ?? 50}% Beban</span>
              </div>
            </div>
          </div>

          {/* Panel Bawah: 3 Kartu Besar Komposisi Porsi */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 shrink-0">
              <div>
                <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                  Komposisi Porsi Produksi Dapur
                </h2>
                <p className="text-[10.5px] font-semibold text-slate-500">
                  Dihitung otomatis dari data BNBA terverifikasi &amp; kuota sasaran aktif
                </p>
              </div>
              <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                BNBA Valid
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 flex-1 min-h-0 mt-2.5">
              {/* Porsi Kecil */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-amber-900">
                    Porsi Kecil
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" />
                </div>
                <div>
                  <div className="text-2xl xl:text-4xl font-black font-mono text-slate-900 tracking-tight">
                    {(metrics?.porsiKecilValid || 0).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10.5px] font-bold text-amber-800 mt-0.5">
                    Target Kuota: {(metrics?.porsiKecilTarget || 0).toLocaleString('id-ID')}
                  </div>
                </div>
                <p className="text-[10.5px] font-semibold text-amber-900/90 leading-snug pt-1 border-t border-amber-200/80">
                  Balita (6–59 bln) + PAUD / TK / SD Kls 1–3
                </p>
              </div>

              {/* Porsi Besar */}
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0F294A]">
                    Porsi Besar
                  </span>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0F294A]" />
                </div>
                <div>
                  <div className="text-2xl xl:text-4xl font-black font-mono text-[#0F294A] tracking-tight">
                    {(metrics?.porsiBesarValid || 0).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10.5px] font-bold text-sky-800 mt-0.5">
                    Target Kuota: {(metrics?.porsiBesarTarget || 0).toLocaleString('id-ID')}
                  </div>
                </div>
                <p className="text-[10.5px] font-semibold text-sky-900/90 leading-snug pt-1 border-t border-sky-200/80">
                  Bumil, Busui + SD 4–6 / SMP / SMA / Santri
                </p>
              </div>

              {/* Khusus / Non-Telur */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-700">
                    Khusus / Non-Telur
                  </span>
                  <ShieldAlert
                    size={15}
                    className={
                      (metrics?.nonTelurAlergiCount || 0) > 0
                        ? 'text-rose-600'
                        : 'text-slate-400'
                    }
                  />
                </div>
                <div>
                  <div
                    className={`text-2xl xl:text-4xl font-black font-mono tracking-tight ${
                      (metrics?.nonTelurAlergiCount || 0) > 0
                        ? 'text-rose-700'
                        : 'text-slate-800'
                    }`}
                  >
                    {(metrics?.nonTelurAlergiCount || 0).toLocaleString('id-ID')}
                  </div>
                  <div className="text-[10.5px] font-bold text-slate-500 mt-0.5">
                    {(metrics?.nonTelurAlergiCount || 0) > 0
                      ? 'Perlu Penyesuaian Lauk'
                      : 'Nihil Alergi Aktif'}
                  </div>
                </div>
                <p className="text-[10.5px] font-semibold text-slate-600 leading-snug pt-1 border-t border-slate-200">
                  Pemantauan pantangan / alergi telur BNBA
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN (col-span-3) — LIVE FEED OPERASIONAL DAPUR (HARI INI) */}
        <div className="col-span-3 min-h-0 flex flex-col gap-2.5 xl:gap-3 overflow-hidden">
          {/* Panel Atas: Checklist 7 Divisi Relawan */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3 shrink-0">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Radio size={15} className="text-[#059669] shrink-0" />
                <h2 className="text-xs xl:text-sm font-extrabold text-[#0F294A] truncate">
                  Laporan 7 Divisi Relawan
                </h2>
              </div>
              <span className="text-[10.5px] font-extrabold font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200 shrink-0">
                {reportedDivisionsCount}/7 {latestVolunteerTime ? `· ${latestVolunteerTime}` : ''}
              </span>
            </div>

            <div className="mt-2 space-y-1">
              {divisionStatuses.map((div) => (
                <div
                  key={div.divisi}
                  className={`flex items-center justify-between px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                    div.reported
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200/80 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {div.reported ? (
                      <CheckCircle2 size={13} className="text-[#059669] shrink-0" />
                    ) : (
                      <span className="w-3 h-3 rounded-full border-2 border-slate-300 shrink-0" />
                    )}
                    <span className="truncate">{div.shortLabel}</span>
                  </div>
                  <span
                    className={`font-mono text-[10px] shrink-0 ${
                      div.reported ? 'text-[#059669] font-extrabold' : 'text-slate-400'
                    }`}
                  >
                    {div.reported ? `${div.latestTime || '✓'} WIB` : 'Belum'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Panel Bawah: Ringkasan Penerimaan Barang Hari Ini */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <PackageCheck size={15} className="text-[#0F294A] shrink-0" />
                <h2 className="text-xs xl:text-sm font-extrabold text-[#0F294A] truncate">
                  Logistik Bahan Hari Ini
                </h2>
              </div>
              <span className="text-[10.5px] font-extrabold font-mono px-2 py-0.5 rounded-full bg-slate-100 text-[#0F294A] border border-slate-200 shrink-0">
                {penerimaan?.totalItemsToday || 0} Item
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 my-2 shrink-0 text-center">
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg py-1 px-1">
                <div className="text-xs font-black font-mono text-[#0F294A]">
                  {penerimaan?.uniqueSuppliersCount || 0}
                </div>
                <div className="text-[9.5px] font-bold text-slate-500">Supplier</div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg py-1 px-1">
                <div className="text-xs font-black font-mono text-[#059669]">
                  {penerimaan?.layakCount || 0}
                </div>
                <div className="text-[9.5px] font-bold text-emerald-800">Layak</div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg py-1 px-1">
                <div className="text-xs font-black font-mono text-[#D97706]">
                  {penerimaan?.sortirOrReturCount || 0}
                </div>
                <div className="text-[9.5px] font-bold text-amber-800">Sortir/Retur</div>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden flex flex-col gap-1.5">
              {!penerimaan || penerimaan.latestItems.length === 0 ? (
                <div className="flex-1 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3 flex flex-col items-center justify-center text-center gap-1">
                  <AlertTriangle size={18} className="text-slate-400" />
                  <p className="text-[11px] font-semibold text-slate-500">
                    Belum ada penerimaan bahan masuk hari ini
                  </p>
                </div>
              ) : (
                penerimaan.latestItems.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 shrink-0"
                  >
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold text-slate-900 truncate">
                        {item.namaBarang}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 truncate">
                        {item.supplier}
                        {item.waktuTerima ? ` · ${item.waktuTerima}` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
                      <span className="text-[11px] font-black font-mono text-[#0F294A]">
                        {item.jumlah} {item.satuan}
                      </span>
                      <span
                        className={`text-[9.5px] font-extrabold px-1.5 py-0.2 rounded border ${getKondisiBadgeClass(
                          item.kondisi
                        )}`}
                      >
                        {getKondisiShortLabel(item.kondisi)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export default KioskModeDisplay
