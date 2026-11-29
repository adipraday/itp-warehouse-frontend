// Paket langganan (warehouse-backend docs/subscriptions.md, 2026-11-29). Langganan dihitung per
// company: satu company = satu paket aktif; BU, gudang, user, dan item dihitung bersama.

export type PlanFeature = 'stock_transfers' | 'owner_insights' | 'integrations'
export type QuotaResource = 'business_units' | 'warehouses' | 'users' | 'items'
export type BillingCycle = 'MONTHLY' | 'YEARLY'
export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'CANCELLED'
// `state` = status + jam: GRACE = periode habis tapi masih dalam masa tenggang (masih boleh tulis),
// EXPIRED / CANCELLED = hanya baca.
export type SubscriptionState = 'TRIAL' | 'ACTIVE' | 'GRACE' | 'EXPIRED' | 'CANCELLED'
export type SubscriptionInvoiceStatus = 'PENDING' | 'PAID' | 'CANCELLED'

/** null = tak terbatas. */
export type PlanLimits = Record<QuotaResource, number | null>

export interface SubscriptionPlan {
  id: number
  code: string
  name: string
  description: string | null
  price_monthly: string
  price_yearly: string | null
  limits: PlanLimits
  features: PlanFeature[]
  is_active: boolean
  sort_order: number
}

export interface UsageEntry {
  used: number
  limit: number | null
  remaining: number | null
}

export interface CompanySubscription {
  company_id: number
  company_name: string | null
  status: SubscriptionStatus
  state: SubscriptionState
  writable: boolean
  billing_cycle: BillingCycle | 'TRIAL'
  current_period_start: string
  current_period_end: string
  days_remaining: number
  grace_days: number
  notes: string | null
  plan: SubscriptionPlan
  /** Tidak ada di daftar langganan super-admin, hanya di detail. */
  usage?: Record<QuotaResource, UsageEntry>
}

export interface SubscriptionInvoice {
  id: number
  invoice_number: string | null
  company_id: number
  plan_id: number
  plan_code: string
  plan_name: string
  billing_cycle: BillingCycle
  amount: string
  status: SubscriptionInvoiceStatus
  due_date: string | null
  payment_reference: string | null
  paid_at: string | null
  period_start: string | null
  period_end: string | null
  notes: string | null
  created_at: string
}

export interface PlanInput {
  code?: string
  name?: string
  description?: string | null
  price_monthly?: number
  price_yearly?: number | null
  limits?: Partial<PlanLimits>
  features?: PlanFeature[]
  is_active?: boolean
  sort_order?: number
}

export interface SetSubscriptionInput {
  plan_code?: string
  status?: SubscriptionStatus
  billing_cycle?: BillingCycle | 'TRIAL'
  current_period_start?: string
  current_period_end?: string
  company_name?: string | null
  notes?: string | null
}

export interface CreateSubscriptionInvoiceInput {
  plan_code: string
  billing_cycle: BillingCycle
  amount?: number
  due_date?: string
  notes?: string | null
}
