import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusBadge } from '../../components/StatusBadge'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { DataTable } from '../../components/DataTable'
import type { DataTableColumn } from '../../components/DataTable'
import { useToast } from '../../hooks/useToast'
import { useIdempotencyKey } from '../../hooks/useIdempotencyKey'
import { useDocumentActions, STOCK_TRANSFER_LIFECYCLE } from '../../hooks/useDocumentActions'
import { usePermissions } from '../../auth/permissions'
import { useAuth } from '../../auth/useAuth'
import { useAssignedWarehouseIds } from '../../hooks/useAssignedWarehouseIds'
import { getErrorMessage } from '../../api/errors'
import { formatDate, formatTimestamp } from '../../utils/date'
import { getWarehouse } from '../../api/warehouses'
import {
  approveStockTransfer,
  cancelStockTransfer,
  completeStockTransfer,
  deleteStockTransfer,
  getStockTransfer,
} from '../../api/stockTransfers'
import type { StockTransferDetail } from '../../types/stockTransfer'
import { useI18n } from '../../i18n/useI18n'
import { tk } from '../../i18n/i18n'
import { formatLineQuantity } from '../../utils/units'

const detailColumns: DataTableColumn<StockTransferDetail>[] = [
  { key: 'sku', header: 'SKU', render: (row) => row.sku },
  { key: 'name', header: tk('Nama Item'), render: (row) => row.name },
  { key: 'quantity', header: tk('Qty'), className: 'text-right', render: (row) => formatLineQuantity(row) },
]

type ActiveDialog = 'approve' | 'complete' | 'cancel' | 'delete' | null

