import { Link } from 'react-router-dom'
import { usePermissions } from '../../auth/permissions'
import { useI18n } from '../../i18n/useI18n'
import { useMySubscription } from './useMySubscription'

/**
 * Sisa masa coba, untuk yang memutuskan paket (owner, admin-bu). Setelah habis, semua peran
 * melihatnya: menyimpan apa pun akan ditolak dan kasir perlu tahu sebabnya.
 */
export function TrialBanner() {
  const { t } = useI18n()
  const { canViewSubscription } = usePermissions()
  const { data } = useMySubscription()
  const subscription = data?.data.subscription
  const manager = canViewSubscription()

  if (subscription?.status !== 'trial') return null
  const expired = subscription.access === 'read_only'
  if (!expired && !manager) return null

  const days = subscription.trial_days_left ?? 0
  const message = expired
    ? t('Masa coba sudah berakhir. Data Anda tetap tersimpan, tetapi tidak bisa menambah atau mengubah apa pun.')
    : days < 1
      ? t('Hari ini hari terakhir masa coba Anda.')
      : t('Sisa masa coba: {days} hari.', { days })
  const tone = expired ? 'bg-red-50 text-red-800' : days <= 3 ? 'bg-amber-50 text-amber-800' : 'bg-blue-50 text-blue-800'

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-6 py-2 text-center text-sm print:hidden ${tone}`}
    >
      <span>{message}</span>
      {manager ? (
        <Link to="/subscription" className="font-semibold underline">
          {t('Pilih paket')}
        </Link>
      ) : (
        <span>{t('Hubungi owner atau admin BU Anda.')}</span>
      )}
    </div>
  )
}
