import { apiDelete, apiGet, apiPost, apiPut } from './client'
import type { QrisPreview, QrisProfile, QrisProfileInput } from '../types/qris'

export function listQrisProfiles(params?: { bu_id?: number }) {
  return apiGet<{ data: QrisProfile[] }>('/qris-profiles', params)
}

// QRIS yang ditampilkan kasir untuk warehouse ini: punya warehouse itu sendiri, kalau tidak ada
// pakai default BU, kalau tidak ada juga `null`.
export function getWarehouseQris(warehouseId: number) {
  return apiGet<{ data: QrisProfile | null }>(`/qris-profiles/warehouse/${warehouseId}`)
}

export function previewQris(qrString: string) {
  return apiPost<{ data: QrisPreview }>('/qris-profiles/preview', { qr_string: qrString })
}

export function saveQrisProfile(body: QrisProfileInput) {
  return apiPut<{ data: QrisProfile }>('/qris-profiles', body)
}

export function deleteQrisProfile(id: number) {
  return apiDelete<{ data: { id: number } }>(`/qris-profiles/${id}`)
}
