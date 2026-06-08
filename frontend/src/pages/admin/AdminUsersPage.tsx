import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchUsers = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_users');
      setUsers(res || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleChangeRole = async (email: string, newRole: string) => {
    if(!window.confirm(`Thay đổi quyền thành ${newRole}?`)) return;
    try {
      await api.post('/api/method/cinema_management.api.admin_api.update_user_role', { email, role: newRole });
      fetchUsers();
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    }
  };

  const handleToggleLogin = async (email: string, enabled: number) => {
    try {
      await api.post('/api/method/cinema_management.api.admin_api.toggle_user_login', { email, enabled });
      fetchUsers();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    }
  };

  const handleToggleComment = async (email: string, blockComments: number) => {
    try {
      await api.post('/api/method/cinema_management.api.admin_api.toggle_user_comment', { email, block_comments: blockComments });
      fetchUsers();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    }
  };

  const filteredUsers = users.filter(u => 
    (u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) || '') ||
    (u.email?.toLowerCase().includes(searchTerm.toLowerCase()) || '')
  );

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="mb-8 border-b border-gray-800 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Quản Lý Nhân Sự & Khách Hàng</h2>
          <p className="text-gray-400 mt-2">Phân quyền, cấp chức vụ và theo dõi trạng thái thành viên</p>
        </div>
        <div className="relative">
          <input 
            type="text" 
            placeholder="Tìm kiếm Email hoặc Tên..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-black border border-gray-700 text-white rounded-lg pl-10 pr-4 py-2 focus:outline-none focus:border-cyan-500 w-full md:w-72"
          />
          <svg className="w-5 h-5 text-gray-500 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl">
        <table className="w-full text-left">
          <thead className="bg-black/50 text-gray-400">
            <tr>
              <th className="p-4">Tài khoản</th>
              <th className="p-4">Vai trò (Role)</th>
              <th className="p-4">Hạng Loyalty</th>
              <th className="p-4">Điểm</th>
              <th className="p-4">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {filteredUsers.map(u => (
              <tr key={u.email} className="hover:bg-gray-800/50 transition-colors">
                <td className="p-4">
                  <div className="font-bold text-white">{u.full_name}</div>
                  <div className="text-sm text-gray-400">{u.email}</div>
                </td>
                <td className="p-4">
                  <select 
                    value={u.cinema_role || 'Customer'}
                    onChange={(e) => handleChangeRole(u.email, e.target.value)}
                    className="bg-black border border-gray-700 p-2 rounded text-sm text-white outline-none focus:border-cyan-500 w-40"
                  >
                    <option value="Customer">Customer</option>
                    <option value="Cinema POS">Cinema POS</option>
                    <option value="Cinema Warehouse">Cinema Warehouse</option>
                    <option value="Cinema Admin">Cinema Admin</option>
                  </select>
                </td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded text-xs font-bold ${
                    u.loyalty_tier === 'Kim Cương' ? 'bg-purple-900/50 text-purple-400 border border-purple-700' :
                    u.loyalty_tier === 'Vàng' ? 'bg-yellow-900/50 text-yellow-400 border border-yellow-700' :
                    u.loyalty_tier === 'Bạc' ? 'bg-gray-700 text-gray-300 border border-gray-500' :
                    'bg-orange-900/30 text-orange-400 border border-orange-800'
                  }`}>
                    {u.loyalty_tier || 'Đồng'}
                  </span>
                </td>
                <td className="p-4 font-mono font-bold text-green-400">{u.loyalty_points || 0}</td>
                <td className="p-4">
                  <div className="flex gap-2 flex-wrap">
                    <button 
                      onClick={() => handleToggleLogin(u.email, u.enabled ? 0 : 1)}
                      className={`px-3 py-1.5 rounded text-xs font-bold transition-colors ${u.enabled ? 'bg-gray-800 text-gray-300 hover:bg-red-900/50 hover:text-red-400' : 'bg-red-900/50 text-red-500 border border-red-900'}`}
                    >
                      {u.enabled ? 'Khóa Đăng nhập' : 'Mở Đăng nhập'}
                    </button>
                    <button 
                      onClick={() => handleToggleComment(u.email, u.block_comments ? 0 : 1)}
                      className={`px-3 py-1.5 rounded text-xs font-bold transition-colors ${u.block_comments ? 'bg-orange-900/50 text-orange-500 border border-orange-900' : 'bg-gray-800 text-gray-300 hover:bg-orange-900/50 hover:text-orange-400'}`}
                    >
                      {u.block_comments ? 'Bỏ Chặn BL' : 'Chặn Bình luận'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default AdminUsersPage;
