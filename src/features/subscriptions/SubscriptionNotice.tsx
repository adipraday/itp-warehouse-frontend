import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../components/Modal'
import { ERROR_MESSAGES } from '../../api/errors'
import { SUBSCRIPTION_REQUIRED_EVENT } from '../../api/subscriptionEvents'
import type { SubscriptionRequiredDetail } from '../../api/subscriptionEvents'
import { usePermissions } from '../../auth/permissions'
import { useI18n } from '../../i18n/useI18n'
import { formatTimestamp } from '../../utils/date'
import { useMySubscription } from './useMySubscription'

const REMIND_DAYS = 7

type Tone = 'info' | 'warn' | 'danger'

const TONE_CLASS: Record<Tone, string> = {
  info: 'border-blue-200 bg-blue-50 text-blue-800',
  warn: 'border-amber-200 bg-amber-50 text-amber-800',
  danger: 'border-red-200 bg-red-50 text-red-800',
}

/**
 * Pita status langganan di atas setiap halaman. Mode baca-saja (EXPIRED/CANCELLED) dan masa
 * tenggang ditampilkan ke semua role, karena itulah sebab simpan data gagal. Hitung mundur trial dan
 * pengingat perpanjangan hanya untuk yang mengurus langganan (owner/admin-bu).
 */
export function SubscriptionBanner() {
  const { t } = useI18n()
  const { canViewSubscription } = usePermissions()
  const { data } = useMySubscription()
  const subscription = data?.data
  if (!subscription) return null

  const manager = canViewSubscription()
  const days = subscription.days_remaining
  const end = formatTimestamp(subscription.current_period_end)
  let tone: Tone
  let message: string
  let action: string | null = null

  switch (subscription.state) {
    case 'EXPIRED':
    case 'CANCELLED':
      tone = 'danger'
      message =
        subscription.state === 'EXPIRED'
          ? t('Langganan berakhir pada {date}. Aplikasi dalam mode baca saja sampai langganan diperpanjang.', { date: end })
          : t('Langganan dibatalkan. Aplikasi dalam mode baca saja.')
      action = t('Perpanjang langganan')
      break
    case 'GRACE':
      tone = 'warn'
      message = t('Langganan habis pada {date}. Masa tenggang tinggal {days} hari sebelum aplikasi menjadi baca saja.', {
        date: end,
        days: Math.max(subscription.grace_days + days, 0),
      })
      action = t('Perpanjang langganan')
      break
    case 'TRIAL':
      if (!manager) return null
      tone = 'info'
      message = t('Masa trial paket {plan} tinggal {days} hari.', { plan: subscription.plan.name, days: Math.max(days, 0) })
      action = t('Pilih paket')
      break
    default:
      if (!manager || days > REMIND_DAYS) return null
      tone = 'warn'
      message = t('Langganan paket {plan} berakhir dalam {days} hari ({date}).', {
        plan: subscription.plan.name,
        days: Math.max(days, 0),
        date: end,
      })
      action = t('Perpanjang langganan')
  }

  return (
    <div
      role="status"
      className={`mb-6 flex flex-col gap-2 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between print:hidden ${TONE_CLASS[tone]}`}
    >
      <span>
        {message}
        {!manager && (tone === 'danger' || tone === 'warn') && <> {t('Hubungi owner atau admin BU Anda.')}</>}
      </span>
      {manager && action && (
        <Link to="/subscription" className="shrink-0 font-semibold underline underline-offset-2 hover:no-underline">
          {action}
        </Link>
      )}
    </div>
  )
}

/**
 * Dialog global untuk setiap jawaban 402 dari backend (langganan berakhir / fitur di luar paket /
 * kuota penuh), di halaman mana pun asalnya. Dipasang sekali di Layout.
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
      // Status langganan mungkin baru saja berubah (mis. baru lewat masa tenggang) — segarkan banner.
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
    }
    window.addEventListener(SUBSCRIPTION_REQUIRED_EVENT, handle)
    return () => window.removeEventListener(SUBSCRIPTION_REQUIRED_EVENT, handle)
  }, [queryClient])

  if (!detail) return null

  const title =
    detail.code === 'SUBSCRIPTION_QUOTA_EXCEEDED'
      ? t('Kuota paket sudah penuh')
      : detail.code === 'SUBSCRIPTION_FEATURE_NOT_AVAILABLE'
        ? t('Fitur tidak termasuk paket Anda')
        : t('Langganan tidak aktif')
  const message = ERROR_MESSAGES[detail.code] ? t(ERROR_MESSAGES[detail.code]) : detail.message
  const manager = canViewSubscription()
  const close = () => setDetail(null)

  return (
    <Modal open onClose={close} title={title}>
      <p className="text-sm text-slate-600">{message}</p>
      {!manager && <p className="mt-3 text-sm text-slate-600">{t('Hubungi owner atau admin BU Anda untuk upgrade atau perpanjangan.')}</p>}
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
