import type { Item, ItemUnit } from '../types/item'
import { formatNumber, parseMoney } from './money'

// Baris dokumen yang membawa snapshot satuan (multi-satuan, 2026-12). Dokumen lama/klien lama tidak
// punya field ini — dianggap satuan dasar.
export interface UnitLine {
  quantity: number
  unit_id?: number | null
  unit_name?: string | null
  unit_quantity?: number
  conversion_factor?: number | string
}

// "2 DUS" untuk baris satuan tambahan, angka saja untuk satuan dasar (tampilan lama tidak berubah).
// `withBase` menambahkan jumlah satuan dasarnya: "2 DUS (= 48)" — dipakai di tempat yang angka lainnya
// (diterima/ditutup, stok) dalam satuan dasar.
export function formatLineQuantity(line: UnitLine, options: { withBase?: boolean } = {}): string {
  if (line.unit_id == null || line.unit_quantity == null) return formatNumber(line.quantity)
  const label = `${formatNumber(line.unit_quantity)} ${line.unit_name ?? ''}`.trim()
  return options.withBase ? `${label} (= ${formatNumber(line.quantity)})` : label
}

// Isi satuan dasar dari baris satuan tambahan, mis. "= 48" untuk 2 DUS isi 24; kosong untuk satuan dasar.
export function baseQuantityHint(line: UnitLine): string | null {
  if (line.unit_id == null) return null
  return `= ${formatNumber(line.quantity)}`
}

// Jumlah satuan dasar dari hitungan per satuan, mis. 3 DUS isi 24 + 5 PCS = 77. counts dikunci id satuan,
// 'base' untuk satuan dasar; isian kosong/tidak valid dihitung 0. Dibulatkan 3 desimal seperti qty server.
export function countsToBaseQuantity(item: Item, counts: Record<string, string>): number {
  let total = Number(counts.base) || 0
  for (const unit of item.units ?? []) total += (Number(counts[String(unit.id)]) || 0) * Number(unit.conversion_factor)
  return Math.round(total * 1000) / 1000
}

export function findUnit(item: Item | undefined | null, unitId: number | null | undefined): ItemUnit | null {
  if (!item || unitId == null) return null
  return item.units?.find((u) => u.id === unitId) ?? null
}

export function conversionFactorOf(item: Item | undefined | null, unitId: number | null | undefined): number {
  return Number(findUnit(item, unitId)?.conversion_factor ?? 1)
}

// Harga jual default sebuah satuan: harga satuan itu kalau diisi, kalau tidak harga dasar × isi.
export function defaultSellingPrice(item: Item, unitId: number | null | undefined): string {
  const unit = findUnit(item, unitId)
  if (!unit) return item.selling_price
  if (unit.selling_price != null) return unit.selling_price
  return (parseMoney(item.selling_price) * Number(unit.conversion_factor)).toFixed(2)
}

// HPP per unit of the line itself: the stored `unit_cost` is per BASE unit (from FIFO), so a DUS line
// would otherwise show the cost of one pcs next to the price of one DUS. For an extra-unit line it is
// the line's total cost divided by its unit quantity.
export function costPerLineUnit(line: UnitLine & { unit_cost: string }, totalCost: string): number {
  if (line.unit_id == null || !line.unit_quantity) return parseMoney(line.unit_cost)
  return parseMoney(totalCost) / Number(line.unit_quantity)
}
