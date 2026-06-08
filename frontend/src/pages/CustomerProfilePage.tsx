import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { fetchMyTickets } from '../services/customerService';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const CustomerProfilePage: React.FC = () => {
  const { user, isAuthenticated } = useAuthStore();
  const [tickets, setTickets] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>({ loyalty_points: 0, loyalty_tier: 'MEMBER' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    const loadData = async () => {
      try {
        const [data, profileRes] = await Promise.all([
          fetchMyTickets(),
          api.get('/api/method/cinema_management.api.customer_api.get_my_profile')
        ]);
        setTickets(data);
        if (profileRes && profileRes.data) {
          setProfile(profileRes.data);
        } else if (profileRes) {
          setProfile(profileRes);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [isAuthenticated, navigate]);

  if (loading) return <div className="text-center py-20 text-white">Đang tải...</div>;

  const totalPoints = profile.loyalty_points || 0;
  const currentTier = profile.loyalty_tier || 'MEMBER';

  return (
    <div className="container mx-auto px-4 py-8 text-white">
      <div className="flex flex-col md:flex-row gap-8">
        
        {/* Cột trái: Thông tin thẻ thành viên */}
        <div className="md:w-1/3">
          <div className="bg-gradient-to-br from-gray-800 to-gray-900 p-6 rounded-2xl border border-gray-700 shadow-2xl relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-40 h-40 bg-cinemaAccent/10 rounded-full blur-2xl"></div>
            
            <h3 className="text-lg font-bold text-gray-400 mb-2">Thẻ Thành Viên</h3>
            <h2 className="text-2xl font-black text-cinemaAccent mb-6">{user?.full_name || user?.email}</h2>
            
            <div className="bg-black/50 rounded-xl p-4 mb-6">
              <div className="flex justify-between mb-2 text-sm">
                <span className="text-gray-400">Hạng Thẻ</span>
                <span className="font-bold text-yellow-500">{currentTier}</span>
              </div>
              <div className="flex justify-between mb-2 text-sm">
                <span className="text-gray-400">Điểm Tích Lũy</span>
                <span className="font-bold">{totalPoints} Point</span>
              </div>
            </div>

            <div className="mb-2 flex justify-between text-xs text-gray-400">
              <span>0</span>
              <span>1000 (SILVER)</span>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mb-4 overflow-hidden">
              <div className="bg-cinemaAccent h-2 rounded-full" style={{ width: `${Math.min((totalPoints) / 1000 * 100, 100)}%` }}></div>
            </div>
            <p className="text-xs text-center text-gray-500">Bạn còn thiếu {1000 - totalPoints} điểm để lên hạng Bạc</p>
          </div>
        </div>

        {/* Cột phải: Lịch sử vé */}
        <div className="md:w-2/3">
          <h3 className="text-2xl font-bold mb-6 border-b border-gray-800 pb-2">Vé Của Tôi</h3>
          
          {tickets.length === 0 ? (
            <div className="bg-gray-900 p-8 rounded-xl text-center border border-gray-800">
              <p className="text-gray-400">Bạn chưa mua vé nào.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {tickets.map((t, idx) => {
                const date = new Date(t.showtime_date);
                return (
                  <div key={idx} className="bg-gray-900 p-6 rounded-xl border border-gray-800 flex flex-col sm:flex-row items-center gap-6 relative overflow-hidden">
                    <div className="absolute left-0 top-0 bottom-0 w-2 bg-cinemaAccent"></div>
                    
                    {/* Giả lập QR Code */}
                    <div className="w-24 h-24 bg-white p-2 rounded flex-shrink-0 flex items-center justify-center">
                       <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${t.qr_code}`} alt="QR Code" className="w-full h-full object-contain" />
                    </div>

                    <div className="flex-1">
                      <h4 className="text-xl font-bold text-white mb-2">{t.movie_title}</h4>
                      <div className="grid grid-cols-2 gap-y-2 text-sm">
                        <div>
                          <p className="text-gray-500 text-xs uppercase">Thời gian</p>
                          <p className="font-semibold text-cinemaAccent">{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {date.toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs uppercase">Ghế ({t.ticket_count} vé)</p>
                          <p className="font-semibold">{t.seats}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs uppercase">Mã vé (Order)</p>
                          <p className="font-mono text-gray-300">{t.qr_code}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs uppercase">Trạng thái</p>
                          <p className="font-semibold text-green-500">Thành công</p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        
      </div>
    </div>
  );
};

export default CustomerProfilePage;
