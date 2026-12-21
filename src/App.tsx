import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import Layout from './routes/Layout'
import HealthCheckPage from './routes/HealthCheckPage'
import LoginPage from './routes/LoginPage'
import ForgotPasswordPage from './routes/ForgotPasswordPage'
import ResetPasswordPage from './routes/ResetPasswordPage'
import AccessNoticePage from './routes/AccessNoticePage'
import RequireAuth from './auth/RequireAuth'
import RequirePermission from './auth/RequirePermission'
import RequireWarehouseAccess from './auth/RequireWarehouseAccess'
import { usePermissions } from './auth/permissions'
import ProfilePage from './features/profile/ProfilePage'
import UserListPage from './features/users/UserListPage'
import WarehouseAssignmentsPage from './features/warehouseAssignments/WarehouseAssignmentsPage'
import WarehouseListPage from './features/warehouses/WarehouseListPage'
import WarehouseDetailPage from './features/warehouses/WarehouseDetailPage'
import ItemListPage from './features/items/ItemListPage'
import ItemDetailPage from './features/items/ItemDetailPage'
import ItemImportPage from './features/items/ItemImportPage'
import ContactListPage from './features/contacts/ContactListPage'
import StockListPage from './features/stocks/StockListPage'
import StockMutationListPage from './features/stockMutations/StockMutationListPage'
import CostLayerListPage from './features/costLayers/CostLayerListPage'
import InventoryTransactionListPage from './features/inventoryTransactions/InventoryTransactionListPage'
import InventoryTransactionFormPage from './features/inventoryTransactions/InventoryTransactionFormPage'
import InventoryTransactionDetailPage from './features/inventoryTransactions/InventoryTransactionDetailPage'
import InventoryTransactionPrintPage from './features/inventoryTransactions/InventoryTransactionPrintPage'
import ItemRequestListPage from './features/itemRequests/ItemRequestListPage'
import StockTransferListPage from './features/stockTransfers/StockTransferListPage'
import StockTransferFormPage from './features/stockTransfers/StockTransferFormPage'
import StockTransferDetailPage from './features/stockTransfers/StockTransferDetailPage'
import StockOpnameListPage from './features/stockOpnames/StockOpnameListPage'
import StockOpnameFormPage from './features/stockOpnames/StockOpnameFormPage'
import StockOpnameDetailPage from './features/stockOpnames/StockOpnameDetailPage'
import InvoiceListPage from './features/invoices/InvoiceListPage'
import InvoiceFormPage from './features/invoices/InvoiceFormPage'
import InvoiceDetailPage from './features/invoices/InvoiceDetailPage'
import PurchaseDetailPage from './features/purchases/PurchaseDetailPage'
import InvoicePrintPage from './features/invoices/InvoicePrintPage'
import AllInvoicesListPage from './features/invoices/AllInvoicesListPage'
import ReturnListPage from './features/returns/ReturnListPage'
import ReturnFormPage from './features/returns/ReturnFormPage'
import ReturnDetailPage from './features/returns/ReturnDetailPage'
import DashboardPage from './features/dashboard/DashboardPage'
import ActivityLogListPage from './features/activityLogs/ActivityLogListPage'
import CashSessionPage from './features/cashSessions/CashSessionPage'
import CashSessionHistoryPage from './features/cashSessions/CashSessionHistoryPage'
import BranchComparisonPage from './features/ownerInsights/BranchComparisonPage'
import CashVariancePage from './features/ownerInsights/CashVariancePage'
import StuckQueuePage from './features/ownerInsights/StuckQueuePage'
import ReceivablesPage from './features/ownerInsights/ReceivablesPage'
import UnusualActivityPage from './features/ownerInsights/UnusualActivityPage'
import NotificationListPage from './features/notifications/NotificationListPage'
import SubscriptionPage from './features/subscriptions/SubscriptionPage'
import { useI18n } from './i18n/useI18n'
import { useAuth } from './auth/useAuth'

// Hanya untuk pengunjung yang belum login; dimuat terpisah supaya aplikasi kasir tidak ikut mengunduhnya.
const LandingPage = lazy(() => import('./features/landing/LandingPage'))
const SignupPage = lazy(() => import('./features/signup/SignupPage'))
const VerifySignupPage = lazy(() => import('./features/signup/VerifySignupPage'))

