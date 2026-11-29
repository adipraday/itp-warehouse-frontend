import { tk } from '../../i18n/i18n'
import { formatNumber } from '../../utils/money'
import type { PlanFeature, QuotaResource, SubscriptionState } from '../../types/subscription'

// Label di tingkat modul (tk) — ditampilkan lewat t(nilai) supaya ikut berganti bahasa.

export const RESOURCE_LABELS: Record<QuotaResource, string> = {
  business_units: tk('Business unit'),
  warehouses: tk('Gudang'),
  users: tk('User'),
  items: tk('Item (SKU)'),
}

export const RESOURCE_ORDER: QuotaResource[] = ['warehouses', 'users', 'items', 'business_units']

export const FEATURE_LABELS: Record<PlanFeature, string> = {
  stock_transfers: tk('Transfer stok antar gudang'),
  owner_insights: tk('Pemantauan owner (perbandingan cabang, selisih kas, dll.)'),
  integrations: tk('Integrasi API / ERP'),
}

export const ALL_FEATURES: PlanFeature[] = ['stock_transfers', 'owner_insights', 'integrations']

// Fitur yang ada di semua paket — ditampilkan di kartu paket supaya jelas apa yang selalu didapat.
export const BASE_FEATURES = [
  tk('Stok, barang masuk & keluar, opname'),
  tk('Kasir / POS, penjualan & pembelian'),
  tk('Invoice, pembayaran, retur'),
]

export const STATE_LABELS: Record<SubscriptionState, string> = {
  TRIAL: tk('Masa trial'),
  ACTIVE: tk('Aktif'),
  GRACE: tk('Masa tenggang'),
  EXPIRED: tk('Berakhir'),
  CANCELLED: tk('Dibatalkan'),
}

export const STATE_STYLES: Record<SubscriptionState, string> = {
  TRIAL: 'bg-blue-100 text-blue-700',
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  GRACE: 'bg-amber-100 text-amber-700',
  EXPIRED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

export const CYCLE_LABELS: Record<string, string> = {
  MONTHLY: tk('Bulanan'),
  YEARLY: tk('Tahunan'),
  TRIAL: tk('Trial'),
}

/** Kuota untuk tampilan: null = tak terbatas (teks `unlimited` sudah diterjemahkan pemanggil). */
export function formatLimit(limit: number | null, unlimited: string): string {
  return limit == null ? unlimited : formatNumber(limit)
}
