import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import MovieDetailsPage from './pages/MovieDetailsPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import UnauthorizedPage from './pages/UnauthorizedPage';
import SeatSelectionPage from './pages/SeatSelectionPage';
import CheckoutPage from './pages/CheckoutPage';
import CustomerProfilePage from './pages/CustomerProfilePage';
import VouchersPage from './pages/VouchersPage';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/MainLayout';
import CustomerLayout from './components/CustomerLayout';
import PosLayout from './components/PosLayout';
import PosTicketingPage from './pages/pos/PosTicketingPage';
import PosCheckinPage from './pages/pos/PosCheckinPage';
import PosHistoryPage from './pages/pos/PosHistoryPage';
import InventoryDashboardPage from './pages/inventory/InventoryDashboardPage';
import ReceiptFormPage from './pages/inventory/ReceiptFormPage';
import IssueFormPage from './pages/inventory/IssueFormPage';
import AuditFormPage from './pages/inventory/AuditFormPage';
import StockLedgerPage from './pages/inventory/StockLedgerPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminMoviesPage from './pages/admin/AdminMoviesPage';
import AdminShowtimesPage from './pages/admin/AdminShowtimesPage';
import AdminBroadcastPage from './pages/admin/AdminBroadcastPage';
import AdminRoomsPage from './pages/admin/AdminRoomsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminVouchersPage from './pages/admin/AdminVouchersPage';
import AdminShiftReportsPage from './pages/admin/AdminShiftReportsPage';
import AdminInventoryDocsPage from './pages/admin/AdminInventoryDocsPage';
import AdminReviewsPage from './pages/admin/AdminReviewsPage';
import AdminReconciliationPage from './pages/admin/AdminReconciliationPage';
import VnPayReturnPage from './pages/VnPayReturnPage';
import GlobalBroadcastNotification from './components/GlobalBroadcastNotification';
import { useAuthStore } from './store/authStore';

// Main application routing

function App() {
  const { roles } = useAuthStore();

  // Logic điều hướng mặc định cho staff khi vào trang nội bộ
  const getDefaultInternalRoute = () => {
    const safeRoles = roles || [];
    if (safeRoles.includes('Cinema Admin') || safeRoles.includes('System Manager')) return '/admin/dashboard';
    if (safeRoles.includes('Staff POS')) return '/pos/sell';
    if (safeRoles.includes('Inventory Staff')) return '/inventory/products';
    return '/unauthorized';
  };

  return (
    <Router>
      <GlobalBroadcastNotification />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Internal Staff Routes */}
        <Route path="/pos" element={<ProtectedRoute allowedRoles={['Staff POS']}><PosLayout /></ProtectedRoute>}>
          <Route index element={<PosTicketingPage />} />
          <Route path="checkin" element={<PosCheckinPage />} />
          <Route path="history" element={<PosHistoryPage />} />
        </Route>

        {/* Public / Customer Routes */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/vouchers" element={<VouchersPage />} />
          <Route path="/movie/:movieName" element={<MovieDetailsPage />} />
          <Route path="/showtime/:showtimeId/seats" element={<SeatSelectionPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/profile" element={<CustomerProfilePage />} />
          <Route path="/vnpay-return" element={<VnPayReturnPage />} />
        </Route>

        {/* Admin Routes */}
        <Route path="/admin" element={<ProtectedRoute allowedRoles={['Cinema Admin', 'Staff POS', 'Inventory Staff']}><MainLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to={getDefaultInternalRoute()} replace />} />

          {/* Admin */}
          <Route path="dashboard" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminDashboardPage /></ProtectedRoute>} />
          <Route path="movies" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminMoviesPage /></ProtectedRoute>} />
          <Route path="showtimes" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminShowtimesPage /></ProtectedRoute>} />
          <Route path="rooms" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminRoomsPage /></ProtectedRoute>} />
          <Route path="users" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminUsersPage /></ProtectedRoute>} />
          <Route path="vouchers" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminVouchersPage /></ProtectedRoute>} />
          <Route path="broadcast" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminBroadcastPage /></ProtectedRoute>} />
          <Route path="shift-reports" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminShiftReportsPage /></ProtectedRoute>} />
          <Route path="inventory-docs" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminInventoryDocsPage /></ProtectedRoute>} />
          <Route path="reviews" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminReviewsPage /></ProtectedRoute>} />
          <Route path="reconciliation" element={<ProtectedRoute allowedRoles={['Cinema Admin']}><AdminReconciliationPage /></ProtectedRoute>} />
        </Route>


        <Route path="/inventory" element={<ProtectedRoute allowedRoles={['Inventory Staff']}><MainLayout /></ProtectedRoute>}>
          <Route path="products" element={<InventoryDashboardPage />} />
          <Route path="receipts/new" element={<ReceiptFormPage />} />
          <Route path="issue/new" element={<IssueFormPage />} />
          <Route path="audit/new" element={<AuditFormPage />} />
          <Route path="ledger" element={<StockLedgerPage />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
