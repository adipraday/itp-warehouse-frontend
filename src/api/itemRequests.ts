import { apiGet, apiPost } from './client'
import type { ApiDetailResponse, ApiListResponse } from '../types/common'
import type { ItemRequest, ItemRequestInput, ItemRequestListParams } from '../types/itemRequest'

export function listItemRequests(params: ItemRequestListParams) {
  return apiGet<ApiListResponse<ItemRequest>>('/item-requests', params)
}

export function getItemRequest(id: number) {
  return apiGet<ApiDetailResponse<ItemRequest>>(`/item-requests/${id}`)
}

export function createItemRequest(body: ItemRequestInput) {
  return apiPost<ApiDetailResponse<ItemRequest>>('/item-requests', body)
}

// Sisi gudang: diproses → dipenuhi, atau ditolak (catatan wajib).
export function changeItemRequestStatus(id: number, status: 'IN_PROGRESS' | 'FULFILLED' | 'REJECTED', note?: string) {
  return apiPost<ApiDetailResponse<ItemRequest>>(`/item-requests/${id}/status`, { status, note: note || null })
}

export function cancelItemRequest(id: number, note?: string) {
  return apiPost<ApiDetailResponse<ItemRequest>>(`/item-requests/${id}/cancel`, { note: note || null })
}