/** `/`: yang sudah login langsung ke dashboard, selain itu halaman depan. */
function HomePage() {
  const { status } = useAuth()
  if (status === 'loading') return null
  return status === 'authenticated' ? <Navigate to="/dashboard" replace /> : <LandingPage />
}

export default function App() {
  const { t } = useI18n()
  const { canManageUsers, canViewActivityLogs, canViewOwnerInsights, canExportItems, canViewSubscription } = usePermissions()

  return (
    <BrowserRouter>
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/daftar" element={<SignupPage />} />
        <Route path="/daftar/verifikasi" element={<VerifySignupPage />} />
        <Route path="/health" element={<HealthCheckPage />} />
        <Route path="/login" element={<LoginPage />} />
        {/* §7A auth-backend-requirements.md — belum ada sesi, sama seperti /login. Satu endpoint
            POST /auth/reset-password dipakai buat 2 hal: link "lupa password" DAN link aktivasi
            user baru (set_password_token dari POST /users), makanya cuma 1 halaman /reset-password
            buat konsumsi token, bukan 2 halaman terpisah. */}
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route element={<RequireAuth />}>
          {/* Halaman notice buat staff yang belum di-assign ke warehouse mana pun (§17) — sengaja
              DI LUAR RequireWarehouseAccess di bawah, kalau tidak bakal loop redirect. */}
          <Route path="/access-notice" element={<AccessNoticePage />} />

          <Route element={<RequireWarehouseAccess />}>
            {/* Halaman cetak (invoice & surat jalan) sengaja di luar <Layout/> — tidak perlu
                sidebar/header/footer nyampur pas di-print jadi PDF. */}
            <Route path="/sales/:id/print" element={<InvoicePrintPage kind="sales" title={t('Sales')} />} />
            <Route path="/purchases/:id/print" element={<InvoicePrintPage kind="purchase" title={t('Purchase')} />} />
            <Route path="/inbounds/:id/print" element={<InventoryTransactionPrintPage kind="inbound" />} />
            <Route path="/outbounds/:id/print" element={<InventoryTransactionPrintPage kind="outbound" />} />

            <Route element={<Layout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              {/* Inbox notifikasi — self-scoped ke user login, tidak digating role (sama seperti Profile). */}
              <Route path="/notifications" element={<NotificationListPage />} />
              {/* Self-scoped (§20, 2026-09-13) — tidak ada gating permission, sama seperti
                  Profile: backend sendiri tidak mendokumentasikan pembatasan role buat buka sesi
                  kasir, dan endpoint `/cash-sessions/current` otomatis cuma balikin sesi milik
                  user yang login. */}
              <Route path="/cash-session" element={<CashSessionPage />} />
              {/* Riwayat Sesi Kasir — browse lintas user (endpoint `GET /cash-sessions` list,
                  ada dari Fase 22 tapi baru dipakai UI-nya sekarang), gating sama seperti
                  Activity Logs karena sama-sama data audit lintas user (super-admin/admin-bu/owner). */}
              <Route element={<RequirePermission allowed={canViewActivityLogs()} />}>
                <Route path="/cash-sessions/history" element={<CashSessionHistoryPage />} />
              </Route>

              {/* Pemantauan lintas cabang (2026-10-12) — backend /dashboard/branches &
                  /dashboard/cash-variance hanya untuk super-admin/owner/admin-bu. */}
              <Route element={<RequirePermission allowed={canViewOwnerInsights()} />}>
                <Route path="/branch-comparison" element={<BranchComparisonPage />} />
                <Route path="/cash-variance" element={<CashVariancePage />} />
                <Route path="/stuck-queue" element={<StuckQueuePage />} />
                <Route path="/receivables" element={<ReceivablesPage />} />
                <Route path="/unusual-activity" element={<UnusualActivityPage />} />
              </Route>

              {/* Paket langganan: owner/admin-bu melihat paket company-nya (dari billing) dan
                  pemakaian vs batasnya. Paket & tagihan diatur di admin center (billing). */}
              <Route element={<RequirePermission allowed={canViewSubscription()} />}>
                <Route path="/subscription" element={<SubscriptionPage />} />
              </Route>

              <Route element={<RequirePermission allowed={canManageUsers()} />}>
                <Route path="/users" element={<UserListPage />} />
                <Route path="/warehouse-assignments" element={<WarehouseAssignmentsPage />} />
              </Route>

              <Route path="/warehouses" element={<WarehouseListPage />} />
              <Route path="/warehouses/:id" element={<WarehouseDetailPage />} />
              <Route path="/items" element={<ItemListPage />} />
              {/* Import/export (§25-26) — halaman ini tetap bisa dibuka peran yang dulu bisa (Export itu
                  baca-saja); bagian Import-nya digating canWrite('items') (hanya admin-bu/purchasing)
                  dan pembatasan super-admin ditangani di dalam ItemImportPage sendiri. */}
              <Route element={<RequirePermission allowed={canExportItems()} />}>
                <Route path="/items/import" element={<ItemImportPage />} />
              </Route>
              <Route path="/items/:id" element={<ItemDetailPage />} />
              <Route path="/contacts" element={<ContactListPage />} />
              <Route path="/stocks" element={<StockListPage />} />
              <Route path="/stock-mutations" element={<StockMutationListPage />} />
              <Route path="/cost-layers" element={<CostLayerListPage />} />

              {/* Activity Logs di-scope per BU di backend (2026-09-09) — super-admin / admin-bu / owner. */}
              <Route element={<RequirePermission allowed={canViewActivityLogs()} />}>
                <Route path="/activity-logs" element={<ActivityLogListPage />} />
              </Route>

              <Route path="/inbounds" element={<InventoryTransactionListPage kind="inbound" title={t('Barang Masuk')} />} />
              <Route
                path="/inbounds/new"
                element={<InventoryTransactionFormPage kind="inbound" title={t('Barang Masuk')} />}
              />
              <Route
                path="/inbounds/:id"
                element={<InventoryTransactionDetailPage kind="inbound" title={t('Barang Masuk')} />}
              />
              <Route
                path="/inbounds/:id/edit"
                element={<InventoryTransactionFormPage kind="inbound" title={t('Barang Masuk')} />}
              />

              <Route
                path="/outbounds"
                element={<InventoryTransactionListPage kind="outbound" title={t('Barang Keluar')} />}
              />
              <Route
                path="/outbounds/new"
                element={<InventoryTransactionFormPage kind="outbound" title={t('Barang Keluar')} />}
              />
              <Route
                path="/outbounds/:id"
                element={<InventoryTransactionDetailPage kind="outbound" title={t('Barang Keluar')} />}
              />
              <Route
                path="/outbounds/:id/edit"
                element={<InventoryTransactionFormPage kind="outbound" title={t('Barang Keluar')} />}
              />

              <Route path="/item-requests" element={<ItemRequestListPage />} />
              <Route path="/stock-transfers" element={<StockTransferListPage />} />
              <Route path="/stock-transfers/new" element={<StockTransferFormPage />} />
              <Route path="/stock-transfers/:id" element={<StockTransferDetailPage />} />
              <Route path="/stock-transfers/:id/edit" element={<StockTransferFormPage />} />

              <Route path="/stock-opnames" element={<StockOpnameListPage />} />
              <Route path="/stock-opnames/new" element={<StockOpnameFormPage />} />
              <Route path="/stock-opnames/:id" element={<StockOpnameDetailPage />} />
              <Route path="/stock-opnames/:id/edit" element={<StockOpnameFormPage />} />

              <Route path="/sales" element={<InvoiceListPage kind="sales" title={t('Sales')} />} />
              <Route path="/sales/new" element={<InvoiceFormPage kind="sales" title={t('Sales')} />} />
              <Route path="/sales/:id" element={<InvoiceDetailPage kind="sales" title={t('Sales')} />} />
              <Route path="/sales/:id/edit" element={<InvoiceFormPage kind="sales" title={t('Sales')} />} />

              <Route path="/purchases" element={<InvoiceListPage kind="purchase" title={t('Purchase')} />} />
              <Route path="/purchases/new" element={<InvoiceFormPage kind="purchase" title={t('Purchase')} />} />
              <Route path="/purchases/:id" element={<PurchaseDetailPage />} />
              <Route path="/purchases/:id/edit" element={<InvoiceFormPage kind="purchase" title={t('Purchase')} />} />

              <Route path="/invoices" element={<AllInvoicesListPage />} />

              <Route path="/returns" element={<ReturnListPage />} />
              <Route path="/returns/new" element={<ReturnFormPage />} />
              <Route path="/returns/:id" element={<ReturnDetailPage />} />
              <Route path="/returns/:id/edit" element={<ReturnFormPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
