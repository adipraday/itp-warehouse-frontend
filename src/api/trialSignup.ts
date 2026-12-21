import type { AuthSession } from '../auth/authApi'
import { AuthApiError } from '../auth/authApi'
import { translate } from '../i18n/i18n'

// Pendaftaran trial mandiri (auth-backend). Semuanya tanpa sesi login.
const AUTH_BASE_URL = import.meta.env.VITE_AUTH_API_URL as string

export class SignupError extends AuthApiError {
  /** Nama field yang ditolak validasi server (422). */
  fields: string[]

  constructor(message: string, code: string, status: number, fields: string[]) {
    super(message, code, status)
    this.fields = fields
  }
}

interface AuthResponse {
  success?: boolean
  message?: string
  code?: string
  details?: { path?: string }[]
  data?: unknown
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${AUTH_BASE_URL}/auth/trial-signups${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new SignupError(translate('Server tidak bisa dihubungi. Periksa koneksi internet Anda.'), 'NETWORK', 0, [])
  })
  const json = (await res.json().catch(() => null)) as AuthResponse | null
  if (!res.ok || json?.success === false) {
    const fields = Array.isArray(json?.details) ? json.details.flatMap((d) => (d.path ? [d.path] : [])) : []
    const message = json?.message ?? translate('Request gagal dengan status {status}', { status: res.status })
    throw new SignupError(message, json?.code ?? 'AUTH_ERROR', res.status, fields)
  }
  return json?.data as T
}

export interface TrialSignupInput {
  business_name: string
  name: string
  email: string
  phone: string
  accept_terms: true
  terms_version: string
  source?: string
  /** Umpan bot: tidak terlihat di form, manusia tidak pernah mengisinya. */
  website?: string
}

/** Jawabannya selalu sama, terdaftar atau belum. Pemilik kotak masuk yang diberi tahu lewat e-mail. */
export const requestTrialSignup = (body: TrialSignupInput) => post<unknown>('', body)

export const checkTrialSignup = (token: string) =>
  post<{ business_name: string; name: string; email: string }>('/check', { token })

export const completeTrialSignup = (token: string, password: string) => post<AuthSession>('/complete', { token, password })
