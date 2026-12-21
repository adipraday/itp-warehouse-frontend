import { Link } from 'react-router-dom'
import type { PublicCatalog, PublicPlan } from '../../api/publicPlans'
import { SUPPORT_EMAIL } from '../../config/company'
import { planMailto } from './contact'

const RECOMMENDED = 'Bisnis'
const DESCRIPTIONS: Record<string, string> = {
  Starter: 'Untuk satu toko atau gudang: stok, barang masuk dan keluar, kasir.',
  Cabang: 'Untuk usaha yang mulai punya cabang dan perlu memindahkan stok antar gudang.',
  Bisnis: 'Untuk beberapa cabang yang dipantau pemilik dari satu layar.',
  Enterprise: 'Tanpa batas, termasuk integrasi API/ERP.',
}
const LIMITS = [
  ['max_warehouses', 'Gudang'],
  ['max_users', 'User'],
  ['max_items', 'Item (SKU)'],
  ['max_business_units', 'Business unit'],
] as const
const BASE_FEATURES = [
  'Stok, barang masuk & keluar, opname',
  'Kasir / POS, penjualan & pembelian',
  'Invoice, pembayaran, retur',
  'Laporan, HPP FIFO, export Excel & PDF',
]
const EXTRA_FEATURES = [
  ['stock_transfers', 'Transfer stok antar gudang'],
  ['owner_insights', 'Pemantauan owner semua cabang'],
  ['integrations', 'Integrasi API / ERP'],
] as const

const rupiah = (value: number) => `Rp ${Math.round(value).toLocaleString('id-ID')}`

function Mark({ on }: { on: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={on ? 'M20 6L9 17l-5-5' : 'M6 12h12'} />
    </svg>
  )
}

function PlanCard({ plan, trialPath }: { plan: PublicPlan; trialPath: string | null }) {
  const best = plan.name === RECOMMENDED
  const features = plan.entitlements?.features ?? []
  const buttonClass = `btn ${best ? 'btn-primary' : 'btn-outline'}`

  return (
    <div className={`plan${best ? ' best' : ''}`}>
      {best && <span className="badge">Direkomendasikan</span>}
      <h3>{plan.name}</h3>
      <p className="desc">{DESCRIPTIONS[plan.name] ?? ''}</p>
      <div className="price">
        <b>{rupiah(plan.base_price)}</b>
        <span>/ bulan</span>
        {plan.per_bu_price > 0 && <span>+ {rupiah(plan.per_bu_price)} per business unit</span>}
      </div>
      <ul className="limits">
        {LIMITS.map(([key, label]) => {
          const limit = plan.entitlements?.[key]
          return (
            <li key={key}>
              <span>{label}</span>
              <b>{limit == null ? 'Tak terbatas' : limit.toLocaleString('id-ID')}</b>
            </li>
          )
        })}
      </ul>
      <ul className="feats">
        {BASE_FEATURES.map((label) => (
          <li key={label}>
            <Mark on />
            {label}
          </li>
        ))}
        {EXTRA_FEATURES.map(([key, label]) => {
          const on = features.includes(key)
          return (
            <li key={key} className={on ? undefined : 'off'}>
              <Mark on={on} />
              {label}
            </li>
          )
        })}
      </ul>
      {trialPath && plan.name !== 'Enterprise' ? (
        <Link to={trialPath} className={buttonClass}>
          Coba gratis
        </Link>
      ) : (
        <a href={planMailto(plan.name)} className={buttonClass}>
          Hubungi kami
        </a>
      )}
    </div>
  )
}

export function PlanCards({ catalog, failed, signupPath }: { catalog?: PublicCatalog; failed: boolean; signupPath: string }) {
  // Lebih baik tanpa harga daripada menampilkan harga salinan yang mungkin sudah berubah.
  if (failed || catalog?.plans.length === 0) {
    return (
      <p className="plans-note">
        Daftar harga sedang tidak bisa dimuat. Hubungi kami di <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> untuk harga terbaru.
      </p>
    )
  }
  if (!catalog) return <p className="plans-note">Memuat harga...</p>
  return (
    <div className="plans">
      {catalog.plans.map((plan) => (
        <PlanCard key={plan.name} plan={plan} trialPath={catalog.trial ? signupPath : null} />
      ))}
    </div>
  )
}
