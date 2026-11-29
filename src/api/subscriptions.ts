import { apiGet, apiPost, apiPut } from './client'
import type { ApiDetailResponse, ApiListResponse } from '../types/common'
import type {
  CompanySubscription,
  CreateSubscriptionInvoiceInput,
  PlanInput,
  SetSubscriptionInput,
  SubscriptionInvoice,
  SubscriptionInvoiceStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../types/subscription'

// Katalog paket — publik di backend; include_inactive hanya berlaku untuk super-admin.
export function listPlans(includeInactive = false) {
  return apiGet<{ data: SubscriptionPlan[] }>('/subscription-plans', { include_inactive: includeInactive || undefined })
}

// Langganan company milik user yang login (owner, admin-bu, staf). super-admin → 400 NO_COMPANY.
export function getMySubscription() {
  return apiGet<ApiDetailResponse<CompanySubscription>>('/subscription')
}

export function listMySubscriptionInvoices(params: { page?: number; status?: SubscriptionInvoiceStatus }) {
  return apiGet<ApiListResponse<SubscriptionInvoice>>('/subscription/invoices', params)
}

// ---- super-admin

export function createPlan(body: PlanInput) {
  return apiPost<ApiDetailResponse<SubscriptionPlan>>('/subscription-plans', body)
}

export function updatePlan(id: number, body: PlanInput) {
  return apiPut<ApiDetailResponse<SubscriptionPlan>>(`/subscription-plans/${id}`, body)
}

export function listCompanySubscriptions(params: { page?: number; status?: SubscriptionStatus; plan_id?: number }) {
  return apiGet<ApiListResponse<CompanySubscription>>('/admin/subscriptions', params)
}

// Membuka company yang belum punya langganan otomatis memulai trial-nya.
export function getCompanySubscription(companyId: number) {
  return apiGet<ApiDetailResponse<CompanySubscription>>(`/admin/subscriptions/${companyId}`)
}

export function setCompanySubscription(companyId: number, body: SetSubscriptionInput) {
  return apiPut<ApiDetailResponse<CompanySubscription>>(`/admin/subscriptions/${companyId}`, body)
}

export function createSubscriptionInvoice(companyId: number, body: CreateSubscriptionInvoiceInput) {
  return apiPost<ApiDetailResponse<SubscriptionInvoice>>(`/admin/subscriptions/${companyId}/invoices`, body)
}

export function listSubscriptionInvoices(params: { page?: number; status?: SubscriptionInvoiceStatus; company_id?: number }) {
  return apiGet<ApiListResponse<SubscriptionInvoice>>('/admin/subscription-invoices', params)
}

export function confirmSubscriptionInvoice(id: number, body: { payment_reference?: string | null; paid_at?: string }) {
  return apiPost<ApiDetailResponse<SubscriptionInvoice>>(`/admin/subscription-invoices/${id}/confirm`, body)
}

export function cancelSubscriptionInvoice(id: number, notes?: string) {
  return apiPost<ApiDetailResponse<SubscriptionInvoice>>(`/admin/subscription-invoices/${id}/cancel`, {
    notes: notes || null,
  })
}
