import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import ShiftClosingModal from './pos/ShiftClosingModal';

const PosLayout: React.FC = () => {
  const { user, roles, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isClosingModalOpen, setIsClosingModalOpen] = useState(false);
  const [isLogoutPromptOpen, setIsLogoutPromptOpen] = useState(false);

  const handleLogoutClick = () => {
    setIsLogoutPromptOpen(true);
  };

  const handleCloseShiftAndLogout = () => {
    setIsLogoutPromptOpen(false);
    setIsClosingModalOpen(true);
  };

  const handleDirectLogout = () => {
    setIsLogoutPromptOpen(false);
    logout();
    navigate('/login');
  };

  const handleConfirmLogout = () => {
    setIsClosingModalOpen(false);
    logout();
    navigate('/login');
  };

  const navItemClass = (path: string) => `block w-full text-left px-6 py-4 border-b border-gray-800 transition-colors ${
    location.pathname === path ? 'bg-cinemaAccent/10 text-cinemaAccent font-bold border-r-4 border-r-cinemaAccent' : 'text-gray-300 hover:bg-gray-800'
  }`;

  return (
    <div className="flex h-screen bg-gray-900 font-sans overflow-hidden">
      {/* Sidebar POS */}
      <div className="w-64 bg-[#0B0F19] flex flex-col border-r border-gray-800 shadow-xl z-10">
        <div className="p-6 border-b border-gray-800">
          <Link to="/pos">
            <h1 className="text-2xl font-black text-cinemaAccent tracking-tight flex flex-col leading-none">
              CINEMASYS
              <span className="text-[10px] text-gray-500 tracking-[0.2em] mt-1">POS TERMINAL</span>
            </h1>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 mt-4 mb-2">NGhiệp vụ</div>
          <Link to="/pos" className={navItemClass('/pos')}>🎟️ Bán Vé & Nước</Link>
          <Link to="/pos/checkin" className={navItemClass('/pos/checkin')}>🎫 Soát Vé (Camera)</Link>
          <Link to="/pos/history" className={navItemClass('/pos/history')}>📜 Lịch sử Giao dịch</Link>
          <button 
            onClick={() => setIsClosingModalOpen(true)}
            className="block w-full text-left px-6 py-4 border-b border-gray-800 transition-colors text-gray-300 hover:bg-gray-800"
          >
            📊 Báo Cáo Chốt Ca
          </button>
        </div>

        <div className="p-4 border-t border-gray-800 bg-black/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center font-bold text-cinemaAccent">
              {(user?.full_name || 'Staff').charAt(0)}
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="text-sm font-bold text-white truncate">{user?.full_name}</div>
              <div className="text-xs text-gray-400 truncate">{roles.join(', ')}</div>
            </div>
          </div>
          <button onClick={handleLogoutClick} className="mt-4 w-full bg-red-900/30 hover:bg-red-900/60 text-red-400 text-sm font-semibold py-2 rounded transition-colors">
            Đăng Xuất
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden bg-[#111827]">
        <main className="flex-1 overflow-x-hidden overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {isLogoutPromptOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 rounded-xl max-w-sm w-full border border-gray-700 shadow-2xl overflow-hidden flex flex-col">
            <div className="p-6 text-center">
              <div className="w-12 h-12 bg-red-900/50 rounded-full flex items-center justify-center mx-auto mb-4 text-red-500 text-2xl font-bold">
                !
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Xác nhận đăng xuất</h2>
              <p className="text-sm text-gray-400">Bạn có muốn nộp báo cáo chốt ca trước khi rời khỏi hệ thống không?</p>
            </div>
            <div className="p-4 bg-gray-800/50 flex flex-col gap-2">
              <button onClick={handleCloseShiftAndLogout} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold transition-colors">
                Xem Báo Cáo Chốt Ca
              </button>
              <button onClick={handleDirectLogout} className="w-full py-2.5 bg-gray-700 hover:bg-red-600 text-white rounded font-bold transition-colors">
                Đăng xuất Không chốt ca
              </button>
              <button onClick={() => setIsLogoutPromptOpen(false)} className="w-full py-2.5 bg-transparent hover:bg-gray-800 text-gray-400 rounded font-bold transition-colors mt-2">
                Hủy (Quay lại)
              </button>
            </div>
          </div>
        </div>
      )}

      <ShiftClosingModal
        isOpen={isClosingModalOpen}
        onClose={() => setIsClosingModalOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};

export default PosLayout;
