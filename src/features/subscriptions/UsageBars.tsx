import { useI18n } from '../../i18n/useI18n'
import { formatNumber } from '../../utils/money'
import type { QuotaResource, UsageEntry } from '../../types/subscription'
import { RESOURCE_LABELS, RESOURCE_ORDER } from './subscriptionLabels'

/** Pemakaian vs kuota paket per sumber daya. Tanpa batas = tidak ada bar, hanya angka. */
export function UsageBars({ usage }: { usage: Record<QuotaResource, UsageEntry> }) {
  const { t } = useI18n()

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {RESOURCE_ORDER.map((resource) => {
        const { used, limit } = usage[resource]
        const ratio = limit == null || limit === 0 ? 0 : Math.min(used / limit, 1)
        const full = limit != null && used >= limit
        const near = limit != null && !full && ratio >= 0.8
        const barColor = full ? 'bg-red-500' : near ? 'bg-amber-500' : 'bg-blue-500'
        return (
          <div key={resource}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-slate-700">{t(RESOURCE_LABELS[resource])}</span>
              <span className={`font-mono ${full ? 'text-red-600' : 'text-slate-600'}`}>
                {formatNumber(used)} / {limit == null ? t('Tak terbatas') : formatNumber(limit)}
              </span>
            </div>
            {limit != null && (
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={limit}
                aria-valuenow={used}
                aria-label={t(RESOURCE_LABELS[resource])}
              >
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.max(ratio * 100, used > 0 ? 2 : 0)}%` }} />
              </div>
            )}
            {full && <p className="mt-1 text-xs text-red-600">{t('Kuota penuh — upgrade paket untuk menambah lagi.')}</p>}
          </div>
        )
      })}
    </div>
  )
}
