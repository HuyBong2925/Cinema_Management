import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { fetchSeatMap } from '../../services/customerService';
import { io } from 'socket.io-client';

const PosTicketingPage: React.FC = () => {
  const [showtimes, setShowtimes] = useState<any[]>([]);
  const [loadingShowtimes, setLoadingShowtimes] = useState(true);
  
  const [selectedShowtime, setSelectedShowtime] = useState<any | null>(null);
  
  const [seats, setSeats] = useState<any[]>([]);
  const [loadingSeats, setLoadingSeats] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState<any[]>([]);
  
  const [products, setProducts] = useState<any[]>([]);
  const [cart, setCart] = useState<{product: any, qty: number}[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [successOrder, setSuccessOrder] = useState<any | null>(null);

  useEffect(() => {
    loadShowtimes();
    loadProducts();
  }, []);

  useEffect(() => {
    const socket = io(`http://${window.location.hostname}:9000/cinema.localhost`, { 
      path: '/socket.io', 
      withCredentials: true 
    });
    
    if (selectedShowtime) {
      socket.emit('task_subscribe', `showtime_${selectedShowtime.name}`);
    }
    
    socket.on('seat_status_changed', (data: any) => {
      if (selectedShowtime && data.showtime === selectedShowtime.name) {
        setSeats(prev => prev.map(s => s.name === data.seat_id ? { ...s, status: data.status } : s));
      }
    });

    return () => {
      if (selectedShowtime) {
        socket.emit('task_unsubscribe', `showtime_${selectedShowtime.name}`);
        api.post('/api/method/cinema_management.api.customer_api.release_my_seat_locks', { showtime_name: selectedShowtime.name }).catch(console.error);
      }
      socket.disconnect();
    };
  }, [selectedShowtime]);

  const loadShowtimes = async () => {
    setLoadingShowtimes(true);
    try {
      const data: any = await api.get('/api/method/cinema_management.api.pos_api.get_pos_showtimes');
      setShowtimes(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingShowtimes(false);
    }
  };

  const loadProducts = async () => {
    try {
      const data: any = await api.get('/api/method/cinema_management.api.customer_api.get_products');
      setProducts(data);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSelectShowtime = async (st: any) => {
    setSelectedShowtime(st);
    setSelectedSeats([]);
    setLoadingSeats(true);
    try {
      const data = await fetchSeatMap(st.name);
      setSeats(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSeats(false);
    }
  };

  const handleSeatClick = async (seat: any) => {
    const isSelected = selectedSeats.find(s => s.name === seat.name);
    
    if (isSelected) {
      try {
        await api.post('/api/method/cinema_management.api.customer_api.toggle_seat_lock', {
          showtime_name: selectedShowtime.name,
          seat_id: seat.name,
          action: 'unlock'
        });
        setSelectedSeats(selectedSeats.filter(s => s.name !== seat.name));
        setSeats(seats.map(s => s.name === seat.name ? { ...s, status: 'Empty' } : s));
      } catch (err) {}
    } else {
      if (seat.status !== 'Empty') return;
      try {
        const res: any = await api.post('/api/method/cinema_management.api.customer_api.toggle_seat_lock', {
          showtime_name: selectedShowtime.name,
          seat_id: seat.name,
          action: 'lock'
        });
        if (res && res.status === 'success') {
          setSelectedSeats([...selectedSeats, seat]);
          setSeats(seats.map(s => s.name === seat.name ? { ...s, status: 'Booking' } : s));
        }
      } catch (err: any) {
        alert(err.response?.data?.message || 'Ghế đã bị người khác chọn');
      }
    }
  };

  const addToCart = (product: any) => {
    const existing = cart.find(c => c.product.name === product.name);
    if (existing) {
      setCart(cart.map(c => c.product.name === product.name ? { ...c, qty: c.qty + 1 } : c));
    } else {
      setCart([...cart, { product, qty: 1 }]);
    }
  };

  const removeFromCart = (productName: string) => {
    const existing = cart.find(c => c.product.name === productName);
    if (existing && existing.qty > 1) {
      setCart(cart.map(c => c.product.name === productName ? { ...c, qty: c.qty - 1 } : c));
    } else {
      setCart(cart.filter(c => c.product.name !== productName));
    }
  };

  const handleSeatRightClick = async (e: any, seat: any) => {
    e.preventDefault(); // Prevent browser context menu
    try {
      const res: any = await api.post('/api/method/cinema_management.api.pos_api.toggle_maintenance_seat', {
        showtime_seat_id: seat.name
      });
      if (res && res.status === 'success') {
        // Optimistic UI update
        setSeats(seats.map(s => s.name === seat.name ? { ...s, status: res.new_status } : s));
      }
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Không thể thay đổi trạng thái ghế';
      alert(msg);
    }
  };

  const calculateTotal = () => {
    let total = 0;
    if (selectedShowtime) {
      selectedSeats.forEach(s => {
        let price = selectedShowtime.base_price;
        if (s.seat_type === 'VIP') price += 20000;
        if (s.seat_type === 'Sweetbox') price += 40000;
        total += price;
      });
    }
    cart.forEach(c => {
      total += c.product.price * c.qty;
    });
    return total;
  };

  const handleCheckout = async () => {
    if (selectedSeats.length === 0) return;
    setIsProcessing(true);
    try {
      const seatsData = JSON.stringify(selectedSeats.map(s => s.name));
      const concessionsData = JSON.stringify(cart.map(c => ({ name: c.product.name, quantity: c.qty })));
      
      const payload = new FormData();
      payload.append('showtime_id', selectedShowtime.name);
      payload.append('selected_seats', seatsData);
      payload.append('concessions', concessionsData);

      const response: any = await api.post('/api/method/cinema_management.api.pos_api.create_pos_order', payload);
      
      setSuccessOrder(response); // response = { order_id, movie_title, room_name, start_time, seats, total_price }
      
    } catch (e: any) {
      alert(e.response?.data?.message || 'Lỗi khi thanh toán');
    } finally {
      setIsProcessing(false);
    }
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  return (
    <div className="h-full flex flex-col p-4 text-white relative">
      <h2 className="text-2xl font-black text-white mb-4">🎟️ Bán Vé & Nước Tại Quầy</h2>
      
      <div className="flex flex-1 gap-4 overflow-hidden">
        {/* Cột 1: Chọn Suất Chiếu */}
        <div className="w-1/4 bg-gray-800 rounded-xl border border-gray-700 flex flex-col overflow-hidden shadow-lg">
          <div className="p-4 bg-black/30 border-b border-gray-700">
            <h3 className="font-bold text-lg">1. Chọn Suất Chiếu</h3>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
            {loadingShowtimes ? (
               <div className="text-center text-gray-500 py-4">Đang tải suất chiếu...</div>
            ) : showtimes.length === 0 ? (
               <div className="text-center text-gray-500 py-4">Hôm nay không có suất chiếu nào.</div>
            ) : showtimes.map(st => (
               <div 
                 key={st.name} 
                 onClick={() => handleSelectShowtime(st)}
                 className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedShowtime?.name === st.name ? 'bg-cinemaAccent/20 border-cinemaAccent' : 'bg-gray-900 border-gray-700 hover:bg-gray-700'}`}
               >
                 <h4 className="font-bold text-sm text-white truncate">{st.movie_title}</h4>
                 <div className="flex justify-between items-center mt-2">
                   <span className="text-cinemaAccent font-bold text-lg">
                     {new Date(st.start_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                   </span>
                   <span className="text-xs text-gray-400 bg-gray-800 px-2 py-1 rounded">Phòng {st.room}</span>
                 </div>
                 <div className="mt-2 text-xs text-gray-500 flex justify-between">
                    <span>Ghế trống:</span>
                    <span className={st.available_seats < 10 ? 'text-red-500 font-bold' : 'text-green-500'}>
                       {st.available_seats} / {st.total_seats}
                    </span>
                 </div>
               </div>
            ))}
          </div>
        </div>

        {/* Cột 2: Sơ đồ Ghế */}
        <div className="w-2/4 bg-gray-800 rounded-xl border border-gray-700 flex flex-col overflow-hidden shadow-lg relative">
          <div className="p-4 bg-black/30 border-b border-gray-700">
            <h3 className="font-bold text-lg">2. Chọn Ghế</h3>
          </div>
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center custom-scrollbar">
            {!selectedShowtime ? (
              <div className="h-full flex items-center justify-center text-gray-500">
                Vui lòng chọn suất chiếu ở bên trái.
              </div>
            ) : loadingSeats ? (
              <div className="h-full flex items-center justify-center text-gray-500">
                Đang tải sơ đồ ghế...
              </div>
            ) : (
              <div className="w-full max-w-xl">
                 <div className="w-full h-8 bg-gradient-to-b from-gray-400 to-transparent mb-8 rounded-t-[50%] opacity-20 flex items-center justify-center">
                   <span className="text-gray-400 tracking-widest text-xs font-bold">MÀN HÌNH</span>
                 </div>
                 
                 <div className="flex flex-col gap-2">
                  {Array.from(new Set(seats.map(s => s.row_char))).sort().map(row => {
                    const rowSeats = seats.filter(s => s.row_char === row).sort((a,b) => a.seat_number - b.seat_number);
                    return (
                      <div key={row as string} className="flex justify-center items-center gap-1">
                        <div className="w-5 text-center font-bold text-gray-500 mr-2 text-sm">{row as string}</div>
                        
                        {rowSeats.map((seat, index) => {
                          const isSelected = selectedSeats.find(s => s.name === seat.name);
                          let bgColor = "bg-gray-700";
                          let cursor = "cursor-pointer";
                          let icon = null;
                          if (isSelected) {
                            bgColor = "bg-cinemaAccent text-cinemaPrimary font-bold shadow-md";
                          } else if (seat.status === 'Booking') {
                            bgColor = "bg-yellow-900/50 text-yellow-500 border-yellow-900 cursor-not-allowed";
                            cursor = "cursor-not-allowed";
                          } else if (seat.status === 'Maintenance') {
                            bgColor = "bg-gray-900 text-gray-500 border-gray-800";
                            cursor = "cursor-pointer"; // still clickable for double click
                            icon = "🔧";
                          } else if (seat.status !== 'Empty') {
                            bgColor = "bg-red-900/50 text-red-500 border-red-900";
                            cursor = "cursor-not-allowed";
                          } else {
                            bgColor = seat.seat_type === 'VIP' ? 'bg-indigo-900 hover:bg-indigo-700 text-indigo-300 border-indigo-700' : 
                                      seat.seat_type === 'Sweetbox' ? 'bg-pink-900 hover:bg-pink-700 text-pink-300 border-pink-700' :
                                      "bg-gray-800 hover:bg-gray-600 text-gray-300 border-gray-600";
                          }
                          
                          const isAisle = index === 5;
                          return (
                            <React.Fragment key={seat.name}>
                              {isAisle && <div className="w-6"></div>}
                              <div 
                                onClick={() => handleSeatClick(seat)}
                                onContextMenu={(e) => handleSeatRightClick(e, seat)}
                                className={`w-8 h-8 flex items-center justify-center rounded-t border-b-2 ${bgColor} ${cursor} transition-all select-none`}
                                title={seat.status === 'Maintenance' ? 'Ghế đang bảo trì (Click chuột phải để mở)' : 'Chuột trái: Chọn ghế | Chuột phải: Bảo trì'}
                              >
                                <span className="text-[10px] font-bold">{icon || seat.seat_number}</span>
                              </div>
                            </React.Fragment>
                          );
                        })}
                        <div className="w-5 text-center font-bold text-gray-500 ml-2 text-sm">{row as string}</div>
                      </div>
                    );
                  })}
                 </div>
                 
                 <div className="flex justify-center flex-wrap gap-4 mt-8 text-xs text-gray-400">
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-gray-800 rounded-t-sm border-b border-gray-600"></div> Thường</div>
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-indigo-900 rounded-t-sm border-b border-indigo-700"></div> VIP (+20k)</div>
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-pink-900 rounded-t-sm border-b border-pink-700"></div> Sweetbox (+40k)</div>
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-cinemaAccent rounded-t-sm"></div> Đang Chọn</div>
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-900/50 rounded-t-sm border-b border-red-900"></div> Đã Bán</div>
                   <div className="flex items-center gap-1"><div className="w-3 h-3 bg-gray-900 rounded-t-sm border-b border-gray-800"></div> Bảo Trì</div>
                 </div>
              </div>
            )}
          </div>
        </div>

        {/* Cột 3: Bắp Nước & Thanh toán */}
        <div className="w-1/4 bg-gray-800 rounded-xl border border-gray-700 flex flex-col overflow-hidden shadow-lg">
          <div className="p-4 bg-black/30 border-b border-gray-700 flex justify-between items-center">
            <h3 className="font-bold text-lg">3. Thanh Toán</h3>
          </div>
          
          {/* Concessions Section */}
          <div className="h-1/2 border-b border-gray-700 overflow-y-auto p-4 custom-scrollbar">
            <h4 className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-3">Thêm Bắp Nước</h4>
            <div className="space-y-3">
                {products.map(p => {
                  const currentQty = cart.find(c => c.product.name === p.name)?.qty || 0;
                  
                  // Tính tổng số lượng đã dùng (bao gồm cả mua lẻ và mua qua combo)
                  const calculateUsedQty = () => {
                    let used = currentQty;
                    cart.forEach(c => {
                      if (c.product.is_combo && c.product.combo_items) {
                        const match = c.product.combo_items.find((item: any) => item.product === p.name);
                        if (match) {
                          used += match.qty * c.qty;
                        }
                      }
                    });
                    return used;
                  };
                  
                  const totalUsed = calculateUsedQty();
                  
                  return (
                 <div key={p.name} className="flex flex-col bg-gray-900 p-2 rounded-lg border border-gray-700 relative">
                    <div className="flex justify-between items-center w-full">
                        <div className="flex-1 pr-2">
                          <p className="text-sm font-bold truncate">{p.product_name}</p>
                          <p className="text-xs text-cinemaAccent">
                            {formatMoney(p.price)}
                            <span className="text-gray-500 ml-2">
                              (Kho: {p.is_combo ? 'Gói' : Math.max(0, p.stock_quantity - totalUsed)})
                            </span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => removeFromCart(p.name)} className="w-6 h-6 bg-gray-700 rounded text-white flex items-center justify-center hover:bg-gray-600">-</button>
                          <span className="text-sm w-4 text-center">{currentQty}</span>
                          <button onClick={() => addToCart(p)} className="w-6 h-6 bg-gray-700 rounded text-white flex items-center justify-center hover:bg-gray-600">+</button>
                        </div>
                    </div>
                 </div>
               )})}
            </div>
          </div>
          
          {/* Cart Summary Section */}
          <div className="flex-1 p-4 flex flex-col justify-between">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-400">Vé đã chọn:</span>
                <span className="font-bold text-cinemaAccent">{selectedSeats.length} vé</span>
              </div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-gray-400">Số ghế:</span>
                <span className="font-bold text-right truncate w-2/3">
                  {selectedSeats.length > 0 ? selectedSeats.map(s => `${s.row_char}${s.seat_number}`).join(', ') : '---'}
                </span>
              </div>
              <div className="flex justify-between text-sm mb-4">
                <span className="text-gray-400">Bắp nước:</span>
                <span className="font-bold text-right">{cart.reduce((a, b) => a + b.qty, 0)} món</span>
              </div>
              
              <div className="flex justify-between items-end border-t border-gray-700 pt-4 mb-4">
                <span className="text-gray-400 uppercase font-bold tracking-wider text-sm">Tổng cộng</span>
                <span className="text-2xl font-black text-white">{formatMoney(calculateTotal())}</span>
              </div>
            </div>
            
            <button 
              disabled={selectedSeats.length === 0 || isProcessing}
              onClick={handleCheckout}
              className="w-full bg-cinemaAccent text-cinemaPrimary font-black py-4 rounded-xl hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_4px_14px_0_rgba(255,215,0,0.39)] hover:shadow-[0_6px_20px_rgba(255,215,0,0.23)] flex items-center justify-center gap-2"
            >
              {isProcessing ? 'ĐANG XỬ LÝ...' : 'THANH TOÁN TIỀN MẶT'}
            </button>
          </div>
        </div>
      </div>
      
      {/* Màn hình QR Code Thành Công */}
      {successOrder && (
        <div className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center backdrop-blur-sm">
           <div className="bg-gray-900 border border-green-500/30 p-10 rounded-2xl max-w-lg w-full shadow-2xl flex flex-col items-center animate-in fade-in zoom-in duration-300">
              <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center text-white text-3xl mb-6 shadow-[0_0_20px_rgba(34,197,94,0.5)]">✓</div>
              <h2 className="text-3xl font-black text-white mb-2">BÁN VÉ THÀNH CÔNG</h2>
              <p className="text-gray-400 mb-8 text-center">Đơn hàng đã được lưu và thanh toán.</p>
              
              <div id="ticket-print-area" className="w-full bg-white text-black rounded-xl p-6 mb-8 border border-gray-300">
                 <div className="text-center mb-4 border-b border-gray-300 pb-4">
                   <h1 className="font-black text-2xl uppercase tracking-widest">CINEMASYS</h1>
                   <p className="text-xs">Rạp chiếu phim hiện đại nhất vũ trụ</p>
                 </div>
                 <h4 className="font-bold text-xl text-center mb-4">{successOrder.movie_title}</h4>
                 <div className="flex justify-between border-b border-gray-200 pb-2 mb-2 text-sm">
                   <span className="text-gray-600">Phòng chiếu:</span>
                   <span className="font-bold">{successOrder.room_name}</span>
                 </div>
                 <div className="flex justify-between border-b border-gray-200 pb-2 mb-2 text-sm">
                   <span className="text-gray-600">Giờ chiếu:</span>
                   <span className="font-bold">{new Date(successOrder.start_time).toLocaleString('vi-VN')}</span>
                 </div>
                 <div className="flex justify-between border-b border-gray-200 pb-2 mb-2 text-sm">
                   <span className="text-gray-600">Ghế ngồi:</span>
                   <span className="font-bold text-lg">{successOrder.seats}</span>
                 </div>
                 {cart.length > 0 && (
                   <div className="flex justify-between border-b border-gray-200 pb-2 mb-2 text-sm">
                     <span className="text-gray-600">Bắp nước:</span>
                     <span className="font-bold">{cart.map(c => `${c.qty}x ${c.product.product_name}`).join(', ')}</span>
                   </div>
                 )}
                 <div className="flex justify-between pt-2 text-sm">
                   <span className="text-gray-600">Tổng tiền thu:</span>
                   <span className="font-bold">{formatMoney(successOrder.total_price)}</span>
                 </div>
                 <div className="mt-4 flex flex-col items-center">
                   <img src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${successOrder.order_id}`} alt="Ticket QR" className="w-32 h-32 mb-2" />
                   <span className="text-xs text-gray-500">{successOrder.order_id}</span>
                 </div>
              </div>
              
              <div className="w-full flex gap-4">
                <button 
                  onClick={() => window.print()}
                  className="flex-1 bg-cinemaAccent hover:bg-yellow-400 text-black font-black py-4 rounded-xl transition"
                >
                  🖨️ IN VÉ
                </button>
                <button 
                  onClick={() => {
                    setSuccessOrder(null);
                    setSelectedShowtime(null);
                    setSelectedSeats([]);
                    setCart([]);
                    loadShowtimes(); // Reload to update available seats
                  }}
                  className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-bold py-4 rounded-xl transition"
                >
                  HOÀN TẤT & ĐÓNG
                </button>
              </div>
           </div>
        </div>
      )}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #ticket-print-area, #ticket-print-area * {
            visibility: visible;
          }
          #ticket-print-area {
            position: absolute;
            left: 50%;
            top: 0;
            transform: translateX(-50%);
            width: 80mm;
            padding: 20px;
            margin: 0;
            color: black;
            background: white;
            box-shadow: none;
            border: none;
          }
        }
      `}</style>
    </div>
  );
};

export default PosTicketingPage;
