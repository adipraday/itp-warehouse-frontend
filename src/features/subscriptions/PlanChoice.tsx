import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getErrorMessage } from '../../api/errors'
import { choosePlan, getPlanChoice } from '../../api/subscriptions'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { usePermissions } from '../../auth/permissions'
import { useI18n } from '../../i18n/useI18n'
import type { PlanOption, QuotaResource } from '../../types/subscription'
import { formatDate } from '../../utils/date'
import { formatNumber, formatRupiah } from '../../utils/money'
import { ALL_FEATURES, FEATURE_LABELS, RESOURCE_LABELS, RESOURCE_ORDER } from './subscriptionLabels'
import { MY_SUBSCRIPTION_KEY } from './useMySubscription'

const PLAN_CHOICE_KEY = ['subscription', 'plans'] as const

function limitOf(plan: PlanOption, resource: QuotaResource): number | null {
  const limit = plan.entitlements?.[`max_${resource}`]
  return typeof limit === 'number' ? limit : null
}

/** Trial: pilih paket dan bayar tagihannya. Pelanggan berjalan: tagihan otomatis yang belum dibayar. */
export function PlanChoice({ onTrial, trialExpired }: { onTrial: boolean; trialExpired: boolean }) {
  const { t } = useI18n()
  const { role } = usePermissions()
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<PlanOption | null>(null)
  // Dibaca ulang tiap kali kembali ke tab ini: pembayaran terjadi di halaman lain.
  const { data, error, isError } = useQuery({ queryKey: PLAN_CHOICE_KEY, queryFn: getPlanChoice, retry: false, staleTime: 0, refetchOnWindowFocus: 'always' })
  const choice = data?.data ?? null

  // Tagihannya baru saja lunas: segarkan status paket (dan banner trial) juga.
  const justPaid = onTrial && choice?.can_choose === false
  useEffect(() => {
    if (justPaid) void queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY })
  }, [justPaid, queryClient])

  const choose = useMutation({
    mutationFn: (plan: PlanOption) => choosePlan(plan.id),
    onSuccess: (updated) => queryClient.setQueryData(PLAN_CHOICE_KEY, updated),
    onSettled: () => setPicked(null),
  })

  if (isError) return <ErrorState error={error} />
  if (!choice) return null
  const invoice = choice.invoice?.status === 'issued' ? choice.invoice : null
  if (!choice.can_choose && !invoice) return null

  return (
    <>
      {invoice && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-blue-200 bg-blue-50 p-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t('Tagihan {number}', { number: invoice.number })}</h2>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{formatRupiah(invoice.balance)}</p>
            <p className="mt-1 text-sm text-slate-600">
              {t('Periode {start} – {end}. Bayar sampai {due}.', {
                start: formatDate(invoice.period_start),
                end: formatDate(invoice.period_end),
                due: formatDate(invoice.due_date),
              })}
            </p>
            {invoice.is_offer && (
              <p className="mt-1 text-sm text-slate-600">{t('Kalau tidak dibayar, tagihan ini batal otomatis tanpa denda.')}</p>
            )}
          </div>
          {invoice.pay_url && (
            <a
              href={invoice.pay_url}
              target="_blank"
              rel="noreferrer"
              className="rounded-md bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {t('Bayar sekarang')}
            </a>
          )}
        </section>
      )}

      {choice.can_choose && choice.plans.length > 0 && (
        <section>
          <h2 className="text-base font-semibold text-slate-900">{t('Pilih paket untuk melanjutkan')}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {trialExpired
              ? t('Tagihan langsung dibuat dan dikirim ke e-mail Anda. Begitu lunas, Anda bisa mencatat lagi.')
              : t('Tagihan langsung dibuat dan dikirim ke e-mail Anda. Periodenya baru dimulai setelah masa coba berakhir, jadi memilih lebih awal tidak mengurangi masa coba.')}
          </p>
          {choose.isError && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {getErrorMessage(choose.error)}
            </p>
          )}
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {choice.plans.map((plan) => {
              const selected = !!invoice?.is_offer && plan.id === choice.selected_plan_id
              const tooSmall = plan.over_limits.length > 0
              const included = Array.isArray(plan.entitlements?.features) ? (plan.entitlements.features as string[]) : plan.entitlements ? [] : ALL_FEATURES
              return (
                <li key={plan.id} className={`flex flex-col rounded-lg border bg-white p-5 shadow-sm ${selected ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'}`}>
                  <h3 className="font-semibold text-slate-900">{plan.name}</h3>
                  <p className="mt-2 text-xl font-semibold text-slate-900">
                    {formatRupiah(plan.base_price)}
                    <span className="text-sm font-normal text-slate-500"> {t('/ bulan')}</span>
                  </p>
                  {plan.tax_amount > 0 && (
                    <p className="text-xs text-slate-500">{t('{total} termasuk PPN', { total: formatRupiah(plan.total) })}</p>
                  )}
                  <ul className="mt-4 flex-1 space-y-1 text-sm text-slate-600">
                    {RESOURCE_ORDER.map((resource) => {
                      const limit = limitOf(plan, resource)
                      return (
                        <li key={resource} className="flex justify-between gap-2">
                          <span>{t(RESOURCE_LABELS[resource])}</span>
                          <span className="font-medium text-slate-900">{limit == null ? t('Tak terbatas') : formatNumber(limit)}</span>
                        </li>
                      )
                    })}
                    {ALL_FEATURES.filter((feature) => included.includes(feature)).map((feature) => (
                      <li key={feature} className="pt-1">+ {t(FEATURE_LABELS[feature])}</li>
                    ))}
                  </ul>
                  {tooSmall && (
                    <p className="mt-3 text-xs text-amber-700">
                      {t('Tidak cukup untuk pemakaian Anda:')}{' '}
                      {plan.over_limits.map((over) => `${t(RESOURCE_LABELS[over.resource])} ${formatNumber(over.used)}/${formatNumber(over.limit)}`).join(', ')}
                    </p>
                  )}
                  {role === 'admin-bu' && (
                    <button
                      type="button"
                      disabled={selected || tooSmall || choose.isPending}
                      onClick={() => setPicked(plan)}
                      className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
                    >
                      {selected ? t('Dipilih') : t('Pilih {plan}', { plan: plan.name })}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {role !== 'admin-bu' && <p className="mt-3 text-sm text-slate-500">{t('Paket dipilih oleh admin BU.')}</p>}
        </section>
      )}

      <ConfirmDialog
        open={!!picked}
        title={t('Pilih paket {plan}?', { plan: picked?.name ?? '' })}
        description={t('Tagihan {total} dibuat dan dikirim ke e-mail Anda. Paket masih bisa diganti sebelum dibayar.', { total: formatRupiah(picked?.total ?? 0) })}
        confirmLabel={t('Buat tagihan')}
        loading={choose.isPending}
        onConfirm={() => picked && choose.mutate(picked)}
        onCancel={() => setPicked(null)}
      />
    </>
  )
}
