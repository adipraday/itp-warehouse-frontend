import { useState } from 'react'
import { DataTable } from '../../../components/DataTable'
import type { DataTableColumn } from '../../../components/DataTable'
import { StatusBadge } from '../../../components/StatusBadge'
import { useI18n } from '../../../i18n/useI18n'
import { formatDate, formatTimestamp } from '../../../utils/date'
import { formatRupiah } from '../../../utils/money'
import type { SubscriptionInvoice } from '../../../types/subscription'
import { CYCLE_LABELS } from '../subscriptionLabels'
import { CancelInvoiceModal, ConfirmInvoiceModal } from './InvoiceActionModals'

interface InvoicesTableProps {
  invoices: SubscriptionInvoice[]
  loading?: boolean
  showCompany?: boolean
  companyNames?: Map<number, string | null>
  onCompanyClick?: (companyId: number) => void
}

/** Tagihan langganan dengan aksi konfirmasi lunas / batalkan untuk yang masih PENDING. */
export function InvoicesTable({ invoices, loading = false, showCompany = false, companyNames, onCompanyClick }: InvoicesTableProps) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState<SubscriptionInvoice | null>(null)
  const [cancelling, setCancelling] = useState<SubscriptionInvoice | null>(null)

  const columns: DataTableColumn<SubscriptionInvoice>[] = [
    { key: 'number', header: t('No. Tagihan'), render: (row) => <span className="whitespace-nowrap font-mono text-xs">{row.invoice_number ?? '-'}</span> },
    ...(showCompany
      ? [
          {
            key: 'company',
            header: t('Company'),
            render: (row: SubscriptionInvoice) => {
              const name = companyNames?.get(row.company_id)
              const label = name ? `${name} (#${row.company_id})` : `#${row.company_id}`
              return onCompanyClick ? (
                <button type="button" onClick={() => onCompanyClick(row.company_id)} className="text-blue-700 hover:underline">
                  {label}
                </button>
              ) : (
                label
              )
            },
          },
        ]
      : []),
    { key: 'plan', header: t('Paket'), render: (row) => `${row.plan_name} · ${t(CYCLE_LABELS[row.billing_cycle])}` },
    { key: 'amount', header: t('Jumlah'), render: (row) => <span className="font-mono">{formatRupiah(row.amount)}</span> },
    { key: 'status', header: t('Status'), render: (row) => <StatusBadge status={row.status} /> },
    { key: 'due', header: t('Jatuh tempo'), render: (row) => formatDate(row.due_date) },
    {
      key: 'paid',
      header: t('Dibayar'),
      render: (row) =>
        row.paid_at ? (
          <div>
            <div>{formatTimestamp(row.paid_at)}</div>
            {row.payment_reference && <div className="text-xs text-slate-500">{row.payment_reference}</div>}
          </div>
        ) : (
          '-'
        ),
    },
    {
      key: 'actions',
      header: '',
      render: (row) =>
        row.status === 'PENDING' ? (
          <div className="flex justify-end gap-2 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setConfirming(row)}
              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
            >
              {t('Lunas')}
            </button>
            <button
              type="button"
              onClick={() => setCancelling(row)}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {t('Batalkan')}
            </button>
          </div>
        ) : null,
    },
  ]

  return (
    <>
      <DataTable
        columns={columns}
        data={invoices}
        getRowKey={(row) => row.id}
        loading={loading}
        emptyMessage={t('Belum ada tagihan langganan.')}
      />
      <ConfirmInvoiceModal invoice={confirming} onClose={() => setConfirming(null)} />
      <CancelInvoiceModal invoice={cancelling} onClose={() => setCancelling(null)} />
    </>
  )
}
