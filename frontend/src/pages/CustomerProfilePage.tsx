import React, { useState, useEffect, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { useAuthStore } from '../store/authStore';
import { fetchMyTickets } from '../services/customerService';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

class ErrorBoundary extends Component<{children: ReactNode}, {hasError: boolean, error: Error | null, errorInfo: ErrorInfo | null}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-10 bg-black min-h-screen text-red-500 font-mono">
          <h1 className="text-2xl font-bold mb-4">React Rendering Error</h1>
          <p className="mb-4">{this.state.error && this.state.error.toString()}</p>
          <pre className="text-xs bg-gray-900 p-4 rounded overflow-auto max-h-screen">
            {this.state.errorInfo && this.state.errorInfo.componentStack}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const CustomerProfilePage: React.FC = () => {
  const { user, isAuthenticated } = useAuthStore();
  const [tickets, setTickets] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>({ loyalty_points: 0, loyalty_tier: 'MEMBER' });
  const [loading, setLoading] = useState(true);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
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

  const totalPoints = profile.loyalty_points || 0;
  const currentTier = profile.loyalty_tier || 'MEMBER';

  // Nhóm vé theo ngày chiếu một cách an toàn
  const safeTickets = Array.isArray(tickets) ? tickets : [];
  
  const groupedTickets = useMemo(() => {
    return safeTickets.reduce((acc, t) => {
      try {
        const dateObj = t.showtime_date ? new Date(t.showtime_date) : new Date();
        if (isNaN(dateObj.getTime())) {
          if (!acc["InvalidDate"]) acc["InvalidDate"] = [];
          acc["InvalidDate"].push(t);
          return acc;
        }
        
        const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
        if (!acc[dateStr]) acc[dateStr] = [];
        acc[dateStr].push(t);
        return acc;
      } catch (e) {
        return acc;
      }
    }, {} as Record<string, any[]>);
  }, [safeTickets]);

  const sortedDates = useMemo(() => {
    return Object.keys(groupedTickets).sort((a, b) => {
      if (a === "InvalidDate") return 1;
      if (b === "InvalidDate") return -1;
      return new Date(b).getTime() - new Date(a).getTime();
    });
  }, [groupedTickets]);

  // Tự động mở tab ngày gần nhất
  useEffect(() => {
    if (sortedDates.length > 0 && expandedDate === null) {
      setExpandedDate(sortedDates[0]);
    }
  }, [sortedDates, expandedDate]);

  if (loading) return <div className="text-center py-20 text-white">Đang tải...</div>;

  return (
    <ErrorBoundary>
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
          
          {safeTickets.length === 0 ? (
            <div className="bg-gray-900 p-8 rounded-xl text-center border border-gray-800">
              <p className="text-gray-400">Bạn chưa mua vé nào.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedDates.map(dateStr => {
                let displayDate = "Không xác định";
                if (dateStr !== "InvalidDate") {
                   try {
                     const d = new Date(dateStr);
                     if (!isNaN(d.getTime())) {
                       displayDate = d.toLocaleDateString('vi-VN');
                     }
                   } catch(e) {}
                }
                const isExpanded = expandedDate === dateStr;
                
                return (
                  <div key={dateStr} className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
                    {/* Header: Click to toggle */}
                    <div 
                      className="p-4 bg-gray-800/50 cursor-pointer flex justify-between items-center hover:bg-gray-800 transition-colors"
                      onClick={() => setExpandedDate(isExpanded ? null : dateStr)}
                    >
                      <h4 className="font-bold text-lg text-white">Ngày chiếu: <span className="text-cinemaAccent">{displayDate}</span></h4>
                      <div className="text-gray-400 font-bold">
                        {isExpanded ? '▼' : '▶'}
                      </div>
                    </div>
                    
                    {/* Content: List of tickets */}
                    {isExpanded && (
                      <div className="p-4 space-y-4 border-t border-gray-800">
                        {groupedTickets[dateStr].map((t: any, idx: number) => {
                          let timeString = "00:00";
                          try {
                            if (t.showtime_date) {
                              const d = new Date(t.showtime_date);
                              if (!isNaN(d.getTime())) {
                                timeString = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                              }
                            }
                          } catch(e) {}

                          return (
                            <div key={idx} className="bg-gray-900 p-4 rounded-xl border border-gray-700 flex flex-col sm:flex-row items-center gap-6 relative overflow-hidden">
                              <div className="absolute left-0 top-0 bottom-0 w-2 bg-cinemaAccent"></div>
                              
                              {/* Giả lập QR Code */}
                              <div className="w-20 h-20 bg-white p-2 rounded flex-shrink-0 flex items-center justify-center">
                                 <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${t.qr_code}`} alt="QR Code" className="w-full h-full object-contain" />
                              </div>

                              <div className="flex-1 w-full">
                                <h4 className="text-lg font-bold text-white mb-2">{t.movie_title || 'Vé'}</h4>
                                <div className="grid grid-cols-2 gap-y-2 text-sm">
                                  <div>
                                    <p className="text-gray-500 text-xs uppercase">Thời gian</p>
                                    <p className="font-semibold text-cinemaAccent">{timeString}</p>
                                  </div>
                                  <div>
                                    <p className="text-gray-500 text-xs uppercase">Ghế ({t.ticket_count} vé)</p>
                                    <p className="font-semibold">{t.seats}</p>
                                  </div>
                                  <div>
                                    <p className="text-gray-500 text-xs uppercase">Mã vé (Order)</p>
                                    <p className="font-mono text-gray-300 text-xs">{t.qr_code}</p>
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
                );
              })}
            </div>
          )}
        </div>
        
      </div>
    </div>
    </ErrorBoundary>
  );
};

export default CustomerProfilePage;
