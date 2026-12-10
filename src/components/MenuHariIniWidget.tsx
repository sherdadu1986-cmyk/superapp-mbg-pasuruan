'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Archive,
  ArrowRight,
  Calendar,
  Clock,
  Download,
  Loader2,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  ARSIP_MENU_TABLE,
  ArsipMenuGiziRecord,
  fetchTodayAndPreviousMenuGizi,
} from '@/lib/arsip-menu-gizi'

function GiziSummaryTable({ record }: { record: ArsipMenuGiziRecord }) {
  return (
    <div className="border border-emerald-100 rounded-xl overflow-hidden bg-emerald-50/30">
      <div className="px-3 py-1.5 bg-emerald-100/60 text-[10px] font-bold text-emerald-900 uppercase tracking-wide border-b border-emerald-200/60 flex items-center justify-between">
        <span>Nilai Gizi Harian (Porsi Kecil &amp; Besar)</span>
        <span className="text-[9px] text-emerald-700 font-bold">
          Standar Ahli Gizi SPPG
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-[11px] text-left">
          <thead className="text-[9.5px] uppercase text-slate-600 bg-emerald-50/50 border-b border-emerald-100">
            <tr>
              <th className="py-1.5 px-2.5 font-bold">Porsi</th>
              <th className="py-1.5 px-1.5 font-bold text-center">Energi</th>
              <th className="py-1.5 px-1.5 font-bold text-center">Protein</th>
              <th className="py-1.5 px-1.5 font-bold text-center">Lemak</th>
              <th className="py-1.5 px-1.5 font-bold text-center">Karbo</th>
              <th className="py-1.5 px-1.5 font-bold text-center">Serat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-emerald-100/70 text-slate-800">
            <tr>
              <td className="py-1.5 px-2.5 font-bold text-slate-900 whitespace-nowrap">
                Porsi Kecil
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-slate-900">
                {record.porsi_kecil.energi || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">
                  kkal
                </span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-indigo-700">
                {record.porsi_kecil.protein || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-amber-700">
                {record.porsi_kecil.lemak || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-sky-700">
                {record.porsi_kecil.karbohidrat || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-emerald-700">
                {record.porsi_kecil.serat || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
            </tr>
            <tr className="bg-white/70">
              <td className="py-1.5 px-2.5 font-bold text-slate-900 whitespace-nowrap">
                Porsi Besar
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-slate-900">
                {record.porsi_besar.energi || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">
                  kkal
                </span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-indigo-700">
                {record.porsi_besar.protein || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-amber-700">
                {record.porsi_besar.lemak || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-sky-700">
                {record.porsi_besar.karbohidrat || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
              <td className="py-1.5 px-1.5 text-center font-bold text-emerald-700">
                {record.porsi_besar.serat || '0'}{' '}
                <span className="text-[9px] text-slate-500 font-normal">gr</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function MenuHariIniWidget() {
  const [todayRecord, setTodayRecord] = useState<ArsipMenuGiziRecord | null>(
    null
  )
  const [previousRecord, setPreviousRecord] =
    useState<ArsipMenuGiziRecord | null>(null)
  const [todayIso, setTodayIso] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [lightboxRecord, setLightboxRecord] =
    useState<ArsipMenuGiziRecord | null>(null)

  const loadMenu = useCallback(async () => {
    const res = await fetchTodayAndPreviousMenuGizi()
    setTodayIso(res.todayIso)
    setTodayRecord(res.todayRecord)
    setPreviousRecord(res.previousRecord)
    setLoading(false)
  }, [])

  useEffect(() => {
    loadMenu()

    const handleLocalUpdate = () => {
      loadMenu()
    }
    window.addEventListener('sppg-arsip-menu-updated', handleLocalUpdate)
    window.addEventListener('storage', handleLocalUpdate)

    const channel = supabase
      .channel('beranda-menu-hari-ini-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: ARSIP_MENU_TABLE },
        () => {
          loadMenu()
        }
      )
      .subscribe()

    return () => {
      window.removeEventListener('sppg-arsip-menu-updated', handleLocalUpdate)
      window.removeEventListener('storage', handleLocalUpdate)
      supabase.removeChannel(channel)
    }
  }, [loadMenu])

  useEffect(() => {
    if (!lightboxRecord) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxRecord(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxRecord])

  const handleDownloadPoster = async (rec: ArsipMenuGiziRecord) => {
    const filename = `Menu_SPPG_${rec.tanggal_menu}.png`
    try {
      if (rec.poster_url.startsWith('data:')) {
        const link = document.createElement('a')
        link.download = filename
        link.href = rec.poster_url
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      } else {
        const res = await fetch(rec.poster_url)
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.download = filename
        link.href = url
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
      }
    } catch {
      window.open(rec.poster_url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <>
      <div className="bg-white/70 backdrop-blur-xl border border-white/60 p-5 rounded-2xl shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] space-y-4 flex flex-col justify-between hover:bg-white/80 transition-all duration-300">
        {/* Card Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-amber-50 text-amber-600 rounded-xl border border-amber-200 shadow-2xs">
              <Utensils size={16} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-sm tracking-tight">
                Menu Hari Ini
              </h2>
              <p className="text-[11px] text-slate-500">
                Terhubung Real-Time dengan Ahli Gizi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {todayRecord ? (
              <span className="bg-emerald-500/10 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-300/50 uppercase tracking-wider">
                ● Tayang Hari Ini
              </span>
            ) : (
              <span className="bg-amber-50 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-amber-200 uppercase tracking-wider">
                Menunggu Publikasi
              </span>
            )}
          </div>
        </div>

        {/* Body Content */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 size={24} className="animate-spin text-emerald-600" />
            <span className="text-xs font-semibold">
              Menyinkronkan Menu Hari Ini ({todayIso || 'WIB'})...
            </span>
          </div>
        ) : todayRecord ? (
          <div className="space-y-3.5">
            {/* Official Pamflet Poster (Click to Zoom) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setLightboxRecord(todayRecord)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setLightboxRecord(todayRecord)
                }
              }}
              className="relative group rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-zoom-in max-w-[340px] mx-auto shadow-xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={todayRecord.poster_url}
                alt={`Pamflet Menu Hari Ini ${todayRecord.hari_tanggal_label}`}
                className="w-full aspect-[4/5] object-cover group-hover:scale-[1.01] transition-transform duration-200"
              />
              <span className="absolute bottom-2.5 right-2.5 bg-slate-900/80 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-lg border border-white/20 inline-flex items-center gap-1">
                <ZoomIn size={12} />
                Perbesar Pamflet
              </span>
            </div>

            {/* Date & Menu Condiments */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Calendar size={13} className="text-slate-500" />
                  {todayRecord.hari_tanggal_label || todayRecord.tanggal_menu}
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  WIB: {todayRecord.tanggal_menu}
                </span>
              </div>

              {todayRecord.items.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {todayRecord.items.map((item, idx) => (
                    <span
                      key={`${idx}-${item}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-slate-800 text-[11px] font-bold"
                    >
                      <span className="text-amber-700">•</span>
                      {item}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 5-row Nutrition Summary Table */}
            <GiziSummaryTable record={todayRecord} />
          </div>
        ) : (
          /* Empty State When Today's Menu Is Not Yet Published */
          <div className="py-7 px-3 text-center flex flex-col items-center justify-center space-y-3.5">
            <div className="p-3.5 bg-amber-50 text-amber-600 rounded-full border border-amber-200/70">
              <Clock size={26} />
            </div>
            <div className="space-y-1.5 max-w-sm">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                Menu Bergizi Gratis hari ini sedang dalam proses finalisasi Ahli Gizi
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Jadwal tanggal{' '}
                <span className="font-semibold text-slate-700">{todayIso}</span>{' '}
                akan tayang otomatis begitu Ahli Gizi membagikan atau menyimpan pamflet di menu{' '}
                <span className="font-semibold text-slate-700">Pamflet Menu Gizi</span>.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Link
                href="/ahli-gizi"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
              >
                <Utensils size={14} />
                Buat Pamflet di Ahli Gizi
              </Link>

              {previousRecord ? (
                <button
                  type="button"
                  onClick={() => setLightboxRecord(previousRecord)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  <Archive size={14} className="text-amber-600" />
                  Arsip Sebelumnya ({previousRecord.hari_tanggal_label})
                </button>
              ) : null}
            </div>
          </div>
        )}

        {/* Footer Link */}
        <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500 font-medium">
          <Link
            href="/ahli-gizi#arsip-menu"
            className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-emerald-700 transition-colors"
          >
            <Archive size={13} />
            Buka Arsip Dokumentasi Menu
          </Link>
          <Link
            href="/ahli-gizi"
            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
          >
            Kelola Pamflet
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Lightbox Modal for Today's or Previous Archived Poster */}
      {lightboxRecord ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xs flex flex-col"
          onClick={() => setLightboxRecord(null)}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900/95 border-b border-slate-800 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <p className="text-sm font-bold">
                Pamflet Menu Gizi — {lightboxRecord.hari_tanggal_label}
              </p>
              <p className="text-[11px] text-slate-400">
                Tanggal Menu: {lightboxRecord.tanggal_menu} • Porsi Kecil{' '}
                {lightboxRecord.porsi_kecil.energi || '0'} kkal | Porsi Besar{' '}
                {lightboxRecord.porsi_besar.energi || '0'} kkal
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadPoster(lightboxRecord)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Download size={14} />
                Unduh PNG
              </button>
              <button
                type="button"
                onClick={() => setLightboxRecord(null)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-200 text-xs font-bold cursor-pointer"
              >
                <X size={15} />
                Tutup
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-auto p-3 sm:p-6 flex items-center justify-center"
            style={{ touchAction: 'pinch-zoom pan-x pan-y' }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxRecord.poster_url}
              alt={`Pamflet Menu ${lightboxRecord.hari_tanggal_label}`}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full w-auto h-auto rounded-xl object-contain"
            />
          </div>
        </div>
      ) : null}
    </>
  )
}
