import { useAuth } from './useAuth'

export type Role =
  | 'super-admin'
  | 'owner'
  | 'admin-bu'
  | 'admin-warehouse'
  | 'staff-gudang'
  | 'kasir-sales'
  | 'purchasing'
  | 'finance'

// Role level-staff yang kena fitur assign-per-warehouse (§17 frontend-integration-guide.md) —
// admin-bu/owner/super-admin TIDAK pernah kena ini, scope mereka tetap BU-wide (atau global).
// `admin-warehouse` (§28, 2026-09-21) MASUK di sini meski namanya mirip admin-bu — beda dari
// admin-bu, role ini justru DIRANCANG buat di-scope ke satu warehouse lewat mekanisme ini.
export const STAFF_ROLES: Role[] = ['admin-warehouse', 'staff-gudang', 'kasir-sales', 'purchasing', 'finance']

export type Resource =
  | 'warehouses'
  | 'items'
  | 'contacts'
  | 'inbounds'
  | 'outbounds'
  | 'stock-transfers'
  | 'stock-opnames'
  | 'sales'
  | 'purchases'
  | 'returns'
  | 'payments'
  | 'item-requests'

/**
 * Terjemahan matrix role §5 frontend-integration-guide.md. `complete`/`cancel` diperlakukan
 * sebagai bagian dari permission "bisa nulis" resource (guide cuma punya kolom terpisah untuk
 * approve/reject/submit, bukan complete/cancel) — lihat catatan Fase 12 di docs/progress-log.md.
 * Ini murni gating UI (tombol mana yang ditampilkan) — backend tetap validator akhir yang
 * sebenarnya lewat 403, jadi interpretasi ini aman walau kurang presisi di kasus tepi.
 *
 * `owner` (§14, 2026-09-08) SENGAJA tidak dimasukkan ke matrix manapun di bawah (write/approve/
 * submit) — backend nolak 403 tanpa kecuali buat role ini di semua endpoint tulis, jadi cukup
 * tidak pernah ditambahkan ke array Role[] manapun di sini; `canWrite`/`canApprove`/`canSubmit`
 * otomatis balikin false buat owner tanpa perlu baris pengecualian eksplisit.
 */
// `admin-warehouse` (§28, 2026-09-21): full write access to every day-to-day operational
// resource below EXCEPT `warehouses` — deliberately mirrors role-matrix.js's ALL_STAFF-based
// entries plus its own additions to items/contacts/sales/cash-sessions/purchases/payments.
// Not added to APPROVE_MATRIX (segregation of duty — same reasoning as staff-gudang today). The one
// exception — approving an INCOMING stock-transfer at a warehouse they hold (backend 2026-10-07) —
// depends on the specific transfer (destination/source/creator), so it is decided per document in
// StockTransferDetailPage, not by this role-only matrix.
const WRITE_MATRIX: Record<Resource, Role[]> = {
  warehouses: ['super-admin', 'admin-bu'],
  // Data master item (2026-10-12): hanya admin-bu dan purchasing yang boleh menambah, import, dan
  // mengubah item, supaya datanya konsisten. admin-warehouse dan staf lain hanya memakai/melihatnya.
  items: ['super-admin', 'admin-bu', 'purchasing'],
  contacts: ['super-admin', 'admin-bu', 'admin-warehouse', 'kasir-sales', 'purchasing'],
  inbounds: ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang', 'purchasing'],
  outbounds: ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang', 'kasir-sales'],
  'stock-transfers': ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang'],
  'stock-opnames': ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang'],
  sales: ['super-admin', 'admin-bu', 'admin-warehouse', 'kasir-sales'],
  purchases: ['super-admin', 'admin-bu', 'admin-warehouse', 'purchasing'],
  returns: ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang', 'kasir-sales'],
  // Update 2026-09-13 (§17 frontend-integration-guide.md): kasir-sales sekarang boleh POST
  // /api/payments juga (sebelumnya cuma admin-bu/finance) — biar kasir bisa nyelesain 1 transaksi
  // penuh (bikin sale → complete → catat bayar) tanpa admin-bu turun tangan tiap kali. Ke-lewat
  // waktu itu diimplementasikan di Fase 19 (diskon/kembalian/metode bayar) — matrix ini nggak
  // ikut di-update walau kodenya sendiri (PaymentFormModal dkk) udah dibangun buat kasir.
  payments: ['super-admin', 'admin-bu', 'admin-warehouse', 'finance', 'kasir-sales'],
  // Permintaan barang ke gudang (2026-10-24): semua peran kerja boleh mengajukan; owner hanya melihat.
  'item-requests': ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang', 'kasir-sales', 'purchasing', 'finance'],
}

