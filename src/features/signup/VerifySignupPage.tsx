import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { TextField } from '../../components/FormField'
import { SignupError, checkTrialSignup, completeTrialSignup } from '../../api/trialSignup'
import { provisionDefaultWarehouse } from '../../api/warehouses'
import * as authStore from '../../auth/authStore'
import { useI18n } from '../../i18n/useI18n'
import { translate } from '../../i18n/i18n'
import { SignupShell } from './SignupShell'

/** Aturan yang sama dengan auth-backend (strongPassword). */
function passwordProblem(password: string): string | null {
  if (password.length < 8 || password.length > 72) return translate('Password harus 8–72 karakter.')
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return translate('Password harus berisi huruf besar, huruf kecil, dan angka.')
  }
  return null
}

function codeOf(error: unknown): string {
  return error instanceof SignupError ? error.code : ''
}

function DeadLink({ error }: { error: unknown }) {
  const { t } = useI18n()
  const code = codeOf(error)
  const active = code === 'TRIAL_ALREADY_COMPLETED'
  const message = active
    ? t('Akun Anda sudah aktif. Silakan masuk.')
    : code === 'TRIAL_LINK_INVALID' || !(error instanceof Error)
      ? t('Tautan ini tidak berlaku atau sudah kedaluwarsa. Daftar lagi untuk mendapat tautan baru.')
      : error.message

  return (
    <>
      <p className="text-sm text-slate-600">{message}</p>
      <Link
        to={active ? '/login' : '/daftar'}
        className="mt-6 block w-full rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-blue-700"
      >
        {active ? t('Ke Halaman Login') : t('Daftar lagi')}
      </Link>
    </>
  )
}

/** Tujuan tautan di e-mail pendaftaran: buat password, lalu langsung masuk. */
export default function VerifySignupPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [problem, setProblem] = useState('')

  const check = useQuery({
    queryKey: ['trial-signup', token],
    queryFn: () => checkTrialSignup(token),
    enabled: token !== '',
    // Hanya gangguan jaringan yang diulang; tautan mati tetap mati.
    retry: (count, error) => count < 1 && error instanceof SignupError && error.status === 0,
    staleTime: Infinity,
  })

  const complete = useMutation({
    mutationFn: async () => {
      const session = await completeTrialSignup(token, password)
      authStore.setSession({ accessToken: session.access_token, refreshToken: session.refresh_token, user: session.user })
      // Akunnya sudah jadi di titik ini. Kalau gudang gagal dibuat, dashboard menawarkannya lagi.
      if (session.user.bu_id != null) await provisionDefaultWarehouse(session.user.bu_id).catch(() => undefined)
    },
    onSuccess: () => navigate('/dashboard', { replace: true }),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const issue = passwordProblem(password) ?? (password === confirm ? null : translate('Konfirmasi password tidak cocok.'))
    setProblem(issue ?? '')
    if (!issue) complete.mutate()
  }

  const dead = ['TRIAL_ALREADY_COMPLETED', 'TRIAL_LINK_INVALID'].includes(codeOf(complete.error))

  if (token === '' || check.isError || dead) {
    return (
      <SignupShell title={t('Tautan pendaftaran')}>
        <DeadLink error={complete.error ?? check.error} />
      </SignupShell>
    )
  }
  if (!check.data) {
    return (
      <SignupShell title={t('Tautan pendaftaran')}>
        <p className="text-center text-sm text-slate-400">{t('Memuat...')}</p>
      </SignupShell>
    )
  }

  return (
    <SignupShell title={t('Halo {name}, buat password Anda', { name: check.data.name })} subtitle={check.data.business_name}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField label={t('Email')} type="email" autoComplete="username" value={check.data.email} readOnly disabled />
        <TextField
          label={t('Password')}
          type="password"
          required
          autoFocus
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <TextField
          label={t('Ulangi password')}
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <p className="text-xs text-slate-400">{t('Minimal 8 karakter, dengan huruf besar, huruf kecil, dan angka.')}</p>
        {(problem || complete.error) && (
          <p role="alert" className="text-sm text-red-600">
            {problem || complete.error?.message}
          </p>
        )}
        <button
          type="submit"
          disabled={complete.isPending}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {complete.isPending ? t('Menyiapkan akun...') : t('Mulai pakai Warkas')}
        </button>
      </form>
    </SignupShell>
  )
}
