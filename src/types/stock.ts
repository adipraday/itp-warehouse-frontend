export interface Stock {
  id: number
  warehouse_id: number
  warehouse_code: string
  warehouse_name: string
  item_id: number
  sku: string
  item_name: string
  unit: string
  min_stock: number
  quantity: number
  // Multi-satuan (2026-12): "5 DUS 10 PCS" kalau item punya satuan tambahan, selain itu null.
  quantity_breakdown?: string | null
  updated_at: string
}
