import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { WarehouseSelect } from '../../components/WarehouseSelect'
import { ItemPicker } from '../../components/ItemPicker'
import { UnitSelect } from '../../components/UnitSelect'
import { TextField, TextareaField } from '../../components/FormField'
import { useToast } from '../../hooks/useToast'
import { ApiError, getErrorMessage } from '../../api/errors'
import { todayISO } from '../../utils/date'
import { formatNumber } from '../../utils/money'
import { listStocks } from '../../api/stocks'
import { createStockTransfer, getStockTransfer, updateStockTransfer } from '../../api/stockTransfers'
import type { StockTransferDetailInput } from '../../types/stockTransfer'
import { useI18n } from '../../i18n/useI18n'

interface DetailRow {
  key: number
  item_id: number | null
  // Multi-satuan (2026-12): null = satuan dasar; `quantity` dalam satuan ini, `factor` = isinya
  // dalam satuan dasar (untuk membandingkan dengan stok, yang selalu satuan dasar).
  unit_id: number | null
  factor: number
  quantity: string
  // "SKU — nama", cuma buat pesan error (backend cuma kirim item_id). Kosong kalau item dipilih
  // sebelum label-nya sempat diisi.
  label: string
}

interface StockShortage {
  item_id: number
  requested: number
  available: number
}

let rowKeySeq = 1
function emptyRow(): DetailRow {
  return { key: rowKeySeq++, item_id: null, unit_id: null, factor: 1, quantity: '1', label: '' }
}

// Isi `error.details` dari 409 INSUFFICIENT_STOCK (api-documentation.md §12): [{ item_id, requested, available }].
function readShortages(details: unknown[]): StockShortage[] {
  return details.flatMap((d) => {
    const row = d as Partial<StockShortage> | null
    return row && typeof row.item_id === 'number'
      ? [{ item_id: row.item_id, requested: Number(row.requested) || 0, available: Number(row.available) || 0 }]
      : []
  })
}

