import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Modal } from '../../components/Modal'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { TextField } from '../../components/FormField'
import { useToast } from '../../hooks/useToast'
import { getErrorMessage } from '../../api/errors'
import { createItemUnit, deleteItemUnit, updateItemUnit } from '../../api/items'
import { formatRupiah } from '../../utils/money'
import { defaultSellingPrice } from '../../utils/units'
import type { Item, ItemUnit, ItemUnitInput } from '../../types/item'
import { useI18n } from '../../i18n/useI18n'

// Maksimal satuan tambahan per item — sama dengan batas backend (TOO_MANY_UNITS).
const MAX_UNITS = 3

interface ItemUnitsSectionProps {
  item: Item
  canEdit: boolean
}

/**
 * Satuan tambahan item (multi-satuan, 2026-12): mis. DUS isi 24 dan PAK isi 6 untuk item ber-satuan
 * dasar PCS. Stok tetap disimpan dalam satuan dasar; satuan ini dipakai di baris dokumen & kasir.
 */
export function ItemUnitsSection({ item, canEdit }: ItemUnitsSectionProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [editing, setEditing] = useState<ItemUnit | 'new' | null>(null)
  const [deleting, setDeleting] = useState<ItemUnit | null>(null)
  const units = item.units ?? []

  const deleteMutation = useMutation({
    mutationFn: (unit: ItemUnit) => deleteItemUnit(item.id, unit.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] })
      toast.show(t('Satuan dihapus.'), 'success')
      setDeleting(null)
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  return (
    <section className="mt-6 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-700">{t('Satuan Tambahan')}</h2>
          <p className="text-xs text-slate-500">
            {t('Stok selalu dihitung dalam satuan dasar ({unit}). Satuan tambahan dipakai saat jual, beli, dan pindah barang.', {
              unit: item.unit,
            })}
          </p>
        </div>
        {canEdit && !item.deleted_at && units.length < MAX_UNITS && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="rounded-md border border-blue-300 px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50"
          >
            {t('+ Tambah Satuan')}
          </button>
        )}
      </div>

      {units.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">{t('Belum ada satuan tambahan.')}</p>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
              <th className="py-2 pr-4">{t('Satuan')}</th>
              <th className="px-4 py-2 text-right">{t('Isi per satuan')}</th>
              <th className="px-4 py-2">{t('Barcode')}</th>
              <th className="px-4 py-2 text-right">{t('Harga Jual')}</th>
              {canEdit && <th className="py-2 pl-4" />}
            </tr>
          </thead>
          <tbody>
            {units.map((unit) => (
              <tr key={unit.id} className="border-b border-slate-100 last:border-0">
                <td className="py-2 pr-4 font-medium text-slate-900">{unit.name}</td>
                <td className="px-4 py-2 text-right">
                  {unit.conversion_factor} {item.unit}
                </td>
                <td className="px-4 py-2 text-slate-600">{unit.barcode ?? '—'}</td>
                <td className="px-4 py-2 text-right">
                  {formatRupiah(defaultSellingPrice(item, unit.id))}
                  {unit.selling_price == null && <span className="block text-xs text-slate-400">{t('ikut harga dasar × isi')}</span>}
                </td>
                {canEdit && (
                  <td className="py-2 pl-4 text-right whitespace-nowrap">
                    <button type="button" onClick={() => setEditing(unit)} className="text-sm text-blue-600 hover:underline">
                      {t('Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(unit)}
                      className="ml-3 text-sm text-red-600 hover:underline"
                    >
                      {t('Hapus')}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ItemUnitFormModal
        item={item}
        unit={editing === 'new' ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t('Hapus satuan')}
        description={t('Hapus satuan {name}? Dokumen lama yang memakainya tetap tersimpan apa adanya.', {
          name: deleting?.name ?? '',
        })}
        confirmLabel={t('Hapus')}
        danger
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </section>
  )
}

interface ItemUnitFormModalProps {
  item: Item
  unit: ItemUnit | null
  open: boolean
  onClose: () => void
}

function ItemUnitFormModal({ item, unit, open, onClose }: ItemUnitFormModalProps) {
  const { t } = useI18n()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState('')
  const [factor, setFactor] = useState('')
  const [barcode, setBarcode] = useState('')
  const [price, setPrice] = useState('')
  const [lastOpenKey, setLastOpenKey] = useState<string | null>(null)

  // Isi ulang form setiap kali modal dibuka untuk satuan yang berbeda (tanpa useEffect).
  const openKey = open ? `${unit?.id ?? 'new'}` : null
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey)
    if (open) {
      setName(unit?.name ?? '')
      setFactor(unit ? String(unit.conversion_factor) : '')
      setBarcode(unit?.barcode ?? '')
      setPrice(unit?.selling_price ?? '')
    }
  }

  const mutation = useMutation({
    mutationFn: (body: ItemUnitInput) => (unit ? updateItemUnit(item.id, unit.id, body) : createItemUnit(item.id, body)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] })
      toast.show(unit ? t('Satuan diperbarui.') : t('Satuan ditambahkan.'), 'success')
      onClose()
    },
    onError: (err) => toast.show(getErrorMessage(err), 'error'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate({
      name: name.trim(),
      conversion_factor: Number(factor),
      barcode: barcode.trim() || null,
      selling_price: price.trim() === '' ? null : Number(price),
    })
  }

  return (
    <Modal open={open} onClose={onClose} title={unit ? t('Edit Satuan') : t('Tambah Satuan')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label={t('Nama satuan')}
          required
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('mis. DUS')}
        />
        <TextField
          label={t('Isi (dalam {unit})', { unit: item.unit })}
          type="number"
          required
          min={2}
          step={item.allow_decimal ? 'any' : '1'}
          value={factor}
          onChange={(e) => setFactor(e.target.value)}
          placeholder="24"
        />
        {unit && (
          <p className="-mt-2 text-xs text-slate-500">
            {t('Isi tidak bisa diubah lagi kalau satuan ini sudah pernah dipakai di dokumen.')}
          </p>
        )}
        <TextField
          label={t('Barcode (opsional)')}
          maxLength={64}
          value={barcode}
          onChange={(e) => setBarcode(e.target.value)}
        />
        <TextField
          label={t('Harga jual per satuan ini (opsional)')}
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder={
            Number(factor) > 1 ? String(Math.round(Number(item.selling_price) * Number(factor))) : undefined
          }
        />
        <p className="-mt-2 text-xs text-slate-500">{t('Kosongkan untuk memakai harga dasar × isi.')}</p>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t('Batal')}
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {mutation.isPending ? t('Menyimpan...') : t('Simpan')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
