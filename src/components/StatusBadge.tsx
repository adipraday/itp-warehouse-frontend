import { useI18n } from '../i18n/useI18n'

const STATUS_STYLES: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  SUBMITTED: 'bg-amber-100 text-amber-700',
  APPROVED: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  CANCELLED: 'bg-red-100 text-red-700',
  REJECTED: 'bg-red-100 text-red-700',
  UNPAID: 'bg-red-100 text-red-700',
  PARTIAL: 'bg-amber-100 text-amber-700',
  PAID: 'bg-emerald-100 text-emerald-700',
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  SUSPENDED: 'bg-red-100 text-red-700',
  // Sesi kasir (§20 frontend-integration-guide.md) — OPEN = sesi lagi jalan (biru, beda dari
  // hijau ACTIVE biar tidak ketuker "aktif = selesai/baik" di Riwayat Sesi Kasir).
  OPEN: 'bg-blue-100 text-blue-700',
  CLOSED: 'bg-slate-100 text-slate-700',
  USED: 'bg-slate-100 text-slate-700',
  REVOKED: 'bg-red-100 text-red-700',
  // Hold/resume Sales (§22 frontend-integration-guide.md) — bukan status dokumen sungguhan (sale
  // yang ditahan tetap DRAFT), cuma indikator visual tambahan.
  DITAHAN: 'bg-amber-100 text-amber-700',
  // Permintaan barang (OPEN/REJECTED/CANCELLED memakai warna yang sudah ada di atas).
  IN_PROGRESS: 'bg-amber-100 text-amber-700',
  FULFILLED: 'bg-emerald-100 text-emerald-700',
  // Pembelian: tahap persetujuan gudang (turunan dari status + receipt_status, bukan status dokumen).
  'MENUNGGU PERSETUJUAN': 'bg-amber-100 text-amber-700',
  'DITERIMA SEBAGIAN': 'bg-blue-100 text-blue-700',
  // Tagihan langganan (PAID/CANCELLED memakai warna di atas) dan status langganan.
  PENDING: 'bg-amber-100 text-amber-700',
  TRIAL: 'bg-blue-100 text-blue-700',
}

export function StatusBadge({ status }: { status: string }) {
  // Kode status (COMPLETED, PAID, ...) tampil apa adanya; hanya label berbahasa Indonesia yang diterjemahkan.
  const { t } = useI18n()
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700'
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold tracking-wide ${style}`}
    >
      {t(status)}
    </span>
  )
}
