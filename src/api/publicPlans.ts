// Katalog paket untuk pengunjung yang belum login. Sumbernya billing (admin center → Billing → Plan):
// hanya plan aktif yang dicentang "Tampilkan di halaman depan".
const BILLING_URL = import.meta.env.VITE_BILLING_API_URL as string | undefined

export interface PublicPlan {
  name: string
  base_price: number
  per_bu_price: number
  entitlements: {
    max_warehouses?: number | null
    max_users?: number | null
    max_items?: number | null
    max_business_units?: number | null
    features?: string[]
  } | null
}

export interface PublicCatalog {
  plans: PublicPlan[]
  prices_include_tax: boolean
  /** null = pendaftaran trial sedang tidak ditawarkan. */
  trial: { days: number; plan_name: string } | null
}

export async function getPublicPlans(): Promise<PublicCatalog> {
  if (!BILLING_URL) throw new Error('VITE_BILLING_API_URL belum diisi')
  const res = await fetch(`${BILLING_URL}/public/plans?service_code=warehouse`)
  if (!res.ok) throw new Error(`Katalog paket gagal dimuat (${res.status})`)
  return ((await res.json()) as { data: PublicCatalog }).data
}
