import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DataTable } from '../../components/DataTable'
import type { DataTableColumn } from '../../components/DataTable'
import { Pagination } from '../../components/Pagination'
import { ErrorState } from '../../components/ErrorState'
import { FilterBar } from '../../components/FilterBar'
import { SelectField, TextField } from '../../components/FormField'
import { StatusBadge } from '../../components/StatusBadge'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { listItemRequests } from '../../api/itemRequests'
import { usePermissions } from '../../auth/permissions'
import { formatTimestamp } from '../../utils/date'
import type { ItemRequest } from '../../types/itemRequest'
import { useI18n } from '../../i18n/useI18n'
import { ItemRequestFormModal } from './ItemRequestFormModal'
import { ItemRequestDetailModal } from './ItemRequestDetailModal'

// 'ACTIVE' = yang masih berjalan (baru + diproses), tampilan bawaan supaya daftar tidak penuh yang sudah selesai.
type StatusFilter = 'ACTIVE' | 'ALL' | 'OPEN' | 'IN_PROGRESS' | 'FULFILLED' | 'REJECTED' | 'CANCELLED'

const STATUS_PARAM: Record<StatusFilter, string | undefined> = {
  ACTIVE: 'OPEN,IN_PROGRESS',
  ALL: undefined,
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  FULFILLED: 'FULFILLED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
}

export default function ItemRequestListPage() {
  const { t } = useI18n()
  const { canWrite } = usePermissions()
  const canCreate = canWrite('item-requests')
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>('ACTIVE')
  const [mine, setMine] = useState(false)
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const q = useDebouncedValue(search.trim())

  // ?id=… membuka detail langsung (dari klik notifikasi).
  const selectedId = Number(searchParams.get('id')) || null

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['item-requests', 'list', status, mine, q, page],
    queryFn: () => listItemRequests({ status: STATUS_PARAM[status], mine: mine || undefined, q: q || undefined, page }),
  })

  function openDetail(id: number | null) {
    const next = new URLSearchParams(searchParams)
    if (id) next.set('id', String(id))
    else next.delete('id')
    setSearchParams(next, { replace: true })
  }

  const columns: DataTableColumn<ItemRequest>[] = [
    { key: 'number', header: t('No. Permintaan'), render: (row) => <span className="font-mono text-xs">{row.request_number}</span> },
    {
      key: 'subject',
      header: t('Subjek'),
      render: (row) => (
        <div className="max-w-md">
          <div className="truncate font-medium text-slate-900">{row.subject}</div>
          {row.source !== 'app' && <div className="text-xs text-slate-500">{row.source}</div>}
        </div>
      ),
    },
    { key: 'requester', header: t('Peminta'), render: (row) => row.requester_name ?? '-' },
    { key: 'status', header: t('Status'), render: (row) => <StatusBadge status={row.status} /> },
    { key: 'created', header: t('Diajukan'), render: (row) => formatTimestamp(row.created_at) },
  ]

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">{t('Permintaan Barang')}</h1>
        {canCreate && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            {t('+ Ajukan Permintaan')}
          </button>
        )}
      </div>

      <FilterBar>
        <div className="w-52">
          <SelectField
            label={t('Status')}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as StatusFilter)
              setPage(1)
            }}
          >
            <option value="ACTIVE">{t('Masih berjalan')}</option>
            <option value="ALL">{t('Semua')}</option>
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="FULFILLED">FULFILLED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="CANCELLED">CANCELLED</option>
          </SelectField>
        </div>
        <div className="w-64">
          <TextField
            label={t('Cari')}
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder={t('Nomor, subjek, deskripsi, peminta')}
          />
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => {
              setMine(e.target.checked)
              setPage(1)
            }}
          />
          {t('Permintaan saya saja')}
        </label>
      </FilterBar>

      <div className="mt-4">
        {isError ? (
          <ErrorState error={error} />
        ) : (
          <>
            <DataTable
              columns={columns}
              data={data?.data ?? []}
              getRowKey={(row) => row.id}
              loading={isLoading}
              emptyMessage={t('Belum ada permintaan barang.')}
              onRowClick={(row) => openDetail(row.id)}
            />
            {data?.meta && <Pagination meta={data.meta} onPageChange={setPage} />}
          </>
        )}
      </div>

      <ItemRequestFormModal open={formOpen} onClose={() => setFormOpen(false)} />
      <ItemRequestDetailModal requestId={selectedId} onClose={() => openDetail(null)} />
    </div>
  )
}
