import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../../components/Modal'
import { TextField, TextareaField } from '../../../components/FormField'
import { useToast } from '../../../hooks/useToast'
import { getErrorMessage } from '../../../api/errors'
import { cancelSubscriptionInvoice, confirmSubscriptionInvoice } from '../../../api/subscriptions'
import { useI18n } from '../../../i18n/useI18n'
import { formatRupiah } from '../../../utils/money'
import type { SubscriptionInvoice } from '../../../types/subscription'
import { CYCLE_LABELS } from '../subscriptionLabels'
import { wibDateToIso } from '../subscriptionDates'

function todayWib(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

interface InvoiceModalProps {
  invoice: SubscriptionInvoice | null
  onClose: () => void
}

/** Uang sudah masuk → tagihan PAID dan langganan company diaktifkan/diperpanjang sesuai tagihan. */
export function ConfirmInvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [reference, setReference] = useState('')
  const [paidDate, setPaidDate] = useState(todayWib())

  useEffect(() => {
    if (invoice) {
      setReference('')
      setPaidDate(todayWib())
    }
  }, [invoice])

  const mutation = useMutation({
    mutationFn: () =>
      confirmSubscriptionInvoice(invoice!.id, {
        payment_reference: reference.trim() || null,
        // Tanggal hari ini = sekarang (jam sebenarnya); tanggal lain = awal hari itu (WIB).
        paid_at: paidDate === todayWib() ? undefined : wibDateToIso(paidDate),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
      toast.show(t('Pembayaran dikonfirmasi, langganan diperbarui.'), 'success')
      onClose()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <Modal open={!!invoice} onClose={onClose} title={t('Konfirmasi Pembayaran')}>
      {invoice && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-slate-600">
            {t('{number}: {plan} {cycle}, {amount}. Setelah dikonfirmasi, company langsung pindah ke paket ini dan periodenya diperpanjang.', {
              number: invoice.invoice_number ?? `#${invoice.id}`,
              plan: invoice.plan_name,
              cycle: t(CYCLE_LABELS[invoice.billing_cycle]).toLowerCase(),
              amount: formatRupiah(invoice.amount),
            })}
          </p>
          <TextField
            label={t('Referensi pembayaran')}
            value={reference}
            maxLength={150}
            onChange={(e) => setReference(e.target.value)}
            placeholder={t('mis. BCA 1234 / no. mutasi')}
            autoFocus
          />
          <TextField label={t('Tanggal bayar')} type="date" required value={paidDate} max={todayWib()} onChange={(e) => setPaidDate(e.target.value)} />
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
              disabled={mutation.isPending || !paidDate}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {mutation.isPending ? t('Menyimpan...') : t('Konfirmasi Lunas')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export function CancelInvoiceModal({ invoice, onClose }: InvoiceModalProps) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (invoice) setNotes('')
  }, [invoice])

  const mutation = useMutation({
    mutationFn: () => cancelSubscriptionInvoice(invoice!.id, notes.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription'] })
      toast.show(t('Tagihan dibatalkan.'), 'success')
      onClose()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  return (
    <Modal open={!!invoice} onClose={onClose} title={t('Batalkan Tagihan')}>
      {invoice && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            mutation.mutate()
          }}
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            {t('Tagihan {number} ({amount}) akan dibatalkan dan tidak bisa dikonfirmasi lagi.', {
              number: invoice.invoice_number ?? `#${invoice.id}`,
              amount: formatRupiah(invoice.amount),
            })}
          </p>
          <TextareaField label={t('Catatan')} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {t('Kembali')}
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {mutation.isPending ? t('Menyimpan...') : t('Batalkan Tagihan')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
