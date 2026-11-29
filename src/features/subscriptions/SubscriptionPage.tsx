import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DataTable } from '../../components/DataTable'
import type { DataTableColumn } from '../../components/DataTable'
import { Pagination } from '../../components/Pagination'
import { ErrorState } from '../../components/ErrorState'
import { StatusBadge } from '../../components/StatusBadge'
import { listMySubscriptionInvoices, listPlans } from '../../api/subscriptions'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '../../config/company'
import { useI18n } from '../../i18n/useI18n'
import { formatDate, formatTimestamp } from '../../utils/date'
import { formatRupiah } from '../../utils/money'
import type { BillingCycle, CompanySubscription, SubscriptionInvoice, SubscriptionPlan } from '../../types/subscription'
import { CycleToggle, PlanCards } from './PlanCards'
import { SubscriptionStateBadge } from './SubscriptionStateBadge'
import { UsageBars } from './UsageBars'
import { useMySubscription } from './useMySubscription'
import { CYCLE_LABELS } from './subscriptionLabels'

// Pembayaran masih manual (backend docs/subscriptions.md §1): pelanggan menghubungi tim kami, tim
// membuat tagihan, lalu mengaktifkannya setelah transfer diterima. Tombol di halaman ini menyiapkan
// email ke support berisi paket, siklus, dan nomor company supaya tim tidak perlu bertanya lagi.
function requestMailto(subscription: CompanySubscription, plan: SubscriptionPlan, cycle: BillingCycle, label: string) {
  const subject = `[Warkas] ${label}: ${plan.name} (${cycle === 'YEARLY' ? 'Tahunan' : 'Bulanan'})`
  const body = [
    `Company ID: ${subscription.company_id}${subscription.company_name ? ` (${subscription.company_name})` : ''}`,
    `Paket saat ini: ${subscription.plan.name} — ${subscription.state}`,
    `Paket yang diminta: ${plan.name} (${plan.code}), ${cycle === 'YEARLY' ? 'tahunan' : 'bulanan'}`,
  ].join('\n')
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export default function SubscriptionPage() {
  const { t } = useI18n()
  const [cycle, setCycle] = useState<BillingCycle>('MONTHLY')
  const [invoicePage, setInvoicePage] = useState(1)

  const subscriptionQuery = useMySubscription()
  const plansQuery = useQuery({ queryKey: ['subscription', 'plans'], queryFn: () => listPlans() })
  const invoicesQuery = useQuery({
    queryKey: ['subscription', 'my-invoices', invoicePage],
    queryFn: () => listMySubscriptionInvoices({ page: invoicePage }),
  })

  const subscription = subscriptionQuery.data?.data
  const plans = plansQuery.data?.data ?? []

  const invoiceColumns: DataTableColumn<SubscriptionInvoice>[] = [
    { key: 'number', header: t('No. Tagihan'), render: (row) => <span className="whitespace-nowrap font-mono text-xs">{row.invoice_number ?? '-'}</span> },
    { key: 'plan', header: t('Paket'), render: (row) => `${row.plan_name} · ${t(CYCLE_LABELS[row.billing_cycle])}` },
    { key: 'amount', header: t('Jumlah'), render: (row) => <span className="font-mono">{formatRupiah(row.amount)}</span> },
    { key: 'status', header: t('Status'), render: (row) => <StatusBadge status={row.status} /> },
    { key: 'due', header: t('Jatuh tempo'), render: (row) => formatDate(row.due_date) },
    {
      key: 'period',
      header: t('Periode'),
      render: (row) => (row.period_start ? `${formatTimestamp(row.period_start)} – ${formatTimestamp(row.period_end)}` : '-'),
    },
  ]

  if (subscriptionQuery.isError) {
    return (
      <div>
        <h1 className="mb-6 text-xl font-semibold text-slate-900">{t('Langganan')}</h1>
        <ErrorState error={subscriptionQuery.error} />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-semibold text-slate-900">{t('Langganan')}</h1>

      <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        {!subscription ? (
          <p className="text-sm text-slate-500">{t('Memuat...')}</p>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t('Paket saat ini')}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="text-2xl font-semibold text-slate-900">{subscription.plan.name}</span>
                <SubscriptionStateBadge state={subscription.state} />
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('Siklus tagihan')}</dt>
                  <dd className="font-medium text-slate-900">{t(CYCLE_LABELS[subscription.billing_cycle])}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('Berlaku sampai')}</dt>
                  <dd className="font-medium text-slate-900">{formatTimestamp(subscription.current_period_end)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">{t('Sisa hari')}</dt>
                  <dd className={`font-medium ${subscription.days_remaining <= 7 ? 'text-amber-600' : 'text-slate-900'}`}>
                    {subscription.days_remaining >= 0
                      ? t('{days} hari', { days: subscription.days_remaining })
                      : t('Lewat {days} hari', { days: -subscription.days_remaining })}
                  </dd>
                </div>
              </dl>
              {!subscription.writable && (
                <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
                  {t('Aplikasi dalam mode baca saja. Semua data tetap bisa dilihat dan di-export; perubahan baru bisa disimpan lagi setelah langganan diperpanjang.')}
                </p>
              )}
            </div>
            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">{t('Pemakaian')}</p>
              {subscription.usage && <UsageBars usage={subscription.usage} />}
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('Pilihan paket')}</h2>
            <p className="text-sm text-slate-500">{t('Bayar tahunan, gratis 2 bulan.')}</p>
          </div>
          <CycleToggle value={cycle} onChange={setCycle} />
        </div>
        {plansQuery.isError ? (
          <ErrorState error={plansQuery.error} />
        ) : (
          <PlanCards
            plans={plans}
            cycle={cycle}
            currentPlanId={subscription?.plan.id}
            renderAction={(plan) => {
              if (!subscription) return null
              const isCurrent = plan.id === subscription.plan.id
              const label = isCurrent ? t('Perpanjang') : t('Pilih paket ini')
              const unavailable = cycle === 'YEARLY' && plan.price_yearly == null
              return (
                <a
                  href={unavailable ? undefined : requestMailto(subscription, plan, cycle, isCurrent ? 'Perpanjang' : 'Upgrade')}
                  aria-disabled={unavailable}
                  className={`block rounded-md px-4 py-2 text-center text-sm font-medium ${
                    unavailable
                      ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                      : isCurrent
                        ? 'border border-blue-600 text-blue-700 hover:bg-blue-50'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {label}
                </a>
              )
            }}
          />
        )}
        <p className="mt-4 text-sm text-slate-500">
          {t('Pembayaran saat ini melalui transfer. Tim kami akan mengirim tagihan dan mengaktifkan paket setelah pembayaran diterima. Butuh bantuan? {email} · {phone}', {
            email: SUPPORT_EMAIL,
            phone: SUPPORT_PHONE,
          })}
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-base font-semibold text-slate-900">{t('Riwayat tagihan')}</h2>
        {invoicesQuery.isError ? (
          <ErrorState error={invoicesQuery.error} />
        ) : (
          <>
            <DataTable
              columns={invoiceColumns}
              data={invoicesQuery.data?.data ?? []}
              getRowKey={(row) => row.id}
              loading={invoicesQuery.isLoading}
              emptyMessage={t('Belum ada tagihan langganan.')}
            />
            {invoicesQuery.data?.meta && <Pagination meta={invoicesQuery.data.meta} onPageChange={setInvoicePage} />}
          </>
        )}
      </section>
    </div>
  )
}
