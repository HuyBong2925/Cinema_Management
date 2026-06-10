import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchSeatMap } from '../services/customerService';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import { io } from 'socket.io-client';

const SeatSelectionPage: React.FC = () => {
  const { showtimeId } = useParams<{ showtimeId: string }>();
  const [seats, setSeats] = useState<any[]>([]);
  const [showtimeInfo, setShowtimeInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSeats, setSelectedSeats] = useState<any[]>([]);
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const isProceedingToCheckoutRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    
    const loadSeats = async () => {
      try {
        if (!showtimeId) return;
        // Release abandoned seats first
        await api.get('/api/method/cinema_management.api.customer_api.cancel_my_pending_orders', { params: { showtime_name: showtimeId } });
        
        // Fetch showtime info and seat map in parallel
        const [seatsData, infoRes] = await Promise.all([
          fetchSeatMap(showtimeId),
          api.get('/api/method/cinema_management.api.customer_api.get_showtime_info', { params: { showtime_name: showtimeId } })
        ]);
        
        setSeats(seatsData);
        if (infoRes && (infoRes as any).status === 'success') {
          setShowtimeInfo((infoRes as any).data);
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi khi tải dữ liệu');
      } finally {
        setLoading(false);
      }
    };
    loadSeats();
    
    // Socket.io connection - direct to Frappe Socket.IO port
    const socket = io(`http://${window.location.hostname}:9000/cinema.localhost`, { 
      path: '/socket.io', 
      withCredentials: true 
    });
    
    socket.on('connect_error', (err) => console.error('Socket.io connect error:', err.message));
    
    if (showtimeId) {
      socket.emit('task_subscribe', `showtime_${showtimeId}`);
    }
    
    socket.on('seat_status_changed', (data: any) => {
      if (data.showtime === showtimeId) {
        setSeats(prev => prev.map(s => s.name === data.seat_id ? { ...s, status: data.status } : s));
      }
    });

    return () => {
      if (showtimeId) {
        socket.emit('task_unsubscribe', `showtime_${showtimeId}`);
        if (!isProceedingToCheckoutRef.current) {
          api.post('/api/method/cinema_management.api.customer_api.release_my_seat_locks', { showtime_name: showtimeId }).catch(console.error);
        }
      }
      socket.disconnect();
    };
  }, [showtimeId, isAuthenticated, navigate]);

  const handleSeatClick = async (seat: any) => {
    const isSelected = selectedSeats.find(s => s.name === seat.name);
    
    if (isSelected) {
      // Bỏ chọn: gọi API unlock
      try {
        await api.post('/api/method/cinema_management.api.customer_api.toggle_seat_lock', {
          showtime_name: showtimeId,
          seat_id: seat.name,
          action: 'unlock'
        });
        setSelectedSeats(selectedSeats.filter(s => s.name !== seat.name));
        setSeats(seats.map(s => s.name === seat.name ? { ...s, status: 'Empty' } : s));
      } catch (err) {
        console.error("Lỗi khi bỏ chọn ghế", err);
      }
    } else {
      if (seat.status !== 'Empty') return;
      if (selectedSeats.length >= 8) {
        alert("Chỉ được chọn tối đa 8 ghế cho mỗi giao dịch.");
        return;
      }
      // Chọn: gọi API lock
      try {
        const res: any = await api.post('/api/method/cinema_management.api.customer_api.toggle_seat_lock', {
          showtime_name: showtimeId,
          seat_id: seat.name,
          action: 'lock'
        });
        if (res && res.status === 'success') {
          setSelectedSeats([...selectedSeats, seat]);
          setSeats(seats.map(s => s.name === seat.name ? { ...s, status: 'Booking' } : s));
        } else {
          alert(res.message);
        }
      } catch (err: any) {
        alert(err.message || err.response?.data?.message || 'Có lỗi xảy ra khi giữ ghế');
      }
    }
  };

  const handleProceed = () => {
    isProceedingToCheckoutRef.current = true;
    navigate('/checkout', { state: { showtimeId, selectedSeats } });
  };

  if (loading) return <div className="text-center py-20 text-white">Đang tải sơ đồ ghế...</div>;
  if (error) return <div className="text-center py-20 text-red-500">{error}</div>;

  return (
    <div className="container mx-auto px-4 py-8 text-white">
      <h2 className="text-3xl font-black text-cinemaAccent mb-6 text-center">Chọn Ghế</h2>
      
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-2/3 bg-gray-900 p-8 rounded-xl border border-gray-800">
          <div className="w-full h-12 bg-gradient-to-b from-gray-300 to-transparent mb-12 rounded-t-[50%] opacity-20 flex items-center justify-center">
            <span className="text-gray-400 tracking-[1em] font-bold">SCREEN</span>
          </div>

          {/* Grid ghế theo Hàng & Lối đi */}
          <div className="flex flex-col gap-4">
            {Array.from(new Set(seats.map(s => s.row_char))).sort().map(row => {
              const rowSeats = seats.filter(s => s.row_char === row).sort((a,b) => a.seat_number - b.seat_number);
              return (
                <div key={row} className="flex justify-center items-center gap-2">
                  <div className="w-6 text-center font-bold text-gray-500 mr-4 text-xl">{row}</div>
                  
                  {rowSeats.map((seat, index) => {
                    const isSelected = selectedSeats.find(s => s.name === seat.name);
                    let bgColor = "bg-gray-700";
                    let cursor = "cursor-pointer";
                    
                    if (isSelected) {
                      bgColor = "bg-cinemaAccent text-cinemaPrimary font-bold shadow-lg transform scale-110";
                    } else if (seat.status === 'Booking') {
                      bgColor = "bg-yellow-900/50 text-yellow-500 border-yellow-900 cursor-not-allowed";
                      cursor = "cursor-not-allowed";
                    } else if (seat.status === 'Maintenance') {
                      bgColor = "bg-gray-900 text-gray-500 border-gray-800 cursor-not-allowed";
                      cursor = "cursor-not-allowed";
                    } else if (seat.status !== 'Empty') {
                      bgColor = "bg-red-900/50 text-red-500 border-red-900";
                      cursor = "cursor-not-allowed";
                    } else {
                      bgColor = seat.seat_type === 'VIP' ? 'bg-indigo-900 hover:bg-indigo-700 text-indigo-300 border-indigo-700' : 
                                seat.seat_type === 'Sweetbox' ? 'bg-pink-900 hover:bg-pink-700 text-pink-300 border-pink-700' :
                                "bg-gray-800 hover:bg-gray-600 text-gray-300 border-gray-600";
                    }
                    
                    // Thêm khoảng trống (lối đi) vào giữa nếu hàng có trên 5 ghế
                    const isAisle = rowSeats.length > 5 && index === Math.floor(rowSeats.length / 2) - 1;

                    return (
                      <React.Fragment key={seat.name}>
                        <div 
                          onClick={() => seat.status !== 'Maintenance' && handleSeatClick(seat)}
                          className={`${seat.seat_type === 'Sweetbox' ? 'w-20' : 'w-10'} h-10 flex items-center justify-center rounded-t-lg border-b-4 ${bgColor} ${cursor} transition-all select-none`}
                          title={seat.status === 'Maintenance' ? 'Ghế đang bảo trì' : `${seat.row_char}${seat.seat_number} - ${seat.seat_type}`}
                        >
                          <span className="text-xs font-bold">{seat.status === 'Maintenance' ? '🔧' : seat.seat_number}</span>
                        </div>
                        {isAisle && <div className="w-10"></div>}
                      </React.Fragment>
                    );
                  })}
                  
                  <div className="w-6 text-center font-bold text-gray-500 ml-4 text-xl">{row}</div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-center gap-6 mt-12 text-sm text-gray-400">
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-gray-800 rounded-t-sm border-b-2 border-gray-600"></div> Thường</div>
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-indigo-900 rounded-t-sm border-b-2 border-indigo-700"></div> VIP</div>
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-pink-900 rounded-t-sm border-b-2 border-pink-700"></div> Sweetbox</div>
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-cinemaAccent rounded-t-sm"></div> Đang Chọn</div>
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-red-900/50 border-b-2 border-red-900 rounded-t-sm"></div> Đã Bán</div>
             <div className="flex items-center gap-2"><div className="w-4 h-4 bg-gray-900 border-b-2 border-gray-800 rounded-t-sm"></div> Bảo Trì</div>
          </div>
        </div>

        {/* Thanh toán */}
        <div className="lg:w-1/3">
          <div className="bg-gray-800 p-6 rounded-xl sticky top-24 border border-gray-700">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-700 pb-2">Thông tin vé</h3>
            <div className="space-y-4 mb-6">
              <div className="flex flex-col gap-1 mb-2 border-b border-gray-700/50 pb-3">
                <span className="text-gray-400">Suất chiếu:</span>
                {showtimeInfo ? (
                  <>
                    <span className="font-bold text-lg text-cyan-400">{showtimeInfo.movie}</span>
                    <span className="font-bold text-yellow-400">{new Date(showtimeInfo.start_time).toLocaleTimeString('vi-VN', {hour: '2-digit', minute: '2-digit'})} - {new Date(showtimeInfo.start_time).toLocaleDateString('vi-VN')}</span>
                    <span className="text-gray-400 text-sm">Phòng: <span className="font-bold text-white">{showtimeInfo.room}</span></span>
                  </>
                ) : (
                  <span className="font-bold text-right">{showtimeId}</span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Ghế chọn:</span>
                <span className="font-bold text-cinemaAccent text-right">
                  {selectedSeats.length > 0 ? selectedSeats.map(s => `${s.row_char}${s.seat_number}`).join(', ') : 'Chưa chọn'}
                </span>
              </div>
            </div>
            
            <button 
              disabled={selectedSeats.length === 0}
              onClick={handleProceed}
              className="w-full bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Tiếp tục Thanh toán
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeatSelectionPage;
