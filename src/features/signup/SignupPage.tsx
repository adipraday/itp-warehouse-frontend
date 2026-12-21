import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { TextField } from '../../components/FormField'
import { SignupError, requestTrialSignup } from '../../api/trialSignup'
import { getPublicPlans } from '../../api/publicPlans'
import { useAuth } from '../../auth/useAuth'
import { PRIVACY_URL, TERMS_URL, TERMS_VERSION } from '../../config/legal'
import { SUPPORT_EMAIL } from '../../config/company'
import { useI18n } from '../../i18n/useI18n'
import { tk } from '../../i18n/i18n'
import { SignupShell } from './SignupShell'

const FIELD_ERRORS: Record<string, string> = {
  business_name: tk('Isi 2–150 karakter, tanpa tautan.'),
  name: tk('Isi 2–150 karakter, tanpa tautan.'),
  email: tk('Alamat e-mail tidak valid.'),
  phone: tk('Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.'),
}

function LegalLink({ url, children }: { url: string; children: ReactNode }) {
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
      {children}
    </a>
  ) : (
    <>{children}</>
  )
}

export default function SignupPage() {
  const { t } = useI18n()
  const { status } = useAuth()
  const [params] = useSearchParams()
  const [businessName, setBusinessName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [website, setWebsite] = useState('')

  const catalog = useQuery({ queryKey: ['public-plans'], queryFn: getPublicPlans, staleTime: 5 * 60_000 })
  const days = catalog.data?.trial?.days
  const source = (params.get('utm_source') ?? params.get('source'))?.trim().slice(0, 100)

  const signup = useMutation({
    mutationFn: () =>
      requestTrialSignup({
        business_name: businessName.trim(),
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        accept_terms: true,
        terms_version: TERMS_VERSION,
        source: source || undefined,
        website: website || undefined,
      }),
  })
  const error = signup.error instanceof SignupError ? signup.error : null
  const fieldError = (field: string) => (error?.fields.includes(field) ? FIELD_ERRORS[field] : undefined)

  if (status === 'authenticated') return <Navigate to="/dashboard" replace />

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    signup.mutate()
  }

  if (signup.isSuccess) {
    return (
      <SignupShell title={t('Cek e-mail Anda')}>
        <p className="text-sm text-slate-600">
          {t('Kami mengirim tautan ke {email}. Buka tautan itu untuk membuat password dan mulai memakai Warkas.', { email: email.trim() })}
        </p>
        <p className="mt-3 text-sm text-slate-500">{t('Tidak ada? Periksa folder spam, atau pastikan alamatnya benar lalu kirim lagi.')}</p>
        <button
          type="button"
          onClick={() => signup.reset()}
          className="mt-6 w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {t('Ubah data atau kirim lagi')}
        </button>
      </SignupShell>
    )
  }

  return (
    <SignupShell
      title={days ? t('Coba Warkas gratis {days} hari', { days }) : t('Coba Warkas gratis')}
      subtitle={t('Tanpa kartu kredit. Gudang pertama Anda langsung siap.')}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField
          label={t('Nama usaha')}
          required
          autoFocus
          minLength={2}
          maxLength={150}
          autoComplete="organization"
          value={businessName}
          error={fieldError('business_name')}
          onChange={(e) => setBusinessName(e.target.value)}
        />
        <TextField
          label={t('Nama Anda')}
          required
          minLength={2}
          maxLength={150}
          autoComplete="name"
          value={name}
          error={fieldError('name')}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label={t('Email')}
          type="email"
          required
          maxLength={150}
          autoComplete="email"
          value={email}
          error={fieldError('email')}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label={t('Nomor WhatsApp')}
          type="tel"
          required
          autoComplete="tel"
          placeholder="0812 3456 7890"
          value={phone}
          error={fieldError('phone')}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="absolute -left-[9999px]" aria-hidden="true">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5" />
          <span>
            {t('Saya setuju dengan')} <LegalLink url={TERMS_URL}>{t('Syarat Layanan')}</LegalLink> {t('dan')}{' '}
            <LegalLink url={PRIVACY_URL}>{t('Kebijakan Privasi')}</LegalLink>.
          </span>
        </label>

        {error && error.fields.length === 0 && (
          <p role="alert" className="text-sm text-red-600">
            {error.code === 'TRIAL_SIGNUP_CLOSED'
              ? t('Pendaftaran mandiri sedang ditutup. Hubungi kami di {email}.', { email: SUPPORT_EMAIL })
              : error.message}
          </p>
        )}
        <button
          type="submit"
          disabled={signup.isPending}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {signup.isPending ? t('Mengirim...') : t('Daftar')}
        </button>
        <p className="text-center text-sm text-slate-500">
          {t('Sudah punya akun?')}{' '}
          <Link to="/login" className="text-blue-600 hover:underline">
            {t('Masuk')}
          </Link>
        </p>
      </form>
    </SignupShell>
  )
}
