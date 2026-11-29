import { tk } from '../../i18n/i18n'
import type { PlanFeature, QuotaResource } from '../../types/subscription'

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

// Fitur yang ada di semua paket — ditampilkan supaya jelas apa yang selalu didapat.
export const BASE_FEATURES = [
  tk('Stok, barang masuk & keluar, opname'),
  tk('Kasir / POS, penjualan & pembelian'),
  tk('Invoice, pembayaran, retur'),
]
