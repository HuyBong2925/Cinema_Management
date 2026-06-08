import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';

const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState({
    total_revenue: 0,
    total_tickets: 0,
    active_movies: 0
  });
  const [analytics, setAnalytics] = useState({
    cashflow: [],
    top_movies: [],
    occupancy: []
  });
  const [loading, setLoading] = useState(true);

  // Modals state
  const [filterModal, setFilterModal] = useState<{isOpen: boolean, type: 'revenue' | 'tickets'}>({isOpen: false, type: 'revenue'});
  const [activeMoviesModal, setActiveMoviesModal] = useState(false);
  const [batchScheduleModal, setBatchScheduleModal] = useState<{isOpen: boolean, movie: any}>({isOpen: false, movie: null});

  // Filter state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filteredResult, setFilteredResult] = useState<number | null>(null);
  const [showCustomDate, setShowCustomDate] = useState(false);
  const [activePreset, setActivePreset] = useState<string>('');

  // Active movies state
  const [moviesList, setMoviesList] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);

  // Batch schedule state
  const [scheduleStartDate, setScheduleStartDate] = useState('');
  const [scheduleEndDate, setScheduleEndDate] = useState('');
  const [scheduleRoom, setScheduleRoom] = useState('');
  const [scheduleBasePrice, setScheduleBasePrice] = useState(60000);
  const [timeSlots, setTimeSlots] = useState([{start: '09:00', end: '11:00'}]);
  const [submitting, setSubmitting] = useState(false);

  const fetchStats = async () => {
    try {
      const [resStats, resAnalytics]: any = await Promise.all([
        api.get('/api/method/cinema_management.api.admin_api.get_dashboard_stats'),
        api.get('/api/method/cinema_management.api.admin_api.get_analytics_data')
      ]);
      if (resStats) setStats(resStats);
      if (resAnalytics) setAnalytics(resAnalytics);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const openFilterModal = (type: 'revenue' | 'tickets') => {
    setFilterModal({isOpen: true, type});
    setFilteredResult(null);
    setShowCustomDate(false);
    setActivePreset('');
    setStartDate('');
    setEndDate('');
  };

  const applyFilter = async (start?: string, end?: string) => {
    const finalStart = start || startDate;
    const finalEnd = end || endDate;
    
    if (!finalStart || !finalEnd) return alert("Vui lòng chọn đầy đủ ngày!");
    
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_filtered_dashboard_stats?start_date=${finalStart}&end_date=${finalEnd}`);
      if (filterModal.type === 'revenue') {
        setFilteredResult(res.total_revenue);
      } else {
        setFilteredResult(res.total_tickets);
      }
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    }
  };

  const handleQuickFilter = (preset: string) => {
    setActivePreset(preset);
    setShowCustomDate(false);
    const today = new Date();
    
    const formatDate = (date: Date) => date.toISOString().split('T')[0];
    
    let start = '';
    let end = formatDate(today);
    
    if (preset === 'today') {
      start = end;
    } else if (preset === 'yesterday') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      start = formatDate(yesterday);
      end = start;
    } else if (preset === '7days') {
      const sevenDaysAgo = new Date(today);
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      start = formatDate(sevenDaysAgo);
    } else if (preset === 'thisMonth') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      start = formatDate(firstDay);
    }
    
    setStartDate(start);
    setEndDate(end);
    applyFilter(start, end);
  };

  const openActiveMovies = async () => {
    setActiveMoviesModal(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.customer_api.get_movies');
      setMoviesList(res || []);
      const roomRes: any = await api.get('/api/method/cinema_management.api.admin_api.get_cinema_rooms');
      if (roomRes && roomRes.length > 0) {
        setRooms(roomRes);
        setScheduleRoom(roomRes[0].name);
      }
    } catch(err) {
      console.error(err);
    }
  };

  const openBatchSchedule = (movie: any) => {
    setBatchScheduleModal({isOpen: true, movie});
  };

  const handleBatchSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleStartDate || !scheduleEndDate || !scheduleRoom) return alert("Vui lòng điền đủ thông tin!");
    
    // Generate dates between start and end
    const dates = [];
    const curr = new Date(scheduleStartDate);
    const end = new Date(scheduleEndDate);
    while (curr <= end) {
      dates.push(curr.toISOString().split('T')[0]);
      curr.setDate(curr.getDate() + 1);
    }

    if (dates.length === 0) return alert("Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc!");

    setSubmitting(true);
    try {
      const payload = {
        movie: batchScheduleModal.movie.name,
        room: scheduleRoom,
        dates: dates,
        time_slots: timeSlots,
        base_price: scheduleBasePrice
      };
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.batch_create_showtimes', { payload: JSON.stringify(payload) });
      alert(res.message);
      setBatchScheduleModal({isOpen: false, movie: null});
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-8 text-white">Đang tải dữ liệu...</div>;

  return (
    <div className="p-8 text-white min-h-screen relative">
      <div className="mb-10 border-b border-gray-800 pb-4">
        <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cinemaAccent to-yellow-200">
          Trung Tâm Điều Hành
        </h2>
        <p className="text-gray-400 mt-2">Tổng quan số liệu kinh doanh và vận hành rạp chiếu</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Doanh thu */}
        <div 
          onClick={() => openFilterModal('revenue')}
          className="cursor-pointer bg-gradient-to-br from-gray-900 to-black p-8 rounded-2xl border border-gray-800 shadow-[0_0_30px_rgba(234,179,8,0.1)] relative overflow-hidden group hover:border-cinemaAccent transition-all transform hover:-translate-y-1"
        >
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
            <svg className="w-24 h-24 text-cinemaAccent" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"></path></svg>
          </div>
          <h3 className="text-gray-400 font-bold uppercase tracking-widest text-sm mb-4">Tổng Doanh Thu</h3>
          <div className="text-5xl font-black text-white">
            {stats.total_revenue.toLocaleString()} <span className="text-2xl text-cinemaAccent">VNĐ</span>
          </div>
          <div className="mt-4 text-sm text-green-400 font-bold flex items-center gap-1 group-hover:text-cinemaAccent">
             ▲ Click để lọc theo ngày
          </div>
        </div>

        {/* Tổng vé */}
        <div 
          onClick={() => openFilterModal('tickets')}
          className="cursor-pointer bg-gradient-to-br from-gray-900 to-black p-8 rounded-2xl border border-gray-800 shadow-[0_0_30px_rgba(59,130,246,0.1)] relative overflow-hidden group hover:border-blue-500 transition-all transform hover:-translate-y-1"
        >
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
            <svg className="w-24 h-24 text-blue-500" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 100 4v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2a2 2 0 100-4V6z"></path></svg>
          </div>
          <h3 className="text-gray-400 font-bold uppercase tracking-widest text-sm mb-4">Tổng Vé Bán Ra</h3>
          <div className="text-5xl font-black text-white">
            {stats.total_tickets.toLocaleString()} <span className="text-2xl text-blue-500">vé</span>
          </div>
          <div className="mt-4 text-sm text-green-400 font-bold flex items-center gap-1 group-hover:text-blue-400">
             ▲ Click để xem chi tiết
          </div>
        </div>

        {/* Phim đang chiếu */}
        <div 
          onClick={openActiveMovies}
          className="cursor-pointer bg-gradient-to-br from-gray-900 to-black p-8 rounded-2xl border border-gray-800 shadow-[0_0_30px_rgba(236,72,153,0.1)] relative overflow-hidden group hover:border-pink-500 transition-all transform hover:-translate-y-1"
        >
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-30 transition-opacity">
            <svg className="w-24 h-24 text-pink-500" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"></path></svg>
          </div>
          <h3 className="text-gray-400 font-bold uppercase tracking-widest text-sm mb-4">Phim Đang Chiếu</h3>
          <div className="text-5xl font-black text-white">
            {stats.active_movies.toLocaleString()} <span className="text-2xl text-pink-500">phim</span>
          </div>
          <div className="mt-4 text-sm text-pink-400 font-bold flex items-center gap-1 group-hover:text-pink-300">
             ♦ Click để quản lý & lên lịch
          </div>
        </div>
      </div>

      {/* CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-10">
        
        {/* Doanh thu 7 ngày */}
        <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl shadow-xl">
          <h3 className="text-xl font-bold text-white mb-6">Dòng Tiền (7 Ngày Qua)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.cashflow}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} />
                <YAxis stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} tickFormatter={(val) => `${val/1000000}M`} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', borderRadius: '8px' }}
                  itemStyle={{ color: '#EAB308', fontWeight: 'bold' }}
                  formatter={(value: any) => [`${value.toLocaleString()} VNĐ`, 'Doanh thu']}
                />
                <Line type="monotone" dataKey="revenue" stroke="#EAB308" strokeWidth={4} activeDot={{ r: 8, fill: '#EAB308' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tỷ lệ lấp đầy */}
        <div className="bg-gray-900 border border-gray-800 p-6 rounded-2xl shadow-xl">
          <h3 className="text-xl font-bold text-white mb-6">Tỷ Lệ Lấp Đầy (Top 5 Suất Chiếu)</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.occupancy}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                <XAxis dataKey="name" stroke="#9CA3AF" tick={{fill: '#9CA3AF', fontSize: 11}} />
                <YAxis stroke="#9CA3AF" tick={{fill: '#9CA3AF'}} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', borderRadius: '8px' }}
                />
                <Legend />
                <Bar dataKey="Đã bán" stackId="a" fill="#3B82F6" radius={[0, 0, 4, 4]} />
                <Bar dataKey="Ghế trống" stackId="a" fill="#374151" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* TOP MOVIES SECTION */}
      <div className="mt-8 bg-gray-900 border border-gray-800 p-6 rounded-2xl shadow-xl">
        <h3 className="text-xl font-bold text-white mb-6">Bảng Xếp Hạng Doanh Thu Phim</h3>
        <div className="flex flex-col gap-3">
          {analytics.top_movies.map((m: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between p-4 bg-black/50 rounded-lg border border-gray-800 hover:border-gray-600 transition-colors">
              <div className="flex items-center gap-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black text-black ${idx === 0 ? 'bg-yellow-400' : idx === 1 ? 'bg-gray-300' : idx === 2 ? 'bg-amber-600' : 'bg-gray-700 text-white'}`}>
                  {idx + 1}
                </div>
                <div className="font-bold text-lg text-white">{m.name}</div>
              </div>
              <div className="text-cinemaAccent font-bold">
                {m.value.toLocaleString()} vé
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* MODAL: Filter Revenue/Tickets */}
      {filterModal.isOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-md w-full relative">
            <button onClick={() => setFilterModal({isOpen: false, type: 'revenue'})} className="absolute top-4 right-4 text-gray-400 hover:text-white font-bold text-xl">✕</button>
            <h2 className="text-2xl font-bold mb-6 text-white text-center">
              Bộ Lọc {filterModal.type === 'revenue' ? 'Doanh Thu' : 'Vé Bán Ra'}
            </h2>
            
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 mb-2">
                <button 
                  onClick={() => handleQuickFilter('today')} 
                  className={`py-2 rounded-lg font-bold border transition-colors ${activePreset === 'today' ? 'bg-cinemaAccent text-black border-cinemaAccent' : 'bg-black/50 text-gray-300 border-gray-700 hover:border-cinemaAccent'}`}
                >Hôm nay</button>
                <button 
                  onClick={() => handleQuickFilter('yesterday')} 
                  className={`py-2 rounded-lg font-bold border transition-colors ${activePreset === 'yesterday' ? 'bg-cinemaAccent text-black border-cinemaAccent' : 'bg-black/50 text-gray-300 border-gray-700 hover:border-cinemaAccent'}`}
                >Hôm qua</button>
                <button 
                  onClick={() => handleQuickFilter('7days')} 
                  className={`py-2 rounded-lg font-bold border transition-colors ${activePreset === '7days' ? 'bg-cinemaAccent text-black border-cinemaAccent' : 'bg-black/50 text-gray-300 border-gray-700 hover:border-cinemaAccent'}`}
                >7 Ngày qua</button>
                <button 
                  onClick={() => handleQuickFilter('thisMonth')} 
                  className={`py-2 rounded-lg font-bold border transition-colors ${activePreset === 'thisMonth' ? 'bg-cinemaAccent text-black border-cinemaAccent' : 'bg-black/50 text-gray-300 border-gray-700 hover:border-cinemaAccent'}`}
                >Tháng này</button>
              </div>

              <button 
                onClick={() => { setShowCustomDate(!showCustomDate); setActivePreset('custom'); }} 
                className={`w-full py-2 rounded-lg font-bold border transition-colors ${activePreset === 'custom' ? 'bg-gray-800 text-white border-gray-500' : 'bg-black/30 text-gray-400 border-gray-800 hover:bg-gray-800'}`}
              >
                Tùy chỉnh khoảng thời gian {showCustomDate ? '▲' : '▼'}
              </button>
              
              {showCustomDate && (
                <div className="flex gap-3 bg-black/50 p-4 rounded-xl border border-gray-800">
                  <div className="flex-1">
                    <label className="block text-gray-400 text-xs mb-1 uppercase tracking-wider font-bold">Từ ngày</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-transparent border-b border-gray-600 focus:border-cinemaAccent outline-none py-1 text-white" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-gray-400 text-xs mb-1 uppercase tracking-wider font-bold">Đến ngày</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full bg-transparent border-b border-gray-600 focus:border-cinemaAccent outline-none py-1 text-white" />
                  </div>
                  <button onClick={() => applyFilter()} className="bg-cinemaAccent text-black font-black px-4 rounded-lg mt-5 hover:bg-yellow-400 transition-colors">
                    LỌC
                  </button>
                </div>
              )}

              {filteredResult !== null && (
                <div className="mt-6 p-6 bg-gradient-to-br from-gray-900 to-black border-2 border-green-500/30 rounded-2xl text-center shadow-[0_0_20px_rgba(34,197,94,0.1)]">
                  <div className="text-gray-400 text-sm mb-2 font-bold uppercase tracking-widest">
                    Kết quả thống kê
                  </div>
                  <div className="text-4xl font-black text-white">
                    {filteredResult.toLocaleString()} <span className={filterModal.type === 'revenue' ? "text-cinemaAccent text-2xl" : "text-blue-500 text-2xl"}>{filterModal.type === 'revenue' ? 'VNĐ' : 'vé'}</span>
                  </div>
                  <div className="text-gray-500 text-xs mt-3">
                    ({startDate} ➝ {endDate})
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Active Movies */}
      {activeMoviesModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-3xl w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-white">Quản lý Phim Đang Chiếu</h2>
              <button onClick={() => setActiveMoviesModal(false)} className="text-gray-400 hover:text-white">✕</button>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {moviesList.map((m: any, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 bg-black/50 border border-gray-800 rounded-xl">
                  <div className="flex items-center gap-4">
                    <img src={m.poster_url || '/placeholder.jpg'} alt="poster" className="w-12 h-16 object-cover rounded" />
                    <div>
                      <div className="font-bold text-lg">{m.title}</div>
                      <div className="text-sm text-gray-400">{m.duration} phút • {m.age_restriction}</div>
                    </div>
                  </div>
                  <button 
                    onClick={() => openBatchSchedule(m)}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded font-bold transition-colors shadow-lg"
                  >
                    Lên Lịch Hàng Loạt
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Batch Schedule */}
      {batchScheduleModal.isOpen && batchScheduleModal.movie && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-2 text-white">Lên Lịch Hàng Loạt</h2>
            <p className="text-cinemaAccent font-bold mb-6">{batchScheduleModal.movie.title}</p>
            
            <form onSubmit={handleBatchSchedule} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Từ ngày</label>
                  <input type="date" required value={scheduleStartDate} onChange={e => setScheduleStartDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Đến ngày</label>
                  <input type="date" required value={scheduleEndDate} onChange={e => setScheduleEndDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded text-white" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Phòng chiếu</label>
                  <select required value={scheduleRoom} onChange={e => setScheduleRoom(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded text-white">
                    {rooms.map(r => (
                      <option key={r.name} value={r.name}>{r.room_name || r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Giá vé cơ bản (VNĐ)</label>
                  <input type="number" required value={scheduleBasePrice} onChange={e => setScheduleBasePrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-2 rounded text-white" />
                </div>
              </div>

              <div className="border border-gray-800 p-4 rounded-xl bg-black/30 mt-2">
                <div className="flex justify-between items-center mb-4">
                  <label className="text-gray-400 text-sm font-bold">Các Khung Giờ (Time Slots)</label>
                  <button type="button" onClick={() => setTimeSlots([...timeSlots, {start: '', end: ''}])} className="text-xs bg-gray-800 hover:bg-gray-700 px-3 py-1 rounded text-white">
                    + Thêm Slot
                  </button>
                </div>
                
                {timeSlots.map((slot, index) => (
                  <div key={index} className="flex gap-2 items-center mb-3">
                    <input type="time" required value={slot.start} onChange={e => {
                      const newSlots = [...timeSlots];
                      newSlots[index].start = e.target.value;
                      setTimeSlots(newSlots);
                    }} className="flex-1 bg-black border border-gray-700 p-2 rounded text-white" />
                    <span className="text-gray-500">-</span>
                    <input type="time" required value={slot.end} onChange={e => {
                      const newSlots = [...timeSlots];
                      newSlots[index].end = e.target.value;
                      setTimeSlots(newSlots);
                    }} className="flex-1 bg-black border border-gray-700 p-2 rounded text-white" />
                    {timeSlots.length > 1 && (
                      <button type="button" onClick={() => {
                        const newSlots = [...timeSlots];
                        newSlots.splice(index, 1);
                        setTimeSlots(newSlots);
                      }} className="text-red-500 px-2 font-bold hover:text-red-400">✕</button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setBatchScheduleModal({isOpen: false, movie: null})} className="px-6 py-2 rounded text-gray-400 hover:text-white font-bold transition-colors">
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className="bg-cinemaAccent hover:bg-yellow-400 text-black px-6 py-2 rounded font-black transition-colors">
                  {submitting ? 'Đang tạo...' : 'Tạo Tất Cả'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      <div className="mt-12 text-center text-gray-500">
         Hệ thống thống kê thời gian thực (Real-time tracking enabled).
      </div>
    </div>
  );
};

export default AdminDashboardPage;
