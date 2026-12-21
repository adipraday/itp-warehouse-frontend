// Paket langganan. Harga, langganan, dan tagihan ada di billing-api (admin center); warehouse-backend
// hanya membaca batasan paket dari sana dan menegakkannya (backend docs/subscriptions.md).

export type PlanFeature = 'stock_transfers' | 'owner_insights' | 'integrations'
export type QuotaResource = 'business_units' | 'warehouses' | 'users' | 'items'

export interface UsageEntry {
  used: number
  /** null = tak terbatas. */
  limit: number | null
  remaining: number | null
}

export interface BillingSubscription {
  id: number
  status: 'active' | 'paused' | 'trial'
  plan_id: number
  plan_name: string
  started_on: string
  ended_on: string | null
  /** Hari terakhir trial (inklusif). */
  trial_ends_on?: string | null
  /** Sisa hari setelah hari ini: 0 di hari terakhir (masih akses penuh). null kalau bukan trial. */
  trial_days_left?: number | null
  /** `read_only` = trial habis: semua penulisan dijawab 402 SUBSCRIPTION_TRIAL_EXPIRED. */
  access?: 'full' | 'read_only'
}

export interface CompanySubscription {
  company_id: number
  /** false = billing tidak bisa dihubungi / belum dikonfigurasi. */
  billing_available: boolean
  /** null = company belum berlangganan di billing. */
  subscription: BillingSubscription | null
  /** false = tidak ada batasan yang ditegakkan. */
  limited: boolean
  features: PlanFeature[]
  usage: Record<QuotaResource, UsageEntry>
}
