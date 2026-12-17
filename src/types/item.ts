// Satuan tambahan item (multi-satuan, 2026-12) — mis. DUS isi 24 untuk item bersatuan dasar PCS.
// Stok selalu disimpan dalam satuan dasar (`Item.unit`); satuan ini cuma cara lain menghitungnya.
export interface ItemUnit {
  id: number
  item_id: number
  name: string
  // Isi satuan ini dalam satuan dasar (DUS = 24 PCS → 24). Selalu > 1.
  conversion_factor: number
  barcode: string | null
  // Harga jual per satuan ini; null = ikut harga dasar × isi.
  selling_price: string | null
}

export interface ItemUnitInput {
  name: string
  conversion_factor: number
  barcode?: string | null
  selling_price?: number | null
}

export interface Item {
  id: number
  sku: string
  // Beda dari `sku` — barcode itu nilai yang tercetak/discan di kemasan fisik produk, `sku` kode
  // internal (§5 api-documentation.md, 2026-09-13). Nullable & unik kalau diisi.
  barcode: string | null
  name: string
  unit: string
  min_stock: number
  selling_price: string
  // Items sekarang di-scope per BU juga (§15 frontend-integration-guide.md, 2026-09-08) —
  // sebelumnya master data global murni. Dipakai buat label BU per baris kalau user lihat
  // data lintas-BU (grant/owner), sama seperti `bu_id` di Warehouse (§14).
  bu_id?: number | null
  created_at: string
  updated_at: string
  // Terisi hanya untuk item yang sudah dihapus (diarsipkan) — masih bisa dibuka lewat id supaya
  // tautan dari dokumen lama tidak putus, tapi tidak muncul di daftar mana pun.
  deleted_at?: string | null
  // Boleh jumlah pecahan dalam satuan dasar (mis. 0,25 KG). Default false.
  allow_decimal?: boolean
  units?: ItemUnit[]
}

export interface ItemInput {
  sku: string
  barcode?: string | null
  name: string
  unit: string
  min_stock?: number
  selling_price?: number
  allow_decimal?: boolean
}

export interface ItemStock {
  warehouse_id: number
  warehouse_code: string
  warehouse_name: string
  quantity: number
  updated_at: string
}

export interface ItemCost {
  item_id: number
  warehouse_id: number
  quantity_remaining: number
  total_value: string
  average_unit_cost: string
}

export interface ItemCostHistoryEntry {
  id: number
  quantity_received: number
  quantity_remaining: number
  unit_cost: string
  origin_cost_layer_id: number | null
  created_at: string
}

// Import item + stok awal (§25 frontend-integration-guide.md, 2026-09-14).
export interface ItemImportResult {
  rows_processed: number
  items_created: number
  items_updated: number
  // Satuan tambahan (kolom satuan_2..satuan_4) yang dibuat / diubah (multi-satuan Fase D).
  units_created?: number
  units_updated?: number
  warehouses_stocked: number
  // Dokumen INBOUND asli (1 per warehouse yang disentuh) yang otomatis dibikin & COMPLETED buat
  // stok awal — bukan quantity yang muncul misterius tanpa jejak, bisa dibuka lewat
  // `GET /api/inbounds/:id` seperti dokumen inbound biasa.
  inbound_ids: number[]
}

// Bentuk tiap baris `error.details` dari `400 IMPORT_VALIDATION_FAILED` — `row` adalah nomor
// baris ASLI di file termasuk baris header, jadi baris data pertama = `row: 2`.
export interface ImportValidationDetail {
  row: number
  message: string
}
