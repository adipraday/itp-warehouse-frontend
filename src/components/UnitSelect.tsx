import { useQuery } from '@tanstack/react-query'
import { getItem } from '../api/items'
import type { Item, ItemUnit } from '../types/item'
import { useI18n } from '../i18n/useI18n'

interface UnitSelectProps {
  itemId: number | null
  value: number | null
  // Argumen ke-2/3: satuan terpilih (null = satuan dasar) dan item-nya — dipakai form untuk mengisi
  // harga default per satuan.
  onChange: (unitId: number | null, unit: ItemUnit | null, item: Item) => void
  label?: string
}

/**
 * Pilihan satuan baris dokumen (multi-satuan, 2026-12): satuan dasar item + satuan tambahannya.
 * Item tanpa satuan tambahan cukup menampilkan nama satuan dasarnya (tidak ada yang bisa dipilih).
 * Data item diambil dengan query key yang sama dengan `ItemPicker`, jadi tidak ada request ganda.
 */
export function UnitSelect({ itemId, value, onChange, label }: UnitSelectProps) {
  const { t } = useI18n()
  const { data } = useQuery({
    queryKey: ['items', itemId],
    queryFn: () => getItem(itemId as number),
    enabled: itemId !== null,
  })
  const item = data?.data
  const units = item?.units ?? []
  const boxClass =
    'mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500'

  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label ?? t('Satuan')}</span>
      {!item || units.length === 0 ? (
        <div className={`${boxClass} bg-slate-50 text-slate-500`}>{item?.unit ?? '—'}</div>
      ) : (
        <select
          className={boxClass}
          value={value ?? ''}
          onChange={(e) => {
            const unitId = e.target.value === '' ? null : Number(e.target.value)
            onChange(unitId, units.find((u) => u.id === unitId) ?? null, item)
          }}
        >
          <option value="">{item.unit}</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {t('{name} (isi {factor})', { name: unit.name, factor: unit.conversion_factor })}
            </option>
          ))}
        </select>
      )}
    </label>
  )
}
