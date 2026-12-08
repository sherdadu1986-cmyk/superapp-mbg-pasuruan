'use client'

import React, { useState, useEffect } from 'react'
import { X, Save, Loader2 } from 'lucide-react'
import {
  KATEGORI_BARANG_OPTIONS,
  SATUAN_BARANG_OPTIONS,
  KONDISI_BARANG_OPTIONS,
  type PenerimaanBarangRecord
} from '@/lib/penerimaan-barang'

interface EditPenerimaanModalProps {
  record: PenerimaanBarangRecord | null
  onClose: () => void
  onSave: (
    record: PenerimaanBarangRecord,
    patch: {
      tanggal_terima: string
      waktu_terima: string
      supplier: string
      penerima_pic: string
      kategori: string
      nama_barang: string
      jumlah: number
      satuan: string
      kondisi: string
      catatan: string
    }
  ) => Promise<void>
}

export default function EditPenerimaanModal({
  record,
  onClose,
  onSave
}: EditPenerimaanModalProps) {
  const [tanggalTerima, setTanggalTerima] = useState('')
  const [waktuTerima, setWaktuTerima] = useState('')
  const [supplier, setSupplier] = useState('')
  const [penerimaPic, setPenerimaPic] = useState('')
  const [kategori, setKategori] = useState<string>(KATEGORI_BARANG_OPTIONS[0])
  const [namaBarang, setNamaBarang] = useState('')
  const [jumlah, setJumlah] = useState('')
  const [satuan, setSatuan] = useState<string>('kg')
  const [kondisi, setKondisi] = useState<string>(KONDISI_BARANG_OPTIONS[0])
  const [catatan, setCatatan] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!record) return
    setTanggalTerima(record.tanggal_terima || '')
    setWaktuTerima(record.waktu_terima || '00:00')
    setSupplier(record.supplier || '')
    setPenerimaPic(record.penerima_pic || '')
    setKategori(record.kategori || KATEGORI_BARANG_OPTIONS[0])
    setNamaBarang(record.nama_barang || '')
    setJumlah(String(record.jumlah ?? ''))
    setSatuan(record.satuan || 'kg')
    setKondisi(record.kondisi || KONDISI_BARANG_OPTIONS[0])
    setCatatan(record.catatan || '')
    setIsSaving(false)
  }, [record])

  if (!record) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!namaBarang.trim() || !supplier.trim() || !penerimaPic.trim()) return
    const qty = parseFloat(jumlah)
    if (Number.isNaN(qty) || qty <= 0) return

    setIsSaving(true)
    try {
      await onSave(record, {
        tanggal_terima: tanggalTerima,
        waktu_terima: waktuTerima,
        supplier: supplier.trim(),
        penerima_pic: penerimaPic.trim(),
        kategori,
        nama_barang: namaBarang.trim().toUpperCase(),
        jumlah: qty,
        satuan,
        kondisi,
        catatan: catatan.trim()
      })
      onClose()
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      onClick={() => {
        if (!isSaving) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Edit Data Penerimaan Barang"
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Edit Item Penerimaan Barang
            </h3>
            <p className="text-[11px] font-mono text-slate-500">
              Kode: {record.kode_transaksi}
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-4 space-y-3 text-xs flex-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Tanggal Terima *
                </label>
                <input
                  type="date"
                  required
                  value={tanggalTerima}
                  onChange={(e) => setTanggalTerima(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jam Terima *
                </label>
                <input
                  type="time"
                  required
                  value={waktuTerima}
                  onChange={(e) => setWaktuTerima(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Supplier / Pemasok *
                </label>
                <input
                  type="text"
                  required
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Petugas Penerima / PIC *
                </label>
                <input
                  type="text"
                  required
                  value={penerimaPic}
                  onChange={(e) => setPenerimaPic(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Kategori *
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium"
              >
                {KATEGORI_BARANG_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Barang / Bahan *
              </label>
              <input
                type="text"
                required
                value={namaBarang}
                onChange={(e) => setNamaBarang(e.target.value.toUpperCase())}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold uppercase"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jumlah *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  inputMode="decimal"
                  value={jumlah}
                  onChange={(e) => setJumlah(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Satuan *
                </label>
                <select
                  value={satuan}
                  onChange={(e) => setSatuan(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-slate-900"
                >
                  {SATUAN_BARANG_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kondisi *
                </label>
                <select
                  value={kondisi}
                  onChange={(e) => setKondisi(e.target.value)}
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-900"
                >
                  {KONDISI_BARANG_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Catatan (Opsional)
              </label>
              <textarea
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan kualitas, suhu, atau pengemasan..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900"
              />
            </div>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 bg-white flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
