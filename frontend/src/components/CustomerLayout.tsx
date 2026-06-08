import React from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { logout } from '../services/authService';
import NotificationBell from './NotificationBell';

const CustomerLayout: React.FC = () => {
  const { isAuthenticated, user, roles, logout: clearAuth } = useAuthStore();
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

  const isStaff = (roles || []).some(r => ['Cinema Admin', 'Staff POS', 'Inventory Staff', 'System Manager'].includes(r));

  return (
    <div className="min-h-screen bg-cinemaPrimary font-sans">
      <header className="bg-black/80 backdrop-blur-md sticky top-0 z-50 border-b border-gray-800 shadow-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2 cursor-pointer">
            <h1 className="text-3xl font-black text-cinemaAccent tracking-tighter">
              CINEMA<span className="text-white">SYS</span>
            </h1>
          </Link>
          <nav className="hidden md:block relative z-50">
            <ul className="flex items-center space-x-6 text-sm font-bold uppercase tracking-wider">
              <li>
                <Link to="/" className="relative z-50 text-cinemaAccent cursor-pointer border-b-2 border-cinemaAccent py-2 px-2 flex items-center hover:text-white transition-colors">Lịch Chiếu</Link>
              </li>
              <li>
                <Link to="/vouchers" className="relative z-50 text-gray-300 hover:text-white cursor-pointer transition-colors py-2 px-2 flex items-center border-b-2 border-transparent hover:border-white">Khuyến Mãi</Link>
              </li>
              
              {!isAuthenticated ? (
                <li>
                  <Link to="/login" className="relative z-50 text-cinemaPrimary bg-cinemaAccent px-6 py-2 rounded hover:bg-yellow-400 transition-colors ml-4">Đăng Nhập</Link>
                </li>
              ) : (
                <>
                  <li>
                    <NotificationBell />
                  </li>
                  <li className="relative group">
                    <div className="text-cinemaAccent cursor-pointer flex items-center py-2 ml-2">
                      {user?.full_name || user?.email} <span className="ml-1 text-xs">▼</span>
                    </div>
                    
                    {/* Dropdown Menu Container */}
                    <div className="absolute right-0 top-full w-56 hidden group-hover:block z-50 pt-2">
                      {/* Cầu nối vật lý vô hình (Invisible Physical Bridge) để chuột không bao giờ bị rơi ra ngoài gap */}
                      <div className="absolute left-0 -top-4 w-full h-8 bg-transparent cursor-pointer"></div>
                      
                      <div className="bg-gray-800 rounded-lg shadow-2xl overflow-hidden border border-gray-700 relative">
                        <div className="px-4 py-2 text-xs text-gray-400 border-b border-gray-700">{(roles || []).join(', ')}</div>
                        <Link to="/profile" className="block px-4 py-3 text-sm text-white hover:bg-gray-700 transition-colors">Hồ Sơ Cá Nhân</Link>
                        {isStaff && (
                          <Link to="/admin" className="block px-4 py-3 text-sm text-white hover:bg-gray-700 transition-colors">Trang Quản Trị Nội Bộ</Link>
                        )}
                        <button onClick={handleLogout} className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-gray-700 transition-colors">Đăng Xuất</button>
                      </div>
                    </div>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </header>
      
      <main className="pb-12 min-h-[70vh]">
        <Outlet />
      </main>

      <footer className="bg-black py-10 border-t border-gray-900">
        <div className="container mx-auto px-4 text-center text-gray-600 text-sm">
          <p>&copy; {new Date().getFullYear()} Cinema Management System.</p>
        </div>
      </footer>
    </div>
  );
};

export default CustomerLayout;
