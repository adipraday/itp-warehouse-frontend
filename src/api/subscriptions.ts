import { apiGet } from './client'
import type { ApiDetailResponse } from '../types/common'
import type { CompanySubscription } from '../types/subscription'

// Paket company user yang login: langganan di billing, fitur, dan pemakaian vs batas paket.
// super-admin → 400 NO_COMPANY.
export function getMySubscription() {
  return apiGet<ApiDetailResponse<CompanySubscription>>('/subscription')
}
