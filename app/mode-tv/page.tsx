"use client"

import React from 'react'
import { useRouter } from 'next/navigation'
import KioskModeDisplay from '@/components/KioskModeDisplay'

export const dynamic = 'force-dynamic'

export default function ModeTvPage() {
  const router = useRouter()

  const handleClose = () => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    router.replace('/')
  }

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-slate-100 z-50">
      <KioskModeDisplay
        isOpen={true}
        onClose={handleClose}
      />
    </div>
  )
}