export default function StockTransferFormPage() {
  const { t } = useI18n()
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const transferId = isEdit ? Number(id) : null
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const toast = useToast()

  const [sourceId, setSourceId] = useState<number | null>(null)
  const [destinationId, setDestinationId] = useState<number | null>(null)
  const [transferDate, setTransferDate] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [isReversal, setIsReversal] = useState(false)
  const [reversalOfId, setReversalOfId] = useState('')
  const [reversalReason, setReversalReason] = useState('')
  const [rows, setRows] = useState<DetailRow[]>([emptyRow()])

  const { data: existing, isLoading: loadingExisting } = useQuery({
    queryKey: ['stock-transfers', transferId],
    queryFn: () => getStockTransfer(transferId as number),
    enabled: isEdit,
  })

  useEffect(() => {
    if (existing?.data) {
      const doc = existing.data
      setSourceId(doc.source_warehouse_id)
      setDestinationId(doc.destination_warehouse_id)
      setTransferDate(doc.transfer_date)
      setNotes(doc.notes ?? '')
      setIsReversal(!!doc.reversal_of_transfer_id)
      setReversalOfId(doc.reversal_of_transfer_id ? String(doc.reversal_of_transfer_id) : '')
      setReversalReason(doc.reversal_reason ?? '')
      if (doc.details && doc.details.length > 0) {
        setRows(
          doc.details.map((d) => ({
            key: rowKeySeq++,
            item_id: d.item_id,
            unit_id: d.unit_id ?? null,
            factor: Number(d.conversion_factor ?? 1),
            quantity: String(d.unit_quantity ?? d.quantity),
            label: `${d.sku} — ${d.name}`,
          })),
        )
      }
    }
  }, [existing])

  // Stok warehouse asal per item yang dipilih — backend menolak transfer yang melebihi stok ini
  // (409 INSUFFICIENT_STOCK, api-documentation.md §12), jadi ditampilkan & dicek di form sebelum
  // kirim. Satu query per item (bukan satu daftar stok penuh) dan kuncinya sama dengan form opname,
  // jadi cache-nya dipakai bersama. `available` cuma terisi kalau stoknya sudah terbaca: kalau
  // query gagal/belum selesai, form tidak menebak dan backend tetap jadi penentu akhir.
  const itemIds = [...new Set(rows.flatMap((r) => (r.item_id === null ? [] : [r.item_id])))]
  const stockQueries = useQueries({
    queries: itemIds.map((itemId) => ({
      queryKey: ['stocks', sourceId, itemId],
      queryFn: () => listStocks({ warehouse_id: sourceId as number, item_id: itemId }),
      enabled: sourceId !== null,
    })),
  })
  const available = new Map<number, number>()
  itemIds.forEach((itemId, i) => {
    const data = stockQueries[i]?.data
    if (sourceId !== null && data) available.set(itemId, data.data[0]?.quantity ?? 0)
  })

  // Item yang sama di beberapa baris (boleh beda satuan) dijumlahkan dalam satuan dasar, sama seperti backend.
  const totals = new Map<number, number>()
  const lineCounts = new Map<number, number>()
  for (const r of rows) {
    if (r.item_id === null) continue
    totals.set(r.item_id, (totals.get(r.item_id) ?? 0) + (Number(r.quantity) || 0) * r.factor)
    lineCounts.set(r.item_id, (lineCounts.get(r.item_id) ?? 0) + 1)
  }
  const overItemIds = new Set(
    itemIds.filter((itemId) => available.has(itemId) && (totals.get(itemId) ?? 0) > (available.get(itemId) ?? 0)),
  )

  const mutation = useMutation({
    mutationFn: () => {
      const details: StockTransferDetailInput[] = rows
        .filter((r) => r.item_id !== null)
        .map((r) => ({ item_id: r.item_id as number, unit_id: r.unit_id, quantity: Number(r.quantity) || 0 }))
      const body = {
        source_warehouse_id: sourceId as number,
        destination_warehouse_id: destinationId as number,
        transfer_date: transferDate,
        notes: notes.trim() || null,
        reversal_of_transfer_id: isReversal && reversalOfId ? Number(reversalOfId) : null,
        reversal_reason: isReversal ? reversalReason.trim() || null : null,
        details,
      }
      return isEdit ? updateStockTransfer(transferId as number, body) : createStockTransfer(body)
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['stock-transfers'] })
      toast.show(isEdit ? t('Stock transfer berhasil diupdate.') : t('Stock transfer berhasil dibuat.'), 'success')
      navigate(`/stock-transfers/${res.data.id}`)
    },
    onError: (err) => {
      // Stok bisa berubah antara angka di layar dan klik Simpan (atau form belum sempat membaca
      // stoknya): backend yang jadi penentu. Segarkan angka stok di baris dan sebut item yang kurang.
      const shortages = err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK' ? readShortages(err.details) : []
      if (shortages.length > 0) {
        queryClient.invalidateQueries({ queryKey: ['stocks'] })
        const items = shortages
          .map((s) =>
            t('{item} (tersedia {available}, diminta {requested})', {
              item: rows.find((r) => r.item_id === s.item_id)?.label || `#${s.item_id}`,
              available: formatNumber(s.available),
              requested: formatNumber(s.requested),
            }),
          )
          .join('; ')
        toast.show(t('Stok warehouse asal tidak cukup: {items}', { items }), 'error')
        return
      }
      toast.show(getErrorMessage(err), 'error')
    },
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!sourceId || !destinationId) {
      toast.show(t('Warehouse asal dan tujuan wajib dipilih.'), 'error')
      return
    }
    if (sourceId === destinationId) {
      toast.show(t('Warehouse asal dan tujuan tidak boleh sama.'), 'error')
      return
    }
    const validRows = rows.filter((r) => r.item_id !== null && Number(r.quantity) > 0)
    if (validRows.length === 0) {
      toast.show(t('Minimal 1 baris item dengan quantity valid.'), 'error')
      return
    }
    if (overItemIds.size > 0) {
      toast.show(t('Qty melebihi stok tersedia di warehouse asal. Periksa baris yang ditandai merah.'), 'error')
      return
    }
    if (isReversal && !reversalReason.trim()) {
      toast.show(t('Alasan reversal wajib diisi.'), 'error')
      return
    }
    mutation.mutate()
  }

  function updateRow(key: number, patch: Partial<DetailRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  }

  function removeRow(key: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev))
  }

  if (isEdit && loadingExisting) {
    return <p className="text-sm text-slate-400">{t('Memuat data...')}</p>
  }

  if (isEdit && existing && existing.data.status !== 'DRAFT') {
    return (
      <div>
        <p className="text-sm text-red-600">
          {t('Dokumen ini berstatus')} <strong>{existing.data.status}</strong> {t('dan tidak bisa diedit lagi.')}
        </p>
        <Link to={`/stock-transfers/${transferId}`} className="mt-2 inline-block text-sm text-blue-600 hover:underline">
          {t('← Kembali ke detail')}
        </Link>
      </div>
    )
  }

  return (
    <div>
      <Link to="/stock-transfers" className="text-sm text-blue-600 hover:underline">
        {t('← Kembali ke daftar stock transfer')}
      </Link>
      <h1 className="mt-2 mb-6 text-xl font-semibold text-slate-900">
        {isEdit ? t('Edit Stock Transfer') : t('Tambah Stock Transfer')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <WarehouseSelect
            label={t('Dari Warehouse')}
            required
            placeholder={t('-- pilih warehouse asal --')}
            value={sourceId}
            onChange={setSourceId}
          />
          <WarehouseSelect
            label={t('Ke Warehouse')}
            required
            placeholder={t('-- pilih warehouse tujuan --')}
            scope="bu"
            value={destinationId}
            onChange={setDestinationId}
          />
          <TextField
            label={t('Tanggal Transfer')}
            type="date"
            required
            value={transferDate}
            onChange={(e) => setTransferDate(e.target.value)}
          />
        </div>
        {sourceId !== null && destinationId !== null && sourceId === destinationId && (
          <p className="text-sm text-red-600">{t('Warehouse asal dan tujuan tidak boleh sama.')}</p>
        )}

        <TextareaField label={t('Catatan')} value={notes} onChange={(e) => setNotes(e.target.value)} />

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isReversal}
              onChange={(e) => setIsReversal(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            {t('Ini adalah dokumen reversal/koreksi')}
          </label>
          {isReversal && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField
                label={t('ID Transfer Asal')}
                type="number"
                min={1}
                required
                value={reversalOfId}
                onChange={(e) => setReversalOfId(e.target.value)}
              />
              <TextField
                label={t('Alasan Reversal')}
                required
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
              />
            </div>
          )}
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">{t('Detail Item')}</h2>
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              {t('+ Tambah Baris')}
            </button>
          </div>

          {sourceId === null && (
            <p className="mb-2 text-xs text-slate-500">{t('Pilih warehouse asal dulu untuk melihat stok tersedia per item.')}</p>
          )}

          <div className="space-y-3">
            {rows.map((row) => {
              const rowAvailable = row.item_id === null ? undefined : available.get(row.item_id)
              const over = row.item_id !== null && overItemIds.has(row.item_id)
              return (
                <TransferFormRow
                  key={row.key}
                  row={row}
                  available={rowAvailable}
                  over={over}
                  total={row.item_id === null ? 0 : (totals.get(row.item_id) ?? 0)}
                  sharedItem={row.item_id !== null && (lineCounts.get(row.item_id) ?? 0) > 1}
                  onChange={(patch) => updateRow(row.key, patch)}
                  onRemove={() => removeRow(row.key)}
                  canRemove={rows.length > 1}
                />
              )
            })}
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/stock-transfers"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('Batal')}
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? t('Menyimpan...') : t('Simpan')}
          </button>
        </div>
      </form>
    </div>
  )
}

