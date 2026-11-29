import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { useI18n } from '../i18n/useI18n'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** Lebar dialog; bawaan 'md'. 'lg' untuk form/detail yang lebih lebar. */
  size?: 'md' | 'lg'
}

export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  const { t } = useI18n()
  useEffect(() => {
    if (!open) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  // Portal ke `document.body` — bukan cuma kosmetik. `ItemPicker` (Fase 17) sekarang bisa muncul
  // di dalam `<form>` transaksi (Inbound/Sales/dst.), dan modal ini juga punya `<form>` sendiri di
  // dalamnya (mis. `ItemFormModal`). Tanpa portal, DOM-nya jadi `<form><form>...` yang tidak valid
  // di HTML — browser otomatis "membetulkan" nesting itu, bikin tombol submit modal nggak lagi
  // kepasang ke form yang benar. Portal keluarin modal dari subtree form manapun sepenuhnya.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <button
        className="absolute inset-0 cursor-default"
        aria-label={t('Tutup modal')}
        onClick={onClose}
      />
      <div
        className={`relative max-h-[90vh] w-full overflow-y-auto rounded-lg bg-white p-6 shadow-xl ${size === 'lg' ? 'max-w-2xl' : 'max-w-md'}`}
      >
        {title && <h2 className="text-base font-semibold text-slate-900">{t(title)}</h2>}
        <div className={title ? 'mt-4' : ''}>{children}</div>
      </div>
    </div>,
    document.body,
  )
}
