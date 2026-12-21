import { SUPPORT_EMAIL } from '../../config/company'

export const DEMO_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Minta demo Warkas')}`

export function planMailto(planName: string): string {
  const body = `Halo tim Warkas,\n\nSaya tertarik dengan paket ${planName}.\nNama usaha:\nJumlah gudang/cabang:\nNo. WhatsApp:\n`
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Berlangganan Warkas, paket ${planName}`)}&body=${encodeURIComponent(body)}`
}
