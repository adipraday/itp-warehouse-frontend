import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DataTable } from '../../../components/DataTable'
import type { DataTableColumn } from '../../../components/DataTable'
import { Pagination } from '../../../components/Pagination'
import { ErrorState } from '../../../components/ErrorState'
import { FilterBar } from '../../../components/FilterBar'
import { Modal } from '../../../components/Modal'
import { SelectField, TextField } from '../../../components/FormField'
import { listCompanySubscriptions, listPlans, listSubscriptionInvoices } from '../../../api/subscriptions'
import { useI18n } from '../../../i18n/useI18n'
import { tk } from '../../../i18n/i18n'
import { formatTimestamp } from '../../../utils/date'
import { formatRupiah } from '../../../utils/money'
import type {
  CompanySubscription,
  SubscriptionInvoiceStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../../../types/subscription'
import { SubscriptionStateBadge } from '../SubscriptionStateBadge'
import { CYCLE_LABELS, FEATURE_LABELS, RESOURCE_LABELS, RESOURCE_ORDER, formatLimit } from '../subscriptionLabels'
import { CompanySubscriptionModal } from './CompanySubscriptionModal'
import { InvoicesTable } from './InvoicesTable'
import { PlanFormModal } from './PlanFormModal'

type Tab = 'subscriptions' | 'invoices' | 'plans'

function SubscriptionsTab({ onOpenCompany }: { onOpenCompany: (companyId: number) => void }) {
  const { t } = useI18n()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<SubscriptionStatus | ''>('')
  const [planId, setPlanId] = useState('')
  const [openCompanyForm, setOpenCompanyForm] = useState(false)
  const [companyIdInput, setCompanyIdInput] = useState('')

  const plansQuery = useQuery({ queryKey: ['subscription', 'plans', 'all'], queryFn: () => listPlans(true) })
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['subscription', 'admin', 'list', status, planId, page],
    queryFn: () => listCompanySubscriptions({ page, status: status || undefined, plan_id: planId ? Number(planId) : undefined }),
  })

  const columns: DataTableColumn<CompanySubscription>[] = [
    {
      key: 'company',
      header: t('Company'),
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.company_name ?? t('Company #{id}', { id: row.company_id })}</div>
          {row.company_name && <div className="text-xs text-slate-500">#{row.company_id}</div>}
        </div>
      ),
    },
    { key: 'plan', header: t('Paket'), render: (row) => `${row.plan?.name ?? '-'} · ${t(CYCLE_LABELS[row.billing_cycle])}` },
    { key: 'state', header: t('Status'), render: (row) => <SubscriptionStateBadge state={row.state} /> },
    { key: 'end', header: t('Berlaku sampai'), render: (row) => formatTimestamp(row.current_period_end) },
    {
      key: 'days',
      header: t('Sisa hari'),
      render: (row) => (
        <span className={`font-mono ${row.days_remaining < 0 ? 'text-red-600' : row.days_remaining <= 7 ? 'text-amber-600' : ''}`}>
          {row.days_remaining}
        </span>
      ),
    },
  ]

  function handleOpenCompany(e: FormEvent) {
    e.preventDefault()
    const id = Number(companyIdInput)
    if (Number.isInteger(id) && id > 0) {
      setOpenCompanyForm(false)
      setCompanyIdInput('')
      onOpenCompany(id)
    }
  }

  return (
    <div>
      <FilterBar>
        <div className="w-44">
          <SelectField
            label={t('Status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as SubscriptionStatus | '')
              setPage(1)
            }}
          >
            <option value="">{t('Semua')}</option>
            <option value="TRIAL">TRIAL</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="CANCELLED">CANCELLED</option>
          </SelectField>
        </div>
        <div className="w-44">
          <SelectField
            label={t('Paket')}
            value={planId}
            onChange={(e) => {
              setPlanId(e.target.value)
              setPage(1)
            }}
          >
            <option value="">{t('Semua')}</option>
            {(plansQuery.data?.data ?? []).map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="ml-auto pb-0.5">
          <button
            type="button"
            onClick={() => setOpenCompanyForm(true)}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {t('Buka company…')}
          </button>
        </div>
      </FilterBar>
      <p className="mt-2 text-xs text-slate-500">
        {t('Diurutkan dari yang paling cepat berakhir. Status ACTIVE yang sudah lewat periodenya tampil sebagai Masa tenggang / Berakhir.')}
      </p>

      <div className="mt-4">
        {isError ? (
          <ErrorState error={error} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={data?.data ?? []}
              getRowKey={(row) => row.company_id}
              loading={isLoading}
              emptyMessage={t('Belum ada company yang berlangganan.')}
              onRowClick={(row) => onOpenCompany(row.company_id)}
            />
            {data?.meta && <Pagination meta={data.meta} onPageChange={setPage} />}
          </>
        )}
      </div>

      <Modal open={openCompanyForm} onClose={() => setOpenCompanyForm(false)} title={t('Buka Company')}>
        <form onSubmit={handleOpenCompany} className="space-y-4">
          <p className="text-sm text-slate-600">
            {t('Masukkan ID company dari auth-backend. Company yang belum punya langganan otomatis mendapat trial saat dibuka; setelah itu paketnya bisa diubah.')}
          </p>
          <TextField
            label={t('ID company')}
            type="number"
            min={1}
            step="1"
            required
            autoFocus
            value={companyIdInput}
            onChange={(e) => setCompanyIdInput(e.target.value)}
          />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setOpenCompanyForm(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('Batal')}
            </button>
            <button type="submit" className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              {t('Buka')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

function InvoicesTab({ onOpenCompany }: { onOpenCompany: (companyId: number) => void }) {
  const { t } = useI18n()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<SubscriptionInvoiceStatus | ''>('PENDING')

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['subscription', 'admin', 'invoices', { status, page }],
    queryFn: () => listSubscriptionInvoices({ page, status: status || undefined }),
  })
  // Nama company untuk kolom tagihan — diambil dari daftar langganan (satu halaman besar cukup).
  const namesQuery = useQuery({
    queryKey: ['subscription', 'admin', 'list', 'names'],
    queryFn: () => listCompanySubscriptions({ page: 1 }),
  })
  const companyNames = new Map((namesQuery.data?.data ?? []).map((row) => [row.company_id, row.company_name]))

  return (
    <div>
      <FilterBar>
        <div className="w-48">
          <SelectField
            label={t('Status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as SubscriptionInvoiceStatus | '')
              setPage(1)
            }}
          >
            <option value="PENDING">{t('Menunggu pembayaran')}</option>
            <option value="PAID">PAID</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="">{t('Semua')}</option>
          </SelectField>
        </div>
      </FilterBar>
      <div className="mt-4">
        {isError ? (
          <ErrorState error={error} />
        ) : (
          <>
            <InvoicesTable
              invoices={data?.data ?? []}
              loading={isLoading}
              showCompany
              companyNames={companyNames}
              onCompanyClick={onOpenCompany}
            />
            {data?.meta && <Pagination meta={data.meta} onPageChange={setPage} />}
          </>
        )}
      </div>
    </div>
  )
}

function PlansTab() {
  const { t } = useI18n()
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['subscription', 'plans', 'all'],
    queryFn: () => listPlans(true),
  })

  const columns: DataTableColumn<SubscriptionPlan>[] = [
    {
      key: 'name',
      header: t('Paket'),
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">
            {row.name} {!row.is_active && <span className="text-xs font-normal text-slate-400">({t('nonaktif')})</span>}
          </div>
          <div className="font-mono text-xs text-slate-500">{row.code}</div>
        </div>
      ),
    },
    {
      key: 'price',
      header: t('Harga'),
      render: (row) => (
        <div className="font-mono text-xs">
          <div>
            {formatRupiah(row.price_monthly)} / {t('bulan')}
          </div>
          {row.price_yearly != null && (
            <div className="text-slate-500">
              {formatRupiah(row.price_yearly)} / {t('tahun')}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'limits',
      header: t('Kuota'),
      render: (row) => (
        <div className="text-xs text-slate-600">
          {RESOURCE_ORDER.map((r) => (
            <div key={r}>
              {t(RESOURCE_LABELS[r])}: <span className="font-medium">{formatLimit(row.limits[r], '∞')}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'features',
      header: t('Fitur tambahan'),
      render: (row) =>
        row.features.length === 0 ? (
          <span className="text-xs text-slate-400">-</span>
        ) : (
          <ul className="text-xs text-slate-600">
            {row.features.map((f) => (
              <li key={f}>{t(FEATURE_LABELS[f])}</li>
            ))}
          </ul>
        ),
    },
  ]

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{t('Perubahan harga berlaku untuk tagihan berikutnya; tagihan yang sudah dibuat tidak berubah.')}</p>
        <button
          type="button"
          onClick={() => {
            setEditing(null)
            setFormOpen(true)
          }}
          className="shrink-0 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          {t('+ Paket Baru')}
        </button>
      </div>
      {isError ? (
        <ErrorState error={error} />
      ) : (
        <DataTable
          columns={columns}
          data={data?.data ?? []}
          getRowKey={(row) => row.id}
          loading={isLoading}
          onRowClick={(row) => {
            setEditing(row)
            setFormOpen(true)
          }}
        />
      )}
      <PlanFormModal open={formOpen} plan={editing} onClose={() => setFormOpen(false)} />
    </div>
  )
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'subscriptions', label: tk('Langganan') },
  { key: 'invoices', label: tk('Tagihan') },
  { key: 'plans', label: tk('Paket & Harga') },
]

/** Back-office penagihan semua company — super-admin. Tab & company terbuka disimpan di URL. */
export default function SubscriptionAdminPage() {
  const { t } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = (TABS.find((x) => x.key === searchParams.get('tab'))?.key ?? 'subscriptions') as Tab
  const companyId = Number(searchParams.get('company')) || null

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(changes)) {
      if (value == null) next.delete(key)
      else next.set(key, value)
    }
    setSearchParams(next, { replace: true })
  }

  const openCompany = (id: number) => update({ company: String(id) })

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-slate-900">{t('Langganan Pelanggan')}</h1>

      <div className="mb-6 flex gap-1 border-b border-slate-200" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => update({ tab: item.key === 'subscriptions' ? null : item.key })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              tab === item.key ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t(item.label)}
          </button>
        ))}
      </div>

      {tab === 'subscriptions' && <SubscriptionsTab onOpenCompany={openCompany} />}
      {tab === 'invoices' && <InvoicesTab onOpenCompany={openCompany} />}
      {tab === 'plans' && <PlansTab />}

      <CompanySubscriptionModal companyId={companyId} onClose={() => update({ company: null })} />
    </div>
  )
}