const APPROVE_MATRIX: Partial<Record<Resource, Role[]>> = {
  // Terima barang pembelian ke stok (2026-10-14). Backend tambahan: admin-warehouse harus di-assign
  // ke gudang tujuan dan tidak boleh menyetujui pembelian yang ia buat sendiri (diputuskan per dokumen).
  purchases: ['super-admin', 'admin-bu', 'admin-warehouse'],
  'stock-transfers': ['super-admin', 'admin-bu'],
  'stock-opnames': ['super-admin', 'admin-bu'],
  returns: ['super-admin', 'admin-bu'],
}

const SUBMIT_MATRIX: Partial<Record<Resource, Role[]>> = {
  'stock-opnames': ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang'],
}

const HPP_ROLES: Role[] = ['super-admin', 'owner', 'admin-bu', 'admin-warehouse', 'purchasing', 'finance']

export function usePermissions() {
  const { user } = useAuth()
  const role = user?.role as Role | undefined

  function canWrite(resource: Resource): boolean {
    return !!role && WRITE_MATRIX[resource].includes(role)
  }

  function canApprove(resource: Resource): boolean {
    return !!role && (APPROVE_MATRIX[resource]?.includes(role) ?? false)
  }

  function canSubmit(resource: Resource): boolean {
    return !!role && (SUBMIT_MATRIX[resource]?.includes(role) ?? false)
  }

  // Halaman Import/Export Item: Export hanya membaca (backend membukanya untuk semua), jadi tetap
  // tersedia untuk peran yang dulu bisa membukanya; bagian Import-nya sendiri mengikuti canWrite('items').
  function canExportItems(): boolean {
    return !!role && ['super-admin', 'admin-bu', 'admin-warehouse', 'purchasing'].includes(role)
  }

  // Catat pengembalian dana dari supplier (pembelian dibatalkan / barang kurang) — sama seperti
  // backend `purchases.refund`.
  function canRefundPurchase(): boolean {
    return !!role && ['super-admin', 'admin-bu', 'admin-warehouse', 'finance'].includes(role)
  }

  // Sisi gudang pada permintaan barang (proses / penuhi / tolak) — sama seperti backend `item-requests.handle`.
  // Per permintaan, admin-warehouse/staff-gudang juga harus di-assign ke gudang tujuannya; backend yang memutuskan.
  function canHandleItemRequests(): boolean {
    return !!role && ['super-admin', 'admin-bu', 'admin-warehouse', 'staff-gudang'].includes(role)
  }

  function canViewHpp(): boolean {
    return !!role && HPP_ROLES.includes(role)
  }

  // Manajemen user (§13.2 frontend-roadmap.md) — resource di auth-backend, bukan warehouse-backend,
  // makanya tidak masuk WRITE_MATRIX di atas (itu khusus resource `/api/*`).
  function canManageUsers(): boolean {
    return role === 'super-admin' || role === 'admin-bu'
  }

  // Activity Logs — endpoint warehouse-backend sudah di-scope per BU (2026-09-09):
  // admin-bu lihat log BU-nya + grant, owner lihat log semua BU company-nya, super-admin semua.
  // Baris bu_id NULL cuma kelihatan super-admin. Akses log lintas-BU → 404 (bukan 403).
  // admin-warehouse (§28, 2026-09-21) ditambahkan — backend sudah otomatis mempersempit hasilnya
  // ke assignedWarehouseIds lewat mekanisme STAFF_ROLES yang sama, jadi aman ditampilkan: branch
  // head wajar lihat log warehouse-nya sendiri.
  function canViewActivityLogs(): boolean {
    return role === 'super-admin' || role === 'admin-bu' || role === 'owner' || role === 'admin-warehouse'
  }

  // Pemantauan lintas cabang (Perbandingan Cabang, Pantauan Selisih Kas) — backend
  // `/dashboard/branches` & `/dashboard/cash-variance` menolak 403 selain tiga role ini. Admin
  // cabang tunggal sengaja tidak masuk: dashboard biasa sudah cukup untuk satu gudang.
  function canViewOwnerInsights(): boolean {
    return role === 'super-admin' || role === 'owner' || role === 'admin-bu'
  }

  // Paket langganan (2026-11-29). Halaman "Langganan" (paket, pemakaian, tagihan) untuk pemegang
  // keputusan pembelian: owner dan admin-bu. Backend membuka GET /subscription untuk semua role, tapi
  // staf tidak perlu melihat harga/tagihan — mereka cukup melihat banner kalau langganan habis.
  function canViewSubscription(): boolean {
    return role === 'owner' || role === 'admin-bu'
  }

  // Back-office penagihan semua company (/api/admin/*) — super-admin saja, sama dengan backend.
  function canManageSubscriptions(): boolean {
    return role === 'super-admin'
  }

  return { role, userId: user?.id, canViewSubscription, canManageSubscriptions, canRefundPurchase, canHandleItemRequests, canWrite, canExportItems, canApprove, canSubmit, canViewHpp, canManageUsers, canViewActivityLogs, canViewOwnerInsights }
}
