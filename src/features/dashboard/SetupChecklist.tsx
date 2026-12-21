import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listInvoicesByKind } from '../../api/invoices'
import { listItems } from '../../api/items'
import { listQrisProfiles } from '../../api/qris'
import { listStocks } from '../../api/stocks'
import { listUsers } from '../../api/users'
import { listWarehouses, provisionDefaultWarehouse } from '../../api/warehouses'
import { getErrorMessage } from '../../api/errors'
import { useAuth } from '../../auth/useAuth'
import { useToast } from '../../hooks/useToast'
import { useI18n } from '../../i18n/useI18n'
import { tk } from '../../i18n/i18n'
import { useMySubscription } from '../subscriptions/useMySubscription'

const hiddenKey = (userId: number) => `warkas.setup-hidden.${userId}`

function readHidden(userId: number): boolean {
  try {
    return localStorage.getItem(hiddenKey(userId)) === '1'
  } catch {
    return false
  }
}

const one = { page: 1, per_page: 1 }

async function loadProgress() {
  const [warehouses, items, stocks, qris, users, sales] = await Promise.all([
    listWarehouses(one),
    listItems(one),
    listStocks(one),
    listQrisProfiles(),
    listUsers(one),
    listInvoicesByKind('sales', one),
  ])
  return {
    warehouse: warehouses.meta.total > 0,
    item: items.meta.total > 0,
    stock: stocks.meta.total > 0,
    qris: qris.data.length > 0,
    staff: users.pagination.total > 1,
    sale: sales.meta.total > 0,
  }
}

const STEPS = [
  { key: 'item', label: tk('Tambah barang pertama'), hint: tk('Satu per satu, atau impor dari Excel.'), to: '/items' },
  { key: 'stock', label: tk('Isi stok awal'), hint: tk('Lewat Barang Masuk.'), to: '/inbounds' },
  { key: 'qris', label: tk('Pasang QRIS toko'), hint: tk('Foto stiker QRIS Anda; opsional kalau hanya tunai.'), to: '/warehouses' },
  { key: 'staff', label: tk('Undang staf'), hint: tk('Kasir dan staf gudang punya akun sendiri.'), to: '/users' },
  { key: 'sale', label: tk('Catat penjualan pertama'), hint: tk('Buka sesi kasir, lalu buat penjualan.'), to: '/sales' },
] as const

/** Langkah awal di dashboard, hanya selama trial dan hanya untuk admin-bu (yang mendaftar). */
export function SetupChecklist() {
  const { user } = useAuth()
  const subscription = useMySubscription().data?.data.subscription
  if (user?.role !== 'admin-bu' || user.bu_id == null) return null
  if (subscription?.status !== 'trial' || subscription.access === 'read_only') return null
  return <Checklist userId={user.id} buId={user.bu_id} />
}

function Checklist({ userId, buId }: { userId: number; buId: number }) {
  const { t } = useI18n()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [hidden, setHidden] = useState(() => readHidden(userId))
  const { data: progress } = useQuery({
    queryKey: ['setup-progress', userId],
    queryFn: loadProgress,
    enabled: !hidden,
    retry: false,
  })
  const provision = useMutation({
    mutationFn: () => provisionDefaultWarehouse(buId),
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  if (hidden || !progress) return null
  const done = STEPS.filter((step) => progress[step.key]).length
  if (progress.warehouse && done === STEPS.length) return null

  function hide() {
    setHidden(true)
    try {
      localStorage.setItem(hiddenKey(userId), '1')
    } catch {
      // Tidak tersimpan: muncul lagi di kunjungan berikutnya.
    }
  }

  return (
    <section className="mb-6 rounded-lg border border-blue-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">{t('Langkah awal')}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{t('{done} dari {total} selesai', { done, total: STEPS.length })}</p>
        </div>
        <button type="button" onClick={hide} className="text-xs font-medium text-slate-500 hover:underline">
          {t('Sembunyikan')}
        </button>
      </div>

      {!progress.warehouse && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          {t('Gudang pertama Anda belum dibuat.')}
          <button
            type="button"
            onClick={() => provision.mutate()}
            disabled={provision.isPending}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {t('Buat gudang utama')}
          </button>
        </div>
      )}

      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step) => {
          const complete = progress[step.key]
          return (
            <li key={step.key}>
              <Link to={step.to} className="flex h-full gap-3 rounded-md border border-slate-200 p-3 hover:bg-slate-50">
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    complete ? 'bg-emerald-600 text-white' : 'border border-slate-300'
                  }`}
                >
                  {complete ? '✓' : ''}
                </span>
                <span>
                  <span className={`block text-sm font-medium ${complete ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{t(step.label)}</span>
                  <span className="block text-xs text-slate-500">{t(step.hint)}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
