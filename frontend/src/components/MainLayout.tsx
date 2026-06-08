import React from 'react';
import { Outlet, NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { logout } from '../services/authService';

const MainLayout: React.FC = () => {
  const { user, roles, logout: clearAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      clearAuth();
      navigate('/login');
    } catch (e) {
      console.error(e);
    }
  };

  const hasRole = (r: string) => roles.includes(r) || roles.includes('System Manager');

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) => 
    `block py-2 px-4 rounded text-sm transition-all duration-300 ${isActive ? 'bg-gray-800 text-cinemaAccent font-bold shadow-[inset_4px_0_15px_-4px_rgba(234,179,8,0.4)] border-l-4 border-cinemaAccent' : 'text-gray-300 hover:bg-gray-800 hover:text-white hover:translate-x-1'}`;

  return (
    <div className="min-h-screen bg-gray-900 flex text-white font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-black border-r border-gray-800 flex flex-col">
        <div className="p-6 border-b border-gray-800">
          <h1 className="text-2xl font-black text-cinemaAccent tracking-tighter">
            CINEMA<span className="text-white">SYS</span>
          </h1>
          <p className="text-xs text-gray-500 mt-1">Quản trị nội bộ</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <Link to="/" className="block py-2 px-4 rounded hover:bg-gray-800 transition-colors text-gray-300 hover:text-white hover:translate-x-1">Về Trang chủ (App)</Link>

          {hasRole('Cinema Admin') && (
            <div className="mt-4">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-4">QUẢN TRỊ VIÊN</p>
              <NavLink to="/admin/dashboard" className={getNavLinkClass}>Dashboard</NavLink>
              <NavLink to="/admin/movies" className={getNavLinkClass}>Quản lý Phim</NavLink>
              <NavLink to="/admin/showtimes" className={getNavLinkClass}>Quản lý Lịch chiếu</NavLink>
              <NavLink to="/admin/rooms" className={getNavLinkClass}>Quản lý Phòng chiếu</NavLink>
              <NavLink to="/admin/users" className={getNavLinkClass}>Quản lý Tài khoản</NavLink>
              <NavLink to="/admin/vouchers" className={getNavLinkClass}>Mã Giảm Giá</NavLink>
              <NavLink to="/admin/shift-reports" className={getNavLinkClass}>Báo Cáo Chốt Ca</NavLink>
              <NavLink to="/admin/inventory-docs" className={getNavLinkClass}>Quản Lý Chứng Từ Kho</NavLink>
              <NavLink to="/admin/reviews" className={getNavLinkClass}>Quản Lý Bình Luận</NavLink>
              <NavLink to="/admin/reconciliation" className={getNavLinkClass}>Đối Soát & Báo Cáo</NavLink>
              <NavLink to="/admin/broadcast" className={({ isActive }) => `block py-2 px-4 rounded text-sm font-bold transition-all duration-300 ${isActive ? 'bg-red-900/40 text-red-400 shadow-[inset_4px_0_15px_-4px_rgba(248,113,113,0.4)] border-l-4 border-red-500' : 'text-gray-400 hover:bg-red-900/20 hover:text-red-400 hover:translate-x-1'}`}>Phát thanh Vệ tinh</NavLink>
            </div>
          )}

          {hasRole('Staff POS') && (
            <div className="mt-4">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-4">NHÂN VIÊN POS</p>
              <NavLink to="/pos/sell" className={getNavLinkClass}>Quầy Bán Vé</NavLink>
              <NavLink to="/pos/checkin" className={getNavLinkClass}>Soát Vé QR</NavLink>
            </div>
          )}

          {hasRole('Inventory Staff') && (
            <div className="mt-4">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 px-4">QUẢN LÝ KHO</p>
              <NavLink to="/inventory/products" className={getNavLinkClass}>Kho Bắp Nước</NavLink>
              <NavLink to="/inventory/receipts/new" className={getNavLinkClass}>Lập Phiếu Nhập</NavLink>
              <NavLink to="/inventory/issue/new" className={getNavLinkClass}>Xuất Kho / Hủy</NavLink>
              <NavLink to="/inventory/audit/new" className={getNavLinkClass}>Kiểm Kê Kho</NavLink>
              <NavLink to="/inventory/ledger" className={getNavLinkClass}>Thẻ Kho (Lịch Sử)</NavLink>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-gray-800">
          <div className="text-sm font-bold text-cinemaAccent truncate">{user?.full_name || user?.email}</div>
          <div className="text-xs text-gray-400 truncate mb-3">{roles.join(', ')}</div>
          <button onClick={handleLogout} className="w-full text-left text-sm text-red-400 hover:text-red-300 py-1 flex items-center">
             Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 bg-gray-900 p-8 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
