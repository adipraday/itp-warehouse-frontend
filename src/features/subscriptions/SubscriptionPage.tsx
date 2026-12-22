import { ErrorState } from '../../components/ErrorState'
import { usePermissions } from '../../auth/permissions'
import { BILLING_PORTAL_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from '../../config/company'
import { useI18n } from '../../i18n/useI18n'
import { formatDate } from '../../utils/date'
import type { CompanySubscription } from '../../types/subscription'
import { PlanChoice } from './PlanChoice'
import { UsageBars } from './UsageBars'
import { useMySubscription } from './useMySubscription'
import { ALL_FEATURES, BASE_FEATURES, FEATURE_LABELS } from './subscriptionLabels'

// Paket company (owner, admin-bu). Paket, harga, dan tagihan diatur di billing (admin center):
// halaman ini menampilkan paket yang sedang dipakai, fitur, dan pemakaian vs batasnya. Paket pertama
// setelah trial dipilih & dibayar di sini (PlanChoice); selebihnya lewat Portal Tagihan dan tim kami.

function upgradeMailto(current: CompanySubscription) {
  const subject = `[Warkas] Ganti paket — company #${current.company_id}`
  const body = [
    `Company ID: ${current.company_id}`,
    `Paket saat ini: ${current.subscription?.plan_name ?? '-'}`,
    'Paket yang diinginkan:',
  ].join('\n')
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

function Check({ on }: { on: boolean }) {
  return on ? (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5 10h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export default function SubscriptionPage() {
  const { t } = useI18n()
  const { role } = usePermissions()
  const { data, isError, error, isLoading } = useMySubscription()
  const current = data?.data
  const subscription = current?.subscription ?? null
  const trialExpired = subscription?.access === 'read_only'

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold text-slate-900">{t('Paket Langganan')}</h1>

      {isError ? (
        <ErrorState error={error} />
      ) : isLoading || !current ? (
        <p className="text-sm text-slate-500">{t('Memuat...')}</p>
      ) : (
        <>
          {!current.billing_available && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              {t('Data paket dari sistem tagihan sedang tidak bisa dimuat. Pemakaian di bawah tetap terbaru; coba buka lagi nanti.')}
            </div>
          )}

          <section className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t('Paket saat ini')}</p>
                {subscription ? (
                  <>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      <span className="text-2xl font-semibold text-slate-900">{subscription.plan_name}</span>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          trialExpired
                            ? 'bg-red-100 text-red-700'
                            : subscription.status === 'active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : subscription.status === 'trial'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {trialExpired
                          ? t('Masa coba habis')
                          : subscription.status === 'active'
                            ? t('Aktif')
                            : subscription.status === 'trial'
                              ? t('Masa coba')
                              : t('Ditangguhkan')}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      {subscription.status !== 'trial'
                        ? t('Berlangganan sejak {date}', { date: formatDate(subscription.started_on) })
                        : trialExpired
                          ? t('Masa coba berakhir {date}. Data tetap bisa dilihat; pilih paket untuk melanjutkan.', { date: formatDate(subscription.trial_ends_on) })
                          : t('Masa coba sampai {date}. Belum ada tagihan selama masa coba.', { date: formatDate(subscription.trial_ends_on) })}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-slate-600">
                    {current.billing_available
                      ? t('Company ini belum terdaftar di paket mana pun. Hubungi kami untuk memilih paket.')
                      : '-'}
                  </p>
                )}

                <ul className="mt-5 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
                  {BASE_FEATURES.map((label) => (
                    <li key={label} className="flex gap-2 text-slate-700">
                      <Check on />
                      {t(label)}
                    </li>
                  ))}
                  {ALL_FEATURES.map((feature) => {
                    const on = current.features.includes(feature)
                    return (
                      <li key={feature} className={`flex gap-2 ${on ? 'text-slate-700' : 'text-slate-400'}`}>
                        <Check on={on} />
                        {t(FEATURE_LABELS[feature])}
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div>
                <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">{t('Pemakaian')}</p>
                <UsageBars usage={current.usage} />
              </div>
            </div>
          </section>

          {subscription && <PlanChoice onTrial={subscription.status === 'trial'} trialExpired={trialExpired} />}

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">{t('Tagihan & pembayaran')}</h2>
              {role === 'owner' ? (
                <>
                  <p className="mt-1 text-sm text-slate-500">
                    {t('Tagihan dikirim ke email Anda setiap bulan. Lihat, unduh, dan bayar tagihan di Portal Tagihan.')}
                  </p>
                  <a
                    href={BILLING_PORTAL_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    {t('Buka Portal Tagihan')}
                  </a>
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-500">
                  {t('Tagihan dikirim ke e-mail kontak penagihan company Anda, lengkap dengan link bayar.')}
                </p>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">{t('Ganti atau upgrade paket')}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {t('Butuh gudang, item, atau fitur lebih? Hubungi kami: {email} · {phone}', { email: SUPPORT_EMAIL, phone: SUPPORT_PHONE })}
              </p>
              <a
                href={upgradeMailto(current)}
                className="mt-4 inline-block rounded-md border border-blue-600 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
              >
                {t('Minta ganti paket')}
              </a>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
