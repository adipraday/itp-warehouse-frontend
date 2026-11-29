import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../../components/Modal'
import { TextField, TextareaField } from '../../../components/FormField'
import { useToast } from '../../../hooks/useToast'
import { getErrorMessage } from '../../../api/errors'
import { createPlan, updatePlan } from '../../../api/subscriptions'
import { useI18n } from '../../../i18n/useI18n'
import type { PlanFeature, PlanInput, QuotaResource, SubscriptionPlan } from '../../../types/subscription'
import { ALL_FEATURES, FEATURE_LABELS, RESOURCE_LABELS, RESOURCE_ORDER } from '../subscriptionLabels'

interface PlanFormModalProps {
  open: boolean
  /** null = paket baru. */
  plan: SubscriptionPlan | null
  onClose: () => void
}

type LimitsDraft = Record<QuotaResource, string>

const emptyLimits: LimitsDraft = { business_units: '', warehouses: '', users: '', items: '' }

function limitsToDraft(plan: SubscriptionPlan | null): LimitsDraft {
  if (!plan) return emptyLimits
  return Object.fromEntries(RESOURCE_ORDER.map((r) => [r, plan.limits[r] == null ? '' : String(plan.limits[r])])) as LimitsDraft
}

// Harga, kuota (kosong = tak terbatas) dan fitur sebuah paket. Mengubah harga tidak mengubah tagihan
// yang sudah dibuat (nominal disimpan saat tagihan dibuat).
export function PlanFormModal({ open, plan, onClose }: PlanFormModalProps) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [priceMonthly, setPriceMonthly] = useState('')
  const [priceYearly, setPriceYearly] = useState('')
  const [limits, setLimits] = useState<LimitsDraft>(emptyLimits)
  const [features, setFeatures] = useState<PlanFeature[]>([])
  const [isActive, setIsActive] = useState(true)
  const [sortOrder, setSortOrder] = useState('0')

  useEffect(() => {
    if (!open) return
    setCode(plan?.code ?? '')
    setName(plan?.name ?? '')
    setDescription(plan?.description ?? '')
    setPriceMonthly(plan ? String(Number(plan.price_monthly)) : '')
    setPriceYearly(plan?.price_yearly != null ? String(Number(plan.price_yearly)) : '')
    setLimits(limitsToDraft(plan))
    setFeatures(plan?.features ?? [])
    setIsActive(plan?.is_active ?? true)
    setSortOrder(String(plan?.sort_order ?? 0))
  }, [open, plan])

  const mutation = useMutation({
    mutationFn: () => {
      const body: PlanInput = {
        name: name.trim(),
        description: description.trim() || null,
        price_monthly: Number(priceMonthly),
        price_yearly: priceYearly.trim() ? Number(priceYearly) : null,
        limits: Object.fromEntries(RESOURCE_ORDER.map((r) => [r, limits[r].trim() ? Number(limits[r]) : null])),
        features,
        is_active: isActive,
        sort_order: Number(sortOrder) || 0,
      }
      return plan ? updatePlan(plan.id, body) : createPlan({ ...body, code: code.trim().toUpperCase() })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
      toast.show(plan ? t('Paket diperbarui.') : t('Paket dibuat.'), 'success')
      onClose()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate()
  }

  function toggleFeature(feature: PlanFeature) {
    setFeatures((current) => (current.includes(feature) ? current.filter((f) => f !== feature) : [...current, feature]))
  }

  return (
    <Modal open={open} onClose={onClose} size="lg" title={plan ? t('Ubah Paket {name}', { name: plan.name }) : t('Paket Baru')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t('Kode')}
            required
            disabled={!!plan}
            value={code}
            maxLength={30}
            pattern="[A-Za-z0-9_]+"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PRO"
          />
          <TextField label={t('Nama')} required value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <TextField label={t('Harga bulanan (Rp)')} required type="number" min={0} step="1" value={priceMonthly} onChange={(e) => setPriceMonthly(e.target.value)} />
          <TextField
            label={t('Harga tahunan (Rp)')}
            type="number"
            min={0}
            step="1"
            value={priceYearly}
            onChange={(e) => setPriceYearly(e.target.value)}
            placeholder={t('Kosong = tidak ada opsi tahunan')}
          />
        </div>
        <TextareaField label={t('Deskripsi')} value={description} maxLength={5000} onChange={(e) => setDescription(e.target.value)} />

        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t('Kuota (kosong = tak terbatas)')}</legend>
          <div className="mt-2 grid gap-4 sm:grid-cols-4">
            {RESOURCE_ORDER.map((resource) => (
              <TextField
                key={resource}
                label={t(RESOURCE_LABELS[resource])}
                type="number"
                min={0}
                step="1"
                value={limits[resource]}
                onChange={(e) => setLimits((current) => ({ ...current, [resource]: e.target.value }))}
                placeholder="∞"
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t('Fitur tambahan')}</legend>
          <div className="mt-2 space-y-2">
            {ALL_FEATURES.map((feature) => (
              <label key={feature} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={features.includes(feature)} onChange={() => toggleFeature(feature)} />
                {t(FEATURE_LABELS[feature])}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={t('Urutan tampil')} type="number" step="1" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            {t('Tampil di katalog (aktif)')}
          </label>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t('Batal')}
          </button>
          <button
            type="submit"
            disabled={mutation.isPending || !name.trim() || !priceMonthly || (!plan && !code.trim())}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? t('Menyimpan...') : t('Simpan')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
