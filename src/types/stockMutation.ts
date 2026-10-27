export type StockMutationType = 'IN' | 'OUT' | 'RETURN_IN' | 'RETURN_OUT' | 'ADJUSTMENT'
export type StockMutationDirection = 'IN' | 'OUT'
export type StockMutationSourceType = 'INVENTORY_TRANSACTION' | 'RETURN' | 'STOCK_OPNAME' | 'STOCK_TRANSFER'

export interface StockMutation {
  id: number
  warehouse_id: number
  // Nama ikut di daftar/detail (backend 2026-10-27) supaya baris terbaca tanpa lookup per id.
  warehouse_code?: string | null
  warehouse_name?: string | null
  item_id: number
  item_sku?: string | null
  item_name?: string | null
  item_unit?: string | null
  type: StockMutationType
  direction: StockMutationDirection
  quantity: number
  total_cost: string
  source_type: StockMutationSourceType
  source_id: number
  inventory_transaction_id: number | null
  return_id: number | null
  stock_opname_id: number | null
  stock_transfer_id: number | null
  occurred_at: string
  created_at: string
}
