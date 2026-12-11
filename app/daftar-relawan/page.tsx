'use client'

import React, { useState } from 'react'
import { CheckCircle2, ClipboardCheck, ShieldCheck, UserPlus } from 'lucide-react'
import RelawanBiodataForm from '@/components/relawan/RelawanBiodataForm'
import {
  createEmptyRelawanBiodata,
  type RelawanBiodata,
} from '@/lib/relawan-sppg'
import { getRelawanInitials } from '@/lib/relawan-photo'
import { saveRelawanSppg } from '@/lib/data-helpers'

export const dynamic = 'force-dynamic'

export default function DaftarRelawanMandiriPage() {
  const [formData, setFormData] = useState<RelawanBiodata>(createEmptyRelawanBiodata)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedRecord, setSubmittedRecord] = useState<RelawanBiodata | null>(null)

  const handleSelfServiceSubmit = async (validated: RelawanBiodata) => {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const saved = await saveRelawanSppg(validated)
      setSubmittedRecord({
        ...validated,
        id: saved.id,
      })
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } catch (err: any) {
      const msg = String(err?.message || err || '')
      if (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('unique')) {
        setSubmitError('NIK tersebut sudah terdaftar di sistem SPPG. Periksa kembali NIK Anda.')
      } else {
        setSubmitError(msg || 'Gagal mengirim biodata ke server. Silakan coba lagi.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetForAnother = () => {
    setSubmittedRecord(null)
    setSubmitError(null)
    setFormData(createEmptyRelawanBiodata())
  }

  return (
    <div className="min-h-screen bg-slate-100 py-5 sm:py-8 px-3 sm:px-6 font-sans text-slate-900">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Institutional Header Card */}
        <header className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm flex items-center gap-3.5 sm:gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 border border-slate-200 p-2 flex items-center justify-center shrink-0">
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
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-extrabold uppercase tracking-wider mb-1">
              <ShieldCheck size={12} />
              <span>Portal Pengisian Mandiri Relawan</span>
            </div>
            <h1 className="text-sm sm:text-lg font-extrabold text-[#0F294A] leading-snug">
              FORMULIR BIODATA MANDIRI RELAWAN — SPPG PASURUAN WONOREJO KIDUL DALEM
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Silakan lengkapi Bagian A s/d D dengan benar sesuai KTP dan Kartu Keluarga.
            </p>
          </div>
        </header>

        {submittedRecord ? (
          <div className="bg-white border border-emerald-200 rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
            <div className="flex flex-col items-center text-center space-y-2.5 pt-2">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 size={32} />
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Data Biodata Anda Berhasil Tersimpan ke Sistem SPPG
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md">
                Terima kasih, biodata Anda telah masuk ke database SDM SPPG Pasuruan Wonorejo Kidul Dalem dan siap diverifikasi Admin.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3.5 text-xs">
              <div className="flex items-center justify-between gap-2 font-extrabold text-[#0F294A] border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <ClipboardCheck size={15} />
                  <span>Ringkasan Data Terkirim</span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Terverifikasi Sistem
                </span>
              </div>

              <div className="flex items-center gap-3.5 bg-white border border-slate-200 rounded-xl p-3">
                {submittedRecord.foto_url ? (
                  <img
                    src={submittedRecord.foto_url}
                    alt={submittedRecord.nama_lengkap}
                    className="w-24 h-24 rounded-2xl object-cover shadow-sm border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-blue-50 border border-blue-200 text-[#0F294A] font-black text-2xl flex items-center justify-center shrink-0">
                    {getRelawanInitials(submittedRecord.nama_lengkap)}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="text-sm sm:text-base font-extrabold text-slate-900">
                    {submittedRecord.nama_lengkap}
                  </div>
                  <div className="inline-flex px-2.5 py-0.5 rounded-lg bg-blue-50 text-[#0F294A] border border-blue-200 text-[11px] font-bold">
                    {submittedRecord.divisi_penugasan}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    NIK: {submittedRecord.nik}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <span className="text-slate-500 block">Nama Lengkap</span>
                  <span className="font-bold text-slate-900">{submittedRecord.nama_lengkap}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">NIK / No. KK</span>
                  <span className="font-mono font-bold text-slate-900">
                    {submittedRecord.nik} / {submittedRecord.no_kk}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Divisi Penugasan</span>
                  <span className="font-bold text-blue-700">{submittedRecord.divisi_penugasan}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Status &amp; Mulai Bekerja</span>
                  <span className="font-bold text-slate-900">
                    {submittedRecord.status_keaktifan} · {submittedRecord.tanggal_mulai_bekerja}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">No. HP / WhatsApp</span>
                  <span className="font-mono font-bold text-slate-900">{submittedRecord.no_hp}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Alamat Email</span>
                  <span className="font-semibold text-slate-900 break-all">{submittedRecord.email}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Pendidikan Terakhir</span>
                  <span className="font-bold text-slate-900">{submittedRecord.pendidikan_terakhir}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Rekening BNI</span>
                  <span className="font-mono font-bold text-slate-900">
                    {submittedRecord.no_rekening_bni || 'Belum diisi'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Alamat Domisili</span>
                  <span className="font-semibold text-slate-800">{submittedRecord.alamat_domisili}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleResetForAnother}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-slate-800 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              >
                <UserPlus size={16} />
                <span>Isi Biodata Relawan Lainnya</span>
              </button>
            </div>
          </div>
        ) : (
          <RelawanBiodataForm
            value={formData}
            onChange={setFormData}
            onSubmit={handleSelfServiceSubmit}
            submitting={submitting}
            submitLabel="Kirim Biodata ke Sistem SPPG"
            mode="self-service"
            externalError={submitError}
          />
        )}
      </div>
    </div>
  )
}
