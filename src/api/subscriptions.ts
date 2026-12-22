import { apiGet, apiPost } from './client'
import type { ApiDetailResponse } from '../types/common'
import type { CompanySubscription, PlanChoice } from '../types/subscription'

// Paket company user yang login: langganan di billing, fitur, dan pemakaian vs batas paket.
// super-admin → 400 NO_COMPANY.
export function getMySubscription() {
  return apiGet<ApiDetailResponse<CompanySubscription>>('/subscription')
}

// Paket yang bisa dipilih saat trial dan tagihan yang harus dibayar. null = server ini tidak menyediakannya.
export function getPlanChoice() {
  return apiGet<ApiDetailResponse<PlanChoice | null>>('/subscription/plans')
}

// Billing langsung menerbitkan tagihannya dan mengirimnya lewat e-mail.
export function choosePlan(planId: number) {
  return apiPost<ApiDetailResponse<PlanChoice>>('/subscription/plan', { plan_id: planId })
}
