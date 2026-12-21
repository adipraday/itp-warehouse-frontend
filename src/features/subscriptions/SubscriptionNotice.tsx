import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../components/Modal'
import { SUBSCRIPTION_REQUIRED_EVENT } from '../../api/subscriptionEvents'
import type { SubscriptionRequiredDetail } from '../../api/subscriptionEvents'
import { usePermissions } from '../../auth/permissions'
import { useI18n } from '../../i18n/useI18n'

/**
 * Dialog global untuk setiap jawaban 402 dari backend (fitur di luar paket / kuota penuh / trial habis), di halaman
 * mana pun asalnya. Dipasang sekali di Layout. Telat bayar tidak lewat sini: billing menonaktifkan
 * company di auth, sehingga user tidak bisa login sampai tagihan dibayar.
 */
export function SubscriptionRequiredDialog() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { canViewSubscription } = usePermissions()
  const [detail, setDetail] = useState<SubscriptionRequiredDetail | null>(null)

  useEffect(() => {
    function handle(event: Event) {
      setDetail((event as CustomEvent<SubscriptionRequiredDetail>).detail)
      // Pemakaian baru saja menyentuh batas — segarkan halaman Paket kalau sedang terbuka.
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
    }
    window.addEventListener(SUBSCRIPTION_REQUIRED_EVENT, handle)
    return () => window.removeEventListener(SUBSCRIPTION_REQUIRED_EVENT, handle)
  }, [queryClient])

  if (!detail) return null

  const title =
    detail.code === 'SUBSCRIPTION_TRIAL_EXPIRED'
      ? t('Masa coba sudah berakhir')
      : detail.code === 'SUBSCRIPTION_QUOTA_EXCEEDED'
        ? t('Kuota paket sudah penuh')
        : t('Fitur tidak termasuk paket Anda')
  const manager = canViewSubscription()
  const close = () => setDetail(null)

  return (
    <Modal open onClose={close} title={title}>
      <p className="text-sm text-slate-600">{detail.message}</p>
      {!manager && <p className="mt-3 text-sm text-slate-600">{t('Hubungi owner atau admin BU Anda untuk upgrade paket.')}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          onClick={close}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {t('Tutup')}
        </button>
        {manager && (
          <button
            type="button"
            onClick={() => {
              close()
              navigate('/subscription')
            }}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {t('Lihat paket')}
          </button>
        )}
      </div>
    </Modal>
  )
}
