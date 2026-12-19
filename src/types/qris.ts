// QRIS statis toko (docs/desain-qris.md Fase 1, backend 2026-12-19). `warehouse_id` null = default
// business unit, dipakai semua warehouse yang tidak punya QRIS sendiri.
export interface QrisProfile {
  id: number
  bu_id: number
  warehouse_id: number | null
  warehouse_name: string | null
  // Isi QR (format EMVCo), bukan gambar — QR-nya digambar ulang di aplikasi.
  qr_string: string
  merchant_name: string
  merchant_city: string | null
  nmid: string | null
  active: boolean
  updated_at: string
}

export interface QrisPreview {
  merchant_name: string
  merchant_city: string | null
  nmid: string | null
}

export interface QrisProfileInput {
  warehouse_id: number | null
  bu_id?: number
  qr_string: string
  active?: boolean
}
