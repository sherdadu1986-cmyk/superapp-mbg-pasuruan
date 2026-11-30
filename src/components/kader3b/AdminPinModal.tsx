'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Lock, X, AlertCircle, ShieldCheck } from 'lucide-react'

interface AdminPinModalProps {
  isOpen: boolean
  onClose: () => void
  onVerified: () => void
}

const ADMIN_PIN = '1922'

export default function AdminPinModal({ isOpen, onClose, onVerified }: AdminPinModalProps) {
  const [pin, setPin] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    setPin('')
    setErrorMsg('')
    const t = setTimeout(() => inputRef.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [isOpen])

  if (!isOpen) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.trim() === ADMIN_PIN) {
      setErrorMsg('')
      onVerified()
    } else {
      setErrorMsg('PIN Admin salah!')
      setPin('')
      inputRef.current?.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Verifikasi PIN Admin 3B Semua"
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Lock size={17} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Akses Mode Admin (3B Semua)</h3>
              <p className="text-[11px] text-slate-500">Masukkan 4 digit PIN Admin</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              PIN Admin (4 Digit)
            </label>
            <input
              ref={inputRef}
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                if (errorMsg) setErrorMsg('')
              }}
              placeholder="••••"
              className={`w-full h-12 px-4 rounded-xl border text-center text-xl font-mono font-bold tracking-[0.5em] transition focus:outline-none focus:ring-2 ${
                errorMsg
                  ? 'border-rose-500 bg-rose-50/40 text-rose-900 focus:border-rose-600 focus:ring-rose-500/20'
                  : 'border-slate-300 bg-white text-slate-900 focus:border-slate-900 focus:ring-slate-900/15'
              }`}
            />
            {errorMsg && (
              <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5 pt-1">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={pin.length !== 4}
              className="h-10 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <ShieldCheck size={15} />
              <span>Buka Akses</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
