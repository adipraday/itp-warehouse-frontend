import type { ReactNode } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { formatRupiah, parseMoney } from '../../utils/money'
import type { BillingCycle, SubscriptionPlan } from '../../types/subscription'
import { ALL_FEATURES, BASE_FEATURES, FEATURE_LABELS, RESOURCE_LABELS, RESOURCE_ORDER, formatLimit } from './subscriptionLabels'

export function CycleToggle({ value, onChange }: { value: BillingCycle; onChange: (cycle: BillingCycle) => void }) {
  const { t } = useI18n()
  const option = (cycle: BillingCycle, label: string) => (
    <button
      type="button"
      onClick={() => onChange(cycle)}
      aria-pressed={value === cycle}
      className={`rounded-md px-3 py-1.5 text-sm font-medium ${
        value === cycle ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      {label}
    </button>
  )
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-1">
      {option('MONTHLY', t('Bulanan'))}
      {option('YEARLY', t('Tahunan'))}
    </div>
  )
}

function Check({ on }: { on: boolean }) {
  return on ? (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5 10h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

interface PlanCardsProps {
  plans: SubscriptionPlan[]
  cycle: BillingCycle
  currentPlanId?: number | null
  /** Tombol/aksi di bawah tiap kartu (mis. "Pilih paket"). */
  renderAction?: (plan: SubscriptionPlan) => ReactNode
}

/** Perbandingan paket berdampingan: harga per siklus, kuota, dan fitur. */
export function PlanCards({ plans, cycle, currentPlanId = null, renderAction }: PlanCardsProps) {
  const { t } = useI18n()

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {plans.map((plan) => {
        const current = plan.id === currentPlanId
        const yearly = cycle === 'YEARLY' && plan.price_yearly != null
        const price = yearly ? plan.price_yearly! : plan.price_monthly
        const saving = yearly ? parseMoney(plan.price_monthly) * 12 - parseMoney(plan.price_yearly!) : 0
        return (
          <div
            key={plan.id}
            className={`flex flex-col rounded-lg border bg-white p-5 shadow-sm ${current ? 'border-blue-500 ring-1 ring-blue-500' : 'border-slate-200'}`}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">{plan.name}</h3>
              {current && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">{t('Paket Anda')}</span>
              )}
            </div>
            {plan.description && <p className="mt-1 text-sm text-slate-500">{plan.description}</p>}

            <div className="mt-4">
              <span className="text-2xl font-semibold text-slate-900">{formatRupiah(price)}</span>
              <span className="text-sm text-slate-500"> / {yearly ? t('tahun') : t('bulan')}</span>
              {cycle === 'YEARLY' && plan.price_yearly == null && (
                <p className="mt-1 text-xs text-slate-400">{t('Paket ini hanya tersedia bulanan.')}</p>
              )}
              {saving > 0 && (
                <p className="mt-1 text-xs font-medium text-emerald-600">{t('Hemat {amount} per tahun', { amount: formatRupiah(saving) })}</p>
              )}
            </div>

            <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
              {RESOURCE_ORDER.map((resource) => (
                <li key={resource} className="flex justify-between gap-2">
                  <span className="text-slate-500">{t(RESOURCE_LABELS[resource])}</span>
                  <span className="font-medium">{formatLimit(plan.limits[resource], t('Tak terbatas'))}</span>
                </li>
              ))}
            </ul>

            <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
              {BASE_FEATURES.map((label) => (
                <li key={label} className="flex gap-2 text-slate-700">
                  <Check on />
                  {t(label)}
                </li>
              ))}
              {ALL_FEATURES.map((feature) => {
                const on = plan.features.includes(feature)
                return (
                  <li key={feature} className={`flex gap-2 ${on ? 'text-slate-700' : 'text-slate-400'}`}>
                    <Check on={on} />
                    {t(FEATURE_LABELS[feature])}
                  </li>
                )
              })}
            </ul>

            {renderAction && <div className="mt-5 pt-1">{renderAction(plan)}</div>}
          </div>
        )
      })}
    </div>
  )
}
