// Permintaan barang ke gudang (backend 2026-10-24, modul `item-requests`). Lingkupnya satu BU;
// `warehouse_id` hanya gudang yang dituju dan boleh kosong (= gudang mana pun di BU itu).
export type ItemRequestStatus = 'OPEN' | 'IN_PROGRESS' | 'FULFILLED' | 'REJECTED' | 'CANCELLED'

export interface ItemRequest {
  id: number
  request_number: string
  bu_id: number
  warehouse_id: number | null
  warehouse_name: string | null
  requested_by: number | null
  requester_name: string | null
  subject: string
  description: string
  status: ItemRequestStatus
  // 'app' untuk web/Android; nama sistem lain untuk permintaan lewat API integrasi.
  source: string
  external_ref: string | null
  response_note: string | null
  handled_by: number | null
  handled_at: string | null
  created_at: string
  updated_at: string
}

export interface ItemRequestInput {
  description: string
  requester_name?: string | null
  warehouse_id?: number | null
}

export type ItemRequestListParams = {
  status?: string
  mine?: boolean
  warehouse_id?: number
  q?: string
  page?: number
  per_page?: number
}
