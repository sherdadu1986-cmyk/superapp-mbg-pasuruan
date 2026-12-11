"use client"

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  ShieldCheck,
  Truck,
  Users,
  Utensils,
  X,
} from 'lucide-react'
import type {
  KelompokPenerimaManfaat,
  MenuHarianDB,
  PenerimaManfaatBnba,
} from '@/lib/data-helpers'
import {
  fetchModeTvSnapshot,
  getJakartaTodayIso,
  TV_AUTO_SYNC_INTERVAL_MS,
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

function formatTimeWibHHMM(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

const DigitalWibClock = memo(function DigitalWibClock({ fallbackDate }: { fallbackDate: string }) {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-1.5 flex items-center gap-2.5">
      <Clock size={18} className="text-[#0F294A] shrink-0" />
      <div className="text-right leading-tight">
        <div className="text-base xl:text-xl font-black font-mono tracking-wider text-[#0F294A]">
          {now ? formatTimeWibHHMMSS(now) : '--:--:--'}{' '}
          <span className="text-[11px] font-extrabold text-[#D97706]">WIB</span>
        </div>
        <div className="text-[10.5px] font-semibold text-slate-600">
          {now ? formatDateFullIndonesia(now) : fallbackDate}
        </div>
      </div>
    </div>
  )
})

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

  const enteredFullscreenRef = useRef<boolean>(false)
  const isExitingRef = useRef<boolean>(false)

  const handleExitTv = useCallback(() => {
    if (isExitingRef.current) return
    isExitingRef.current = true
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    onClose()
  }, [onClose])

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
        console.error('Mode TV sync error:', err)
      } finally {
        setIsInitialLoading(false)
        if (silent) {
          setTimeout(() => setIsSyncing(false), 450)
        }
      }
    },
    [liburKpmIds, distribusiSettings]
  )

  // Initial fetch + calm 5-minute interval polling (no aggressive realtime re-renders)
  useEffect(() => {
    if (!isOpen) return
    isExitingRef.current = false

    loadSnapshot(false)

    const pollingInterval = setInterval(() => {
      loadSnapshot(true)
    }, TV_AUTO_SYNC_INTERVAL_MS)

    return () => {
      clearInterval(pollingInterval)
    }
  }, [isOpen, loadSnapshot])

  // Keyboard ESC + browser fullscreen exit handler -> immediately restore normal Beranda (/)
  useEffect(() => {
    if (!isOpen) return

    if (typeof document !== 'undefined' && document.fullscreenElement) {
      enteredFullscreenRef.current = true
    }

    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        enteredFullscreenRef.current = true
      } else if (enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false
        handleExitTv()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleExitTv()
      }
    }

    document.addEventListener('fullscreenchange', onFullscreenChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, handleExitTv])

  const lastUpdateTimeLabel = useMemo(() => {
    if (!snapshot?.syncedAtIso) return '--:--'
    const d = new Date(snapshot.syncedAtIso)
    return Number.isNaN(d.getTime()) ? '--:--' : formatTimeWibHHMM(d)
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
        {/* Left: BGN Logo + SPPG Title + 5-Min Auto-Sync Status Pill */}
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
                title="Klik untuk memperbarui data sekarang"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-[#059669] text-[11px] font-extrabold tracking-wide cursor-pointer hover:bg-emerald-100 transition-colors shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-[#059669]" />
                <span>Auto-Sync 5 Menit</span>
                <span className="text-emerald-400">•</span>
                <span className="text-emerald-800 font-mono">
                  Update Terakhir: {lastUpdateTimeLabel} WIB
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

        {/* Right: Digital WIB Clock + Exit Button */}
        <div className="flex items-center gap-2.5 xl:gap-3 shrink-0">
          <DigitalWibClock fallbackDate={todayIso} />

          <button
            type="button"
            onClick={handleExitTv}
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
        <div className="col-span-4 min-h-0 bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 flex flex-col overflow-hidden">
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
                  {menuToday?.hariTanggalLabel || todayIso}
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
            <div className="flex-1 min-h-0 mt-2 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-5 flex flex-col items-center justify-center text-center gap-2.5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-[#D97706]">
                <Calendar size={28} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base xl:text-lg font-extrabold text-slate-800">
                  Menu Hari Ini Belum Dijadwalkan
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Belum ada data menu aktif untuk tanggal{' '}
                  <span className="font-mono font-bold text-slate-700">{todayIso}</span> dari
                  Pamflet Ahli Gizi maupun Kelola Menu Harian.
                </p>
              </div>
            </div>
          ) : menuToday.isPosterPortrait && menuToday.fotoUrl ? (
            /* Poster resmi "Today's Menu" sudah memuat rincian menu & gizi Porsi Kecil + Besar — tampilkan penuh proporsional tanpa duplikasi kotak nutrisi */
            <div className="flex-1 min-h-0 mt-2.5 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50/70 p-1.5 flex items-center justify-center">
              <img
                key={menuToday.fotoUrl}
                src={menuToday.fotoUrl}
                alt={menuToday.namaMenu}
                className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg"
              />
            </div>
          ) : (
            /* Foto makanan biasa (tanpa teks poster bawaan): tampilkan foto + rincian menu & 5 pill nilai gizi */
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 pt-2">
              <div className="flex-1 min-h-0 w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 relative flex items-center justify-center">
                {menuToday.fotoUrl ? (
                  <img
                    key={menuToday.fotoUrl}
                    src={menuToday.fotoUrl}
                    alt={menuToday.namaMenu}
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
                    <Utensils size={28} />
                    <span className="text-xs font-semibold">Foto menu belum diunggah</span>
                  </div>
                )}
              </div>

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

              <div className="shrink-0 pt-1 grid grid-cols-5 gap-1.5">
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
            </div>
          )}
        </div>

        {/* KOLOM TENGAH (col-span-5) — DISTRIBUSI ARMADA, KOMPOSISI PORSI & PROGRES VERIFIKASI BNBA */}
        <div className="col-span-5 min-h-0 flex flex-col gap-2.5 xl:gap-3 overflow-hidden">
          {/* Panel Atas: Distribusi Armada (Rute Kiri vs Kanan) */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 shrink-0 flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-[#0F294A] text-white">
                  <Truck size={15} />
                </span>
                <div>
                  <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                    Distribusi Armada Pengantaran
                  </h2>
                  <p className="text-[10.5px] font-semibold text-slate-500">
                    Beban muatan Rute Barat vs Rute Timur
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold font-mono px-2.5 py-1 rounded-xl bg-slate-100 text-[#0F294A] border border-slate-200">
                {(metrics?.totalTargetAlokasi || 0).toLocaleString('id-ID')} Porsi
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* Rute Kiri */}
              <div className="bg-slate-50 border border-slate-200/90 border-t-4 border-t-[#0F294A] rounded-xl px-3 py-2 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#0F294A]">
                    Rute Kiri (Armada Barat)
                  </span>
                  <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-blue-100 text-[#0F294A]">
                    {metrics?.pctKiri ?? 50}%
                  </span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl xl:text-3xl font-black font-mono text-[#0F294A]">
                      {(metrics?.ruteKiriPorsi || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">porsi</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#0F294A]">
                    {metrics?.ruteKiriTitik || 0} Titik
                  </span>
                </div>
              </div>

              {/* Rute Kanan */}
              <div className="bg-emerald-50/50 border border-emerald-200/90 border-t-4 border-t-[#059669] rounded-xl px-3 py-2 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#059669]">
                    Rute Kanan (Armada Timur)
                  </span>
                  <span className="text-xs font-black font-mono px-2 py-0.5 rounded-md bg-emerald-100 text-[#059669]">
                    {metrics?.pctKanan ?? 50}%
                  </span>
                </div>
                <div className="mt-1 flex items-baseline justify-between">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl xl:text-3xl font-black font-mono text-[#059669]">
                      {(metrics?.ruteKananPorsi || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">porsi</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#059669]">
                    {metrics?.ruteKananTitik || 0} Titik
                  </span>
                </div>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
              <div
                className="h-full bg-[#0F294A] transition-all duration-500"
                style={{ width: `${metrics?.pctKiri ?? 50}%` }}
              />
              <div
                className="h-full bg-[#059669] transition-all duration-500"
                style={{ width: `${metrics?.pctKanan ?? 50}%` }}
              />
            </div>
          </div>

          {/* Panel Tengah (Padat & Ringkas): 3 Kartu Komposisi Porsi */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 shrink-0">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
              <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                Komposisi Porsi Harian
              </h2>
              <span className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                BNBA Terverifikasi
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {/* Porsi Kecil */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl py-4 xl:py-5 px-3 text-center flex flex-col items-center justify-center gap-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                  Porsi Kecil
                </span>
                <div className="text-3xl xl:text-4xl font-extrabold font-mono text-slate-900 leading-none my-1">
                  {(metrics?.porsiKecilValid || 0).toLocaleString('id-ID')}
                </div>
                <span className="text-[10.5px] font-bold text-amber-800">
                  Target: {(metrics?.porsiKecilTarget || 0).toLocaleString('id-ID')}
                </span>
                <span className="text-[10px] font-semibold text-amber-900/80 leading-tight">
                  Balita &amp; PAUD/TK/SD 1–3
                </span>
              </div>

              {/* Porsi Besar */}
              <div className="bg-sky-50 border border-sky-200 rounded-2xl py-4 xl:py-5 px-3 text-center flex flex-col items-center justify-center gap-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F294A]">
                  Porsi Besar
                </span>
                <div className="text-3xl xl:text-4xl font-extrabold font-mono text-[#0F294A] leading-none my-1">
                  {(metrics?.porsiBesarValid || 0).toLocaleString('id-ID')}
                </div>
                <span className="text-[10.5px] font-bold text-sky-800">
                  Target: {(metrics?.porsiBesarTarget || 0).toLocaleString('id-ID')}
                </span>
                <span className="text-[10px] font-semibold text-sky-900/80 leading-tight">
                  Bumil, Busui &amp; SMP/SMA
                </span>
              </div>

              {/* Khusus / Non-Telur */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl py-4 xl:py-5 px-3 text-center flex flex-col items-center justify-center gap-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  <ShieldAlert
                    size={13}
                    className={
                      (metrics?.nonTelurAlergiCount || 0) > 0
                        ? 'text-rose-600'
                        : 'text-slate-400'
                    }
                  />
                  Non-Telur
                </span>
                <div
                  className={`text-3xl xl:text-4xl font-extrabold font-mono leading-none my-1 ${
                    (metrics?.nonTelurAlergiCount || 0) > 0
                      ? 'text-rose-700'
                      : 'text-slate-800'
                  }`}
                >
                  {(metrics?.nonTelurAlergiCount || 0).toLocaleString('id-ID')}
                </div>
                <span className="text-[10.5px] font-bold text-slate-600">
                  {(metrics?.nonTelurAlergiCount || 0) > 0
                    ? 'Penyesuaian Lauk'
                    : 'Nihil Alergi'}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 leading-tight">
                  Catatan Alergi BNBA
                </span>
              </div>
            </div>
          </div>

          {/* Panel Bawah: Ringkasan Progres Verifikasi BNBA (Posyandu 3B vs Lembaga Sekolah) */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3.5 flex-1 min-h-0 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#059669]">
                  <ShieldCheck size={15} />
                </span>
                <div>
                  <h2 className="text-sm xl:text-base font-extrabold text-[#0F294A] leading-tight">
                    Progres Verifikasi BNBA
                  </h2>
                  <p className="text-[10.5px] font-semibold text-slate-500">
                    Kelengkapan NIK/NISN &amp; validasi usia Posyandu 3B vs Sekolah
                  </p>
                </div>
              </div>
              <span className="text-xs font-extrabold font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200">
                Global {metrics?.pctKelengkapanValid ?? 0}%
              </span>
            </div>

            <div className="flex-1 min-h-0 flex flex-col justify-evenly gap-2 pt-2">
              {/* Bar 1: Posyandu 3B */}
              <div className="bg-amber-50/50 border border-amber-200/90 rounded-xl px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      Posyandu 3B (Balita, Bumil, Busui)
                    </span>
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white border border-amber-200 text-amber-900">
                      {metrics?.posyanduValid100Points || 0}/{metrics?.posyanduTotalPoints || 0} Titik Valid 100%
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 font-mono">
                    <span className="text-xs font-extrabold text-slate-900">
                      {(metrics?.posyanduValidBnbaTotal || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      / {(metrics?.posyanduTargetTotal || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-xs font-black text-[#D97706]">
                      ({metrics?.posyanduCompletionPercent ?? 0}%)
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-white border border-amber-200/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#D97706] to-[#059669] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, metrics?.posyanduCompletionPercent || 0)}%` }}
                  />
                </div>
              </div>

              {/* Bar 2: Lembaga Sekolah */}
              <div className="bg-sky-50/50 border border-sky-200/90 rounded-xl px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      Lembaga Sekolah (PAUD/TK, SD, SMP, SMA, Santri)
                    </span>
                    <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[#0F294A]">
                      {metrics?.sekolahValid100Points || 0}/{metrics?.sekolahTotalPoints || 0} Sekolah Valid 100%
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 font-mono">
                    <span className="text-xs font-extrabold text-slate-900">
                      {(metrics?.sekolahValidBnbaTotal || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      / {(metrics?.sekolahTargetTotal || 0).toLocaleString('id-ID')}
                    </span>
                    <span className="text-xs font-black text-[#0F294A]">
                      ({metrics?.sekolahCompletionPercent ?? 0}%)
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-white border border-sky-200/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#0F294A] to-[#059669] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, metrics?.sekolahCompletionPercent || 0)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN (col-span-3) — LIVE FEED 7 DIVISI RELAWAN & LOGISTIK BAHAN */}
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

            <div className="mt-2 space-y-1.5">
              {divisionStatuses.map((div) => (
                <div
                  key={div.divisi}
                  className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                    div.reported
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-slate-50/80 border-slate-200 text-slate-600'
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
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${
                      div.reported
                        ? 'bg-emerald-100/90 border-emerald-300 text-[#059669]'
                        : 'bg-slate-100 border-slate-200 text-slate-500'
                    }`}
                  >
                    {div.reported ? `Sudah Lapor · ${div.latestTime || '✓'}` : 'Menunggu'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Panel Bawah: Penerimaan Barang Hari Ini */}
          <div className="bg-white border border-slate-200/90 shadow-sm rounded-2xl p-3 flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <PackageCheck size={15} className="text-[#0F294A] shrink-0" />
                <h2 className="text-xs xl:text-sm font-extrabold text-[#0F294A] truncate">
                  Penerimaan Barang Hari Ini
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
