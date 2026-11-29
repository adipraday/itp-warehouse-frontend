import { useI18n } from '../../i18n/useI18n'
import type { SubscriptionState } from '../../types/subscription'
import { STATE_LABELS, STATE_STYLES } from './subscriptionLabels'

export function SubscriptionStateBadge({ state }: { state: SubscriptionState }) {
  const { t } = useI18n()
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATE_STYLES[state]}`}>
      {t(STATE_LABELS[state])}
    </span>
  )
}
