import type { ApiErrorBody } from '../types/common'

// Backend menjawab 402 kalau langganan company tidak mencakup aksi itu (berakhir, fitur di luar
// paket, kuota penuh). client.ts memancarkan event ini untuk setiap 402 supaya satu dialog global
// (SubscriptionRequiredDialog di Layout) bisa menawarkan "perpanjang / upgrade", di halaman mana pun
// asal error-nya. Pemanggil tetap menerima ApiError seperti biasa.
export const SUBSCRIPTION_REQUIRED_EVENT = 'warkas:subscription-required'

export type SubscriptionRequiredDetail = ApiErrorBody

export function emitSubscriptionRequired(body: ApiErrorBody) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<SubscriptionRequiredDetail>(SUBSCRIPTION_REQUIRED_EVENT, { detail: body }))
}