export default function StockTransferDetailPage() {
  const { t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const transferId = Number(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { getKey, reset } = useIdempotencyKey()
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null)
  const { canWrite, canApprove } = usePermissions()
  const canWriteResource = canWrite('stock-transfers')
  const canApproveResource = canApprove('stock-transfers')
  const { user } = useAuth()
  const assignedWarehouseIds = useAssignedWarehouseIds()

  const { data: doc, isLoading } = useQuery({
    queryKey: ['stock-transfers', transferId],
    queryFn: () => getStockTransfer(transferId),
  })

  const { data: sourceWarehouse } = useQuery({
    queryKey: ['warehouses', doc?.data.source_warehouse_id],
    queryFn: () => getWarehouse(doc?.data.source_warehouse_id as number),
    enabled: !!doc?.data.source_warehouse_id,
  })

  const { data: destinationWarehouse } = useQuery({
    queryKey: ['warehouses', doc?.data.destination_warehouse_id],
    queryFn: () => getWarehouse(doc?.data.destination_warehouse_id as number),
    enabled: !!doc?.data.destination_warehouse_id,
  })

  const { can } = useDocumentActions(doc?.data.status ?? '', STOCK_TRANSFER_LIFECYCLE)

  function invalidateAfterStockChange() {
    queryClient.invalidateQueries({ queryKey: ['stock-transfers'] })
    queryClient.invalidateQueries({ queryKey: ['stocks'] })
    queryClient.invalidateQueries({ queryKey: ['stock-mutations'] })
    queryClient.invalidateQueries({ queryKey: ['cost-layers'] })
    queryClient.invalidateQueries({ queryKey: ['cost-summary'] })
  }

  const approveMutation = useMutation({
    mutationFn: () => approveStockTransfer(transferId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] })
      toast.show(t('Stock transfer disetujui.'), 'success')
      setActiveDialog(null)
    },
    onError: (err) => {
      toast.show(getErrorMessage(err), 'error')
      setActiveDialog(null)
    },
  })

  const completeMutation = useMutation({
    mutationFn: () => completeStockTransfer(transferId, getKey()),
    onSuccess: () => {
      reset()
      invalidateAfterStockChange()
      toast.show(t('Stock transfer berhasil diselesaikan.'), 'success')
      setActiveDialog(null)
    },
    onError: (err) => {
      toast.show(getErrorMessage(err), 'error')
      setActiveDialog(null)
    },
  })

  const cancelMutation = useMutation({
    mutationFn: () => cancelStockTransfer(transferId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] })
      toast.show(t('Stock transfer dibatalkan.'), 'success')
      setActiveDialog(null)
    },
    onError: (err) => {
      toast.show(getErrorMessage(err), 'error')
      setActiveDialog(null)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteStockTransfer(transferId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ['stock-transfers', transferId] })
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] })
      toast.show(t('Stock transfer dihapus.'), 'success')
      navigate('/stock-transfers')
    },
    onError: (err) => {
      toast.show(getErrorMessage(err), 'error')
      setActiveDialog(null)
    },
  })

  if (isLoading || !doc) {
    return <p className="text-sm text-slate-400">{t('Memuat data...')}</p>
  }

  const d = doc.data

  // Aturan sisi penerima (backend 2026-10-07). Role yang di-scope per warehouse (assignedWarehouseIds
  // bukan null) cuma boleh MENGUBAH transfer lewat warehouse ASAL; di sisi TUJUAN mereka cuma bisa
  // baca + (khusus admin-warehouse) approve transfer MASUK — tujuan = warehouse yang dipegang, asal
  // BUKAN warehouse yang dipegang, dan bukan pembuatnya. admin-bu/owner/super-admin (null) tidak dibatasi.
  // Backend tetap validator akhir; ini cuma biar tombol yang pasti ditolak 403 tidak ditampilkan.
  const atSource = assignedWarehouseIds?.includes(d.source_warehouse_id) ?? true
  const atDestination = assignedWarehouseIds?.includes(d.destination_warehouse_id) ?? false
  const receivingSideOnly = assignedWarehouseIds !== null && !atSource
  const canWriteThis = canWriteResource && !receivingSideOnly
  const canApproveThis =
    canApproveResource ||
    (user?.role === 'admin-warehouse' && atDestination && !atSource && d.created_by !== user.id)

  return (
    <div>
      <Link to="/stock-transfers" className="text-sm text-blue-600 hover:underline">
        {t('← Kembali ke daftar stock transfer')}
      </Link>

      <div className="mt-2 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-xl font-semibold text-slate-900">
            {d.transfer_number}
            <StatusBadge status={d.status} />
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {sourceWarehouse?.data.code} — {sourceWarehouse?.data.name} &rarr; {destinationWarehouse?.data.code} —{' '}
            {destinationWarehouse?.data.name} &middot; {formatDate(d.transfer_date)}
          </p>
        </div>

        <div className="flex gap-2">
          {can('edit') && canWriteThis && (
            <Link
              to={`/stock-transfers/${d.id}/edit`}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('Edit')}
            </Link>
          )}
          {can('delete') && canWriteThis && (
            <button
              type="button"
              onClick={() => setActiveDialog('delete')}
              className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              {t('Hapus')}
            </button>
          )}
          {can('cancel') && canWriteThis && (
            <button
              type="button"
              onClick={() => setActiveDialog('cancel')}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('Batalkan')}
            </button>
          )}
          {can('approve') && canApproveThis && (
            <button
              type="button"
              onClick={() => setActiveDialog('approve')}
              className="rounded-md border border-blue-300 px-4 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
            >
              {t('Approve')}
            </button>
          )}
          {can('complete') && canWriteThis && (
            <button
              type="button"
              onClick={() => setActiveDialog('complete')}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {t('Complete')}
            </button>
          )}
        </div>
      </div>

      {d.reversal_of_transfer_id && (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          {t('Dokumen reversal dari transfer #')}{d.reversal_of_transfer_id}{t('. Alasan:')} {d.reversal_reason}
        </div>
      )}

      {d.notes && <p className="mt-4 text-sm text-slate-600">{t('Catatan:')} {d.notes}</p>}

      <h2 className="mt-6 mb-3 text-sm font-semibold text-slate-700">{t('Detail Item')}</h2>
      <DataTable columns={detailColumns} data={d.details ?? []} getRowKey={(row) => row.id} />

      <div className="mt-4 text-xs text-slate-400">
        {t('Dibuat:')} {formatTimestamp(d.created_at)}
        {d.created_by != null && <> {t('oleh User #')}{d.created_by}</>}
        {d.approved_at && (
          <>
            {' '}
            {t('· Disetujui:')} {formatTimestamp(d.approved_at)}
            {d.approved_by != null && <> {t('oleh User #')}{d.approved_by}</>}
          </>
        )}
        {d.completed_at && (
          <>
            {' '}
            {t('· Selesai:')} {formatTimestamp(d.completed_at)}
            {d.completed_by != null && <> {t('oleh User #')}{d.completed_by}</>}
          </>
        )}
        {d.cancelled_at && <> {t('· Dibatalkan:')} {formatTimestamp(d.cancelled_at)}</>}
      </div>

      <ConfirmDialog
        open={activeDialog === 'approve'}
        title={t('Approve Stock Transfer')}
        description={t('Dokumen akan berpindah status ke APPROVED. Lanjutkan?')}
        confirmLabel={t('Approve')}
        loading={approveMutation.isPending}
        onConfirm={() => approveMutation.mutate()}
        onCancel={() => setActiveDialog(null)}
      />
      <ConfirmDialog
        open={activeDialog === 'complete'}
        title={t('Complete Stock Transfer')}
        description={t('Aksi ini akan memindahkan stok secara permanen antar gudang dan tidak bisa dibatalkan. Lanjutkan?')}
        confirmLabel={t('Complete')}
        loading={completeMutation.isPending}
        onConfirm={() => completeMutation.mutate()}
        onCancel={() => setActiveDialog(null)}
      />
      <ConfirmDialog
        open={activeDialog === 'cancel'}
        title={t('Batalkan Stock Transfer')}
        description={t('Dokumen ini akan dibatalkan. Lanjutkan?')}
        confirmLabel={t('Batalkan')}
        danger
        loading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
        onCancel={() => setActiveDialog(null)}
      />
      <ConfirmDialog
        open={activeDialog === 'delete'}
        title={t('Hapus Stock Transfer')}
        description={t('Dokumen ini akan dihapus permanen. Lanjutkan?')}
        confirmLabel={t('Hapus')}
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setActiveDialog(null)}
      />
    </div>
  )
}