interface TransferFormRowProps {
  row: DetailRow
  // undefined = stok belum terbaca (warehouse asal belum dipilih, item belum dipilih, atau query belum/gagal).
  available: number | undefined
  over: boolean
  // Jumlah qty item ini di SEMUA baris, dan apakah item yang sama muncul di lebih dari satu baris.
  total: number
  sharedItem: boolean
  onChange: (patch: Partial<DetailRow>) => void
  onRemove: () => void
  canRemove: boolean
}

function TransferFormRow({ row, available, over, total, sharedItem, onChange, onRemove, canRemove }: TransferFormRowProps) {
  const { t } = useI18n()

  let problem = ''
  if (over && available !== undefined) {
    if (available === 0) problem = t('Item ini belum punya stok di warehouse asal.')
    else if (sharedItem)
      problem = t('Total qty item ini di semua baris ({total}) melebihi stok tersedia ({available}).', {
        total: formatNumber(total),
        available: formatNumber(available),
      })
    else problem = t('Melebihi stok tersedia ({available}).', { available: formatNumber(available) })
  }

  return (
    <div
      className={`grid grid-cols-12 items-end gap-3 rounded-lg border p-3 ${over ? 'border-red-300 bg-red-50/40' : 'border-slate-200'}`}
    >
      <div className="col-span-4">
        <ItemPicker
          value={row.item_id}
          onChange={(itemId, item) =>
            onChange({ item_id: itemId, unit_id: null, factor: 1, label: item ? `${item.sku} — ${item.name}` : '' })
          }
        />
      </div>
      <div className="col-span-2">
        <UnitSelect
          itemId={row.item_id}
          value={row.unit_id}
          onChange={(unitId, unit) => onChange({ unit_id: unitId, factor: Number(unit?.conversion_factor ?? 1) })}
        />
      </div>
      <div className="col-span-2">
        <span className="block text-sm font-medium text-slate-700">{t('Stok Tersedia')}</span>
        <p className={`mt-1 py-2 text-sm ${over ? 'font-medium text-red-600' : 'text-slate-500'}`}>
          {available === undefined ? '-' : formatNumber(available)}
        </p>
      </div>
      <div className="col-span-3">
        <TextField
          label={t('Qty')}
          type="number"
          min={0}
          step="any"
          value={row.quantity}
          onChange={(e) => onChange({ quantity: e.target.value })}
        />
      </div>
      <div className="col-span-1 pb-2 text-right">
        <button
          type="button"
          onClick={onRemove}
          disabled={!canRemove}
          className="text-sm text-red-600 hover:underline disabled:opacity-30"
        >
          {t('Hapus')}
        </button>
      </div>
      {problem && <p className="col-span-12 text-xs text-red-600">{problem}</p>}
    </div>
  )
}
