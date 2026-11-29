import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../../components/Modal'
import { ErrorState } from '../../../components/ErrorState'
import { SelectField, TextField, TextareaField } from '../../../components/FormField'
import { useToast } from '../../../hooks/useToast'
import { getErrorMessage } from '../../../api/errors'
import {
  createSubscriptionInvoice,
  getCompanySubscription,
  listPlans,
  listSubscriptionInvoices,
  setCompanySubscription,
} from '../../../api/subscriptions'
import { useI18n } from '../../../i18n/useI18n'
import { formatTimestamp } from '../../../utils/date'
import { formatRupiah } from '../../../utils/money'
import type { BillingCycle, CompanySubscription, SubscriptionPlan, SubscriptionStatus } from '../../../types/subscription'
import { SubscriptionStateBadge } from '../SubscriptionStateBadge'
import { UsageBars } from '../UsageBars'
import { CYCLE_LABELS } from '../subscriptionLabels'
import { dbTimestampToWibDate, wibDateToIso } from '../subscriptionDates'
import { InvoicesTable } from './InvoicesTable'

type Panel = 'none' | 'edit' | 'invoice'

const buttonSecondary =
  'rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'
const buttonPrimary = 'rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50'

// Override langsung oleh super-admin: kesepakatan di luar sistem, perpanjang trial, batalkan, dsb.
function EditSubscriptionForm({
  subscription,
  plans,
  onDone,
}: {
  subscription: CompanySubscription
  plans: SubscriptionPlan[]
  onDone: () => void
}) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [companyName, setCompanyName] = useState(subscription.company_name ?? '')
  const [planCode, setPlanCode] = useState(subscription.plan.code)
  const [status, setStatus] = useState<SubscriptionStatus>(subscription.status)
  const [cycle, setCycle] = useState(subscription.billing_cycle)
  const [endDate, setEndDate] = useState(dbTimestampToWibDate(subscription.current_period_end))
  const [notes, setNotes] = useState(subscription.notes ?? '')

  const mutation = useMutation({
    mutationFn: () =>
      setCompanySubscription(subscription.company_id, {
        company_name: companyName.trim() || null,
        plan_code: planCode,
        status,
        billing_cycle: cycle,
        current_period_end: endDate ? wibDateToIso(endDate, true) : undefined,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
      toast.show(t('Langganan diperbarui.'), 'success')
      onDone()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <TextField label={t('Nama company')} value={companyName} maxLength={150} onChange={(e) => setCompanyName(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label={t('Paket')} required value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
          {plans.map((plan) => (
            <option key={plan.id} value={plan.code}>
              {plan.name}
              {!plan.is_active ? ` (${t('nonaktif')})` : ''}
            </option>
          ))}
        </SelectField>
        <SelectField label={t('Status')} required value={status} onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}>
          <option value="TRIAL">TRIAL</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="CANCELLED">CANCELLED</option>
        </SelectField>
        <SelectField label={t('Siklus tagihan')} required value={cycle} onChange={(e) => setCycle(e.target.value as CompanySubscription['billing_cycle'])}>
          <option value="TRIAL">{t('Trial')}</option>
          <option value="MONTHLY">{t('Bulanan')}</option>
          <option value="YEARLY">{t('Tahunan')}</option>
        </SelectField>
        <TextField label={t('Berlaku sampai')} type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
      </div>
      <TextareaField label={t('Catatan')} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} disabled={mutation.isPending} className={buttonSecondary}>
          {t('Batal')}
        </button>
        <button type="submit" disabled={mutation.isPending || !endDate} className={buttonPrimary}>
          {mutation.isPending ? t('Menyimpan...') : t('Simpan')}
        </button>
      </div>
    </form>
  )
}

// Tagihan baru (PENDING). Nominal bawaan = harga paket; boleh diisi lain untuk harga khusus/diskon.
function CreateInvoiceForm({
  subscription,
  plans,
  onDone,
}: {
  subscription: CompanySubscription
  plans: SubscriptionPlan[]
  onDone: () => void
}) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const activePlans = plans.filter((plan) => plan.is_active)
  const [planCode, setPlanCode] = useState(subscription.plan.code)
  const [cycle, setCycle] = useState<BillingCycle>(subscription.billing_cycle === 'YEARLY' ? 'YEARLY' : 'MONTHLY')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')

  const plan = plans.find((p) => p.code === planCode)
  const listPrice = plan ? (cycle === 'YEARLY' ? plan.price_yearly : plan.price_monthly) : null

  const mutation = useMutation({
    mutationFn: () =>
      createSubscriptionInvoice(subscription.company_id, {
        plan_code: planCode,
        billing_cycle: cycle,
        amount: amount.trim() ? Number(amount) : undefined,
        due_date: dueDate || undefined,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
      toast.show(t('Tagihan dibuat.'), 'success')
      onDone()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label={t('Paket')} required value={planCode} onChange={(e) => setPlanCode(e.target.value)}>
          {(activePlans.some((p) => p.code === planCode) ? activePlans : plans).map((p) => (
            <option key={p.id} value={p.code}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <SelectField label={t('Siklus tagihan')} required value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)}>
          <option value="MONTHLY">{t('Bulanan')}</option>
          <option value="YEARLY">{t('Tahunan')}</option>
        </SelectField>
        <TextField
          label={t('Nominal (Rp)')}
          type="number"
          min={0}
          step="1"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={listPrice != null ? t('Harga paket: {price}', { price: formatRupiah(listPrice) }) : t('Paket ini tidak punya harga tahunan')}
        />
        <TextField label={t('Jatuh tempo')} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </div>
      <TextareaField label={t('Catatan')} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} disabled={mutation.isPending} className={buttonSecondary}>
          {t('Batal')}
        </button>
        <button type="submit" disabled={mutation.isPending || (listPrice == null && !amount.trim())} className={buttonPrimary}>
          {mutation.isPending ? t('Menyimpan...') : t('Buat Tagihan')}
        </button>
      </div>
    </form>
  )
}

interface CompanySubscriptionModalProps {
  companyId: number | null
  onClose: () => void
}

/** Detail langganan satu company (super-admin): status, pemakaian, ubah paket, tagihan. */
export function CompanySubscriptionModal({ companyId, onClose }: CompanySubscriptionModalProps) {
  const { t } = useI18n()
  const [panel, setPanel] = useState<Panel>('none')

  useEffect(() => {
    setPanel('none')
  }, [companyId])

  const detailQuery = useQuery({
    queryKey: ['subscription', 'admin', 'company', companyId],
    queryFn: () => getCompanySubscription(companyId!),
    enabled: companyId != null,
  })
  const plansQuery = useQuery({
    queryKey: ['subscription', 'plans', 'all'],
    queryFn: () => listPlans(true),
    enabled: companyId != null,
  })
  const invoicesQuery = useQuery({
    queryKey: ['subscription', 'admin', 'invoices', { company_id: companyId }],
    queryFn: () => listSubscriptionInvoices({ company_id: companyId!, page: 1 }),
    enabled: companyId != null,
  })

  const subscription = detailQuery.data?.data
  const plans = plansQuery.data?.data ?? []

  return (
    <Modal
      open={companyId != null}
      onClose={onClose}
      size="lg"
      title={subscription?.company_name ? `${subscription.company_name} (#${companyId})` : t('Company #{id}', { id: companyId ?? '' })}
    >
      {detailQuery.isError ? (
        <ErrorState error={detailQuery.error} />
      ) : !subscription ? (
        <p className="text-sm text-slate-500">{t('Memuat...')}</p>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold text-slate-900">{subscription.plan.name}</span>
              <SubscriptionStateBadge state={subscription.state} />
            </div>
            <span className="text-slate-500">{t(CYCLE_LABELS[subscription.billing_cycle])}</span>
            <span className="text-slate-500">
              {t('Berlaku sampai')} <span className="font-medium text-slate-900">{formatTimestamp(subscription.current_period_end)}</span>
            </span>
          </div>
          {subscription.notes && <p className="whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-600">{subscription.notes}</p>}

          {subscription.usage && <UsageBars usage={subscription.usage} />}

          {panel === 'none' && (
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => setPanel('invoice')} className={buttonPrimary}>
                {t('+ Buat Tagihan')}
              </button>
              <button type="button" onClick={() => setPanel('edit')} className={buttonSecondary}>
                {t('Ubah Langganan')}
              </button>
            </div>
          )}
          {panel === 'edit' && <EditSubscriptionForm subscription={subscription} plans={plans} onDone={() => setPanel('none')} />}
          {panel === 'invoice' && <CreateInvoiceForm subscription={subscription} plans={plans} onDone={() => setPanel('none')} />}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">{t('Tagihan')}</h3>
            {invoicesQuery.isError ? (
              <ErrorState error={invoicesQuery.error} />
            ) : (
              <InvoicesTable invoices={invoicesQuery.data?.data ?? []} loading={invoicesQuery.isLoading} />
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
