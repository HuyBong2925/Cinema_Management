import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const AdminShowtimesPage: React.FC = () => {
  const [showtimes, setShowtimes] = useState<any[]>([]);
  const [movies, setMovies] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  
  // Date Navigation State
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [expandedMovies, setExpandedMovies] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'by_movie' | 'by_room_timeline'>('by_movie');
  
  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [editModal, setEditModal] = useState(false);
  
  // Tabs for Creation Modal
  const [activeTab, setActiveTab] = useState<'by_movie' | 'by_time' | 'by_auto'>('by_movie');
  
  // MODE 1: Lên lịch theo Phim
  const [m1Movie, setM1Movie] = useState('');
  const [m1Room, setM1Room] = useState('');
  const [m1StartDate, setM1StartDate] = useState('');
  const [m1EndDate, setM1EndDate] = useState('');
  const [m1TimeSlots, setM1TimeSlots] = useState<{start: string, end: string}[]>([{start: '09:00', end: '11:00'}]);
  const [m1BasePrice, setM1BasePrice] = useState(60000);

  // MODE 2: Lên lịch theo Khung giờ
  const [m2Date, setM2Date] = useState('');
  const [m2StartTime, setM2StartTime] = useState('19:00');
  const [m2EndTime, setM2EndTime] = useState('21:00');
  const [m2BasePrice, setM2BasePrice] = useState(60000);
  const [m2RoomMap, setM2RoomMap] = useState<Record<string, string>>({});

  // MODE 3: Lên lịch Tự động (Auto Schedule)
  const [m3StartDate, setM3StartDate] = useState('');
  const [m3EndDate, setM3EndDate] = useState('');
  const [m3BasePrice, setM3BasePrice] = useState(60000);
  const [m3Demands, setM3Demands] = useState<Record<string, number>>({});
  const [m3PreviewData, setM3PreviewData] = useState<any[]>([]);
  const [m3Warning, setM3Warning] = useState<string>('');

  // EDIT STATE
  const [editShowtimeId, setEditShowtimeId] = useState('');
  const [editMovie, setEditMovie] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editBasePrice, setEditBasePrice] = useState(60000);

  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const stRes: any = await api.get('/api/method/cinema_management.api.admin_api.get_admin_showtimes');
      setShowtimes(stRes || []);
      
      const movRes: any = await api.get('/api/method/cinema_management.api.admin_api.get_movies');
      setMovies(movRes || []);
      if (movRes && movRes.length > 0) setM1Movie(movRes[0].name);
      
      const rmRes: any = await api.get('/api/method/cinema_management.api.admin_api.get_cinema_rooms');
      if (rmRes && rmRes.length > 0) {
        setRooms(rmRes);
        setM1Room(rmRes[0].name);
        
        // Init M2 mapping
        const initMap: Record<string, string> = {};
        rmRes.forEach((r: any) => initMap[r.name] = 'EMPTY');
        setM2RoomMap(initMap);
      }
      
      const today = new Date();
      // adjust for timezone offset to get correct YYYY-MM-DD local time
      const offset = today.getTimezoneOffset() * 60000;
      const localISOTime = (new Date(today.getTime() - offset)).toISOString().split('T')[0];
      
      if(!selectedDate) setSelectedDate(localISOTime);
      
      setM1StartDate(localISOTime);
      setM1EndDate(localISOTime);
      setM2Date(localISOTime);
      setM3StartDate(localISOTime);
      setM3EndDate(localISOTime);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Helpers for Mode 1
  const getMovieDuration = (movieName: string) => {
    const mov = movies.find(m => m.name === movieName);
    return mov?.duration || 120;
  };

  const calculateEndTime = (startTimeStr: string, durationMins: number) => {
    if (!startTimeStr) return '';
    const [h, m] = startTimeStr.split(':').map(Number);
    const date = new Date();
    date.setHours(h, m + durationMins, 0, 0);
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  const addTimeSlot = () => setM1TimeSlots([...m1TimeSlots, {start: '12:00', end: calculateEndTime('12:00', getMovieDuration(m1Movie))}]);
  const updateTimeSlot = (idx: number, field: 'start'|'end', val: string) => {
    const newSlots = [...m1TimeSlots];
    newSlots[idx][field] = val;
    if (field === 'start') {
        newSlots[idx].end = calculateEndTime(val, getMovieDuration(m1Movie));
    }
    setM1TimeSlots(newSlots);
  };
  const removeTimeSlot = (idx: number) => setM1TimeSlots(m1TimeSlots.filter((_, i) => i !== idx));

  useEffect(() => {
    if (m1Movie && m1TimeSlots.length > 0) {
      const duration = getMovieDuration(m1Movie);
      setM1TimeSlots(slots => slots.map(s => ({...s, end: calculateEndTime(s.start, duration)})));
    }
  }, [m1Movie, movies]);

  // Submit Mode 1 (Batch by Movie)
  const submitMode1 = async () => {
    if(!m1StartDate || !m1EndDate || !m1Movie || !m1Room || m1TimeSlots.length === 0) {
      return alert("Vui lòng nhập đủ thông tin (Từ ngày, Đến ngày, Phim, Phòng, Khung giờ).");
    }

    if (new Date(m1StartDate) > new Date(m1EndDate)) {
      return alert("Lỗi: 'Từ ngày' không thể lớn hơn 'Đến ngày'. Vui lòng chọn lại!");
    }
    
    // Generate dates
    const dates = [];
    const curr = new Date(m1StartDate);
    const end = new Date(m1EndDate);
    while (curr <= end) {
      const offset = curr.getTimezoneOffset() * 60000;
      dates.push(new Date(curr.getTime() - offset).toISOString().split('T')[0]);
      curr.setDate(curr.getDate() + 1);
    }

    setSubmitting(true);
    try {
      const payload = {
        movie: m1Movie,
        room: m1Room,
        dates: dates,
        time_slots: m1TimeSlots,
        base_price: m1BasePrice
      };
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.batch_create_showtimes', { payload: JSON.stringify(payload) });
      alert(res.message);
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Mode 2 (Batch by Time)
  const submitMode2 = async () => {
    if(!m2Date || !m2StartTime) {
      return alert("Vui lòng nhập đủ ngày và khung giờ.");
    }
    
    const mappings = Object.keys(m2RoomMap).map(roomName => ({
      room: roomName,
      movie: m2RoomMap[roomName]
    }));

    setSubmitting(true);
    try {
      const payload = {
        date: m2Date,
        start_time: m2StartTime,
        base_price: m2BasePrice,
        room_movie_map: mappings
      };
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.batch_create_showtimes_by_time', { payload: JSON.stringify(payload) });
      alert(res.message);
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Mode 3 (Auto Schedule Preview & Save)
  const fetchPreview = async () => {
    if (!m3StartDate || !m3EndDate) return alert("Vui lòng nhập Từ ngày và Đến ngày");
    if (new Date(m3StartDate) > new Date(m3EndDate)) return alert("Từ ngày không thể lớn hơn Đến ngày");
    
    const demands = Object.keys(m3Demands).filter(k => m3Demands[k] > 0).map(k => ({
      movie: k,
      demand: m3Demands[k]
    }));
    
    if (demands.length === 0) return alert("Vui lòng nhập số suất chiếu cho ít nhất 1 phim");
    
    setSubmitting(true);
    try {
      const payload = {
        start_date: m3StartDate,
        end_date: m3EndDate,
        base_price: m3BasePrice,
        movie_demands: demands
      };
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.preview_auto_schedule', { payload: JSON.stringify(payload) });
      
      let previewData = [];
      let warning = "";
      if (Array.isArray(res)) {
         previewData = res;
      } else if (res && res.showtimes) {
         previewData = res.showtimes;
         warning = res.warning || "";
      } else {
         previewData = res?.data || [];
      }
      
      setM3PreviewData(previewData);
      setM3Warning(warning);
      if (previewData.length > 0) {
        setSelectedDate(m3StartDate);
      }
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const saveAutoSchedule = async () => {
    if (m3PreviewData.length === 0) return alert("Chưa có dữ liệu preview");
    
    setSubmitting(true);
    try {
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.save_auto_schedule', { payload: JSON.stringify(m3PreviewData) });
      alert(res.message);
      setShowModal(false);
      setM3PreviewData([]);
      loadData();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  // Edit Single Showtime
  const handleEditClick = (st: any) => {
    setEditMovie(st.movie);
    setEditRoom(st.room);
    
    const formatDateTimeLocal = (dateStr: string) => {
      if (!dateStr) return '';
      return dateStr.substring(0, 16).replace(' ', 'T');
    };
    
    setEditStartTime(formatDateTimeLocal(st.start_time));
    setEditEndTime(formatDateTimeLocal(st.end_time));
    setEditBasePrice(st.base_price || 60000);
    setEditShowtimeId(st.name);
    setEditModal(true);
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { 
        movie: editMovie, 
        room: editRoom, 
        start_time: editStartTime.replace('T', ' ') + ':00', 
        end_time: editEndTime.replace('T', ' ') + ':00', 
        base_price: editBasePrice 
      };
      await api.post('/api/method/cinema_management.api.admin_api.update_showtime', { name: editShowtimeId, payload: JSON.stringify(payload) });
      alert('Cập nhật suất chiếu thành công!');
      setEditModal(false);
      loadData();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClick = async (showtimeId: string) => {
    if (!window.confirm('CẢNH BÁO: Bạn có chắc chắn muốn xóa suất chiếu này không? Toàn bộ sơ đồ ghế của suất chiếu cũng sẽ bị xóa vĩnh viễn!')) return;
    try {
      await api.post('/api/method/cinema_management.api.admin_api.delete_showtime', { name: showtimeId });
      alert('Xóa suất chiếu thành công!');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Không thể xóa suất chiếu.');
    }
  };

  // --- Date Navigation Logic ---
  const generateDateTabs = () => {
    const tabs = [];
    const today = new Date();
    today.setHours(0,0,0,0);
    
    // Hôm qua
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    
    // Generate from yest to next 5 days
    for(let i = -1; i <= 5; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      const offset = d.getTimezoneOffset() * 60000;
      const localStr = new Date(d.getTime() - offset).toISOString().split('T')[0];
      
      let label = d.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
      if (i === 0) label = "Hôm nay";
      if (i === -1) label = "Hôm qua";
      if (i === 1) label = "Ngày mai";
      
      tabs.push({ dateStr: localStr, label });
    }
    return tabs;
  };

  const toggleMovieExpanded = (movieName: string) => {
    if (expandedMovies.includes(movieName)) {
      setExpandedMovies(expandedMovies.filter(m => m !== movieName));
    } else {
      setExpandedMovies([...expandedMovies, movieName]);
    }
  };

  // --- Filtering & Grouping Logic ---
  const filteredShowtimes = showtimes.filter(st => {
    // st.start_time is "YYYY-MM-DD HH:mm:ss"
    return st.start_time.startsWith(selectedDate);
  });

  const groupedByMovie: Record<string, any[]> = {};
  filteredShowtimes.forEach(st => {
    if (!groupedByMovie[st.movie]) {
      groupedByMovie[st.movie] = [];
    }
    groupedByMovie[st.movie].push(st);
  });

  // Sort each movie's showtimes by start_time
  Object.keys(groupedByMovie).forEach(k => {
    groupedByMovie[k].sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  });

  const renderTimelineChart = (targetDate: string, onEditClick: (st: any) => void, isCompact: boolean = false, customData?: any[]) => {
    let dataSource = showtimes;
    if (customData) {
      dataSource = [...showtimes, ...customData];
    }
    const targetShowtimes = dataSource.filter(st => st.start_time.startsWith(targetDate));
    return (
      <div className={`overflow-x-auto ${isCompact ? 'pb-2' : 'pb-4'}`}>
        <div className="min-w-[1000px] relative">
          {/* Timeline Header (Hours) */}
          <div className={`flex ml-40 border-b border-gray-800 ${isCompact ? 'pb-1 mb-2' : 'pb-2 mb-4'} relative`}>
            {Array.from({length: 17}).map((_, i) => {
              const hour = i + 8; // 8:00 to 24:00
              return (
                <div key={i} className={`absolute ${isCompact ? 'text-[10px]' : 'text-xs'} text-gray-500 font-bold`} style={{ left: `${(i / 16) * 100}%`, transform: 'translateX(-50%)' }}>
                  {hour}:00
                </div>
              );
            })}
            <div className={`${isCompact ? 'h-3' : 'h-4'} w-full`}></div>
          </div>
          
          {/* Rooms Rows */}
          <div className={`${isCompact ? 'space-y-2' : 'space-y-4'} relative`}>
            {/* Vertical Grid Lines */}
            <div className="absolute top-0 bottom-0 left-40 right-0 pointer-events-none z-0">
               {Array.from({length: 17}).map((_, i) => (
                  <div key={i} className="absolute top-0 bottom-0 border-l border-gray-800/50" style={{ left: `${(i / 16) * 100}%` }}></div>
               ))}
            </div>

            {rooms.map(room => {
               const roomShowtimes = targetShowtimes.filter(st => st.room === room.name);
               return (
                 <div key={room.name} className="flex relative z-10 items-center">
                   {/* Room Label */}
                   <div className="w-40 flex-shrink-0 pr-4">
                     <div className="font-bold text-white truncate" title={room.room_name}>{room.room_name}</div>
                     <div className={`${isCompact ? 'text-[10px]' : 'text-xs'} text-gray-500`}>{room.screen_type}</div>
                   </div>
                   
                   {/* Timeline Track */}
                   <div className={`flex-1 ${isCompact ? 'h-8' : 'h-14'} bg-black/40 border border-gray-800 rounded-lg relative overflow-hidden`}>
                      {roomShowtimes.map(st => {
                        const dStart = new Date(st.start_time);
                        const dEnd = new Date(st.end_time);
                        const startMins = dStart.getHours() * 60 + dStart.getMinutes();
                        const endMins = dEnd.getHours() * 60 + dEnd.getMinutes();
                        
                        let adjustedStartMins = startMins;
                        if (adjustedStartMins < 480) adjustedStartMins = 480;
                        let adjustedEndMins = endMins;
                        if (adjustedEndMins > 24*60) adjustedEndMins = 24*60;
                        if (dEnd.getDate() !== dStart.getDate()) {
                           adjustedEndMins += 24*60;
                        }
                        
                        const leftPercent = Math.max(0, ((adjustedStartMins - 480) / (16*60)) * 100);
                        let widthPercent = ((adjustedEndMins - adjustedStartMins) / (16*60)) * 100;
                        
                        if (leftPercent + widthPercent > 100) widthPercent = 100 - leftPercent;
                        if (leftPercent >= 100 || widthPercent <= 0) return null;

                        const isExisting = customData && !st.name.startsWith('tmp_');
                        return (
                          <div 
                            key={st.name} 
                            className={`absolute top-1 bottom-1 rounded-md border shadow flex items-center px-1 cursor-pointer transition-colors group ${
                              isExisting 
                                ? 'bg-gray-700/80 border-gray-500/50 hover:bg-gray-600' 
                                : 'bg-gradient-to-r from-cyan-600 to-blue-600 border-cyan-400/50 hover:from-cyan-500 hover:to-blue-500'
                            }`}
                            style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
                            onClick={() => onEditClick(st)}
                          >
                            <div className={`truncate ${isCompact ? 'text-[10px]' : 'text-xs'} font-bold ${isExisting ? 'text-gray-300' : 'text-white'} w-full text-center`}>
                              {st.movie_title}
                            </div>
                            {/* Tooltip */}
                            <div className="absolute hidden group-hover:block bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-max bg-gray-900 border border-gray-700 text-white text-xs p-2 rounded shadow-2xl z-50">
                               <div className="font-bold text-cyan-400 mb-1">{st.movie_title}</div>
                               <div>Bắt đầu: <span className="text-green-400 font-mono">{dStart.toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'})}</span></div>
                               <div>Kết thúc: <span className="text-red-400 font-mono">{dEnd.toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit'})}</span></div>
                               <div>Giá: <span className="text-yellow-400 font-bold">{st.base_price.toLocaleString()}đ</span></div>
                            </div>
                          </div>
                        );
                      })}
                   </div>
                 </div>
               );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="flex justify-between items-center mb-10 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cinemaAccent to-yellow-200">
            Quản Lý Suất Chiếu
          </h2>
          <p className="text-gray-400 mt-2">Xếp lịch và phân bổ phòng thông minh</p>
        </div>
        <button onClick={() => setShowModal(true)} className="bg-cinemaAccent hover:bg-yellow-400 text-black font-black px-6 py-3 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.3)] transition-all transform hover:-translate-y-1">
          + LÊN LỊCH CHIẾU
        </button>
      </div>

      {/* VIEW MODE TOGGLE */}
      <div className="flex gap-4 mb-6">
        <button 
          onClick={() => setViewMode('by_movie')}
          className={`flex-1 py-3 font-bold rounded-xl border transition-all ${viewMode === 'by_movie' ? 'bg-cinemaAccent/10 border-cinemaAccent text-cinemaAccent shadow-[0_0_10px_rgba(234,179,8,0.2)]' : 'bg-gray-900 border-gray-800 text-gray-500 hover:text-white'}`}
        >
          🎬 XEM THEO PHIM (Danh sách)
        </button>
        <button 
          onClick={() => setViewMode('by_room_timeline')}
          className={`flex-1 py-3 font-bold rounded-xl border transition-all ${viewMode === 'by_room_timeline' ? 'bg-cyan-400/10 border-cyan-400 text-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.2)]' : 'bg-gray-900 border-gray-800 text-gray-500 hover:text-white'}`}
        >
          🏛️ XEM THEO PHÒNG (Biểu đồ Timeline)
        </button>
      </div>

      {/* DATE NAVIGATION BAR */}
      <div className="flex gap-2 mb-6 items-center overflow-x-auto pb-2">
        {generateDateTabs().map(t => (
          <button 
            key={t.dateStr}
            onClick={() => setSelectedDate(t.dateStr)}
            className={`whitespace-nowrap px-6 py-3 rounded-xl font-bold transition-all border ${selectedDate === t.dateStr ? 'bg-cinemaAccent text-black border-cinemaAccent shadow-[0_0_10px_rgba(234,179,8,0.3)] transform scale-105' : 'bg-gray-900 text-gray-400 border-gray-800 hover:bg-gray-800 hover:text-white'}`}
          >
            {t.label}
          </button>
        ))}
        <div className="w-px h-8 bg-gray-700 mx-2"></div>
        <div className="relative">
          <input 
            type="date" 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-gray-900 border border-gray-700 p-3 rounded-xl text-white outline-none focus:border-cinemaAccent"
          />
        </div>
      </div>

      {viewMode === 'by_movie' ? (
        <div className="space-y-4">
          {/* ACCORDION LIST */}
          {Object.keys(groupedByMovie).length === 0 ? (
            <div className="text-center p-12 bg-gray-900/50 border border-gray-800 rounded-2xl text-gray-500">
              <div className="text-4xl mb-4">📭</div>
              <div className="font-bold text-xl">Không có suất chiếu nào</div>
              <div className="text-sm mt-1">vào ngày {selectedDate}</div>
            </div>
          ) : (
            Object.keys(groupedByMovie).map(movieName => {
              const mShowtimes = groupedByMovie[movieName];
              const title = mShowtimes[0].movie_title;
              const posterUrl = mShowtimes[0].poster_url;
              const isExpanded = expandedMovies.includes(movieName);
              
              return (
                <div key={movieName} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-lg transition-all">
                  {/* ACCORDION HEADER */}
                  <div 
                    className="p-5 flex justify-between items-center cursor-pointer hover:bg-gray-800 transition-colors"
                    onClick={() => toggleMovieExpanded(movieName)}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-16 rounded overflow-hidden shadow bg-gray-800 flex-shrink-0 flex items-center justify-center">
                        {posterUrl ? (
                           <img src={posterUrl} alt={title} className="w-full h-full object-cover" />
                        ) : (
                           <span className="text-xl">{isExpanded ? '📂' : '📁'}</span>
                        )}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white">{title}</h3>
                        <p className="text-sm text-gray-400 mt-1">Có <strong className="text-cinemaAccent">{mShowtimes.length}</strong> suất chiếu trong ngày</p>
                      </div>
                    </div>
                    <div className="text-gray-500">
                      <svg className={`w-6 h-6 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                    </div>
                  </div>

                  {/* ACCORDION BODY */}
                  {isExpanded && (
                    <div className="bg-black/50 border-t border-gray-800 p-4 animate-fade-in">
                      <table className="w-full text-left bg-black rounded-lg overflow-hidden border border-gray-800">
                        <thead className="bg-gray-900 text-gray-400 text-sm">
                          <tr>
                            <th className="p-4">Phòng Chiếu</th>
                            <th className="p-4">Giờ Bắt Đầu</th>
                            <th className="p-4">Giờ Kết Thúc</th>
                            <th className="p-4 text-right">Giá Gốc</th>
                            <th className="p-4 text-center">Hành động</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-800">
                          {mShowtimes.map(st => (
                            <tr key={st.name} className="hover:bg-gray-800/80 transition-colors">
                              <td className="p-4">
                                <span className="px-3 py-1 bg-gray-800 border border-gray-700 rounded text-sm font-bold text-cyan-400">{st.room_name}</span>
                              </td>
                              <td className="p-4 text-green-400 font-mono text-lg font-bold">
                                {new Date(st.start_time).toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}
                              </td>
                              <td className="p-4 text-red-400 font-mono text-sm opacity-80">
                                {new Date(st.end_time).toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}
                              </td>
                              <td className="p-4 text-right font-bold text-cinemaAccent">{st.base_price.toLocaleString()} đ</td>
                              <td className="p-4 text-center">
                                <div className="flex justify-center gap-2">
                                  <button onClick={() => handleEditClick(st)} className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded text-sm transition-colors shadow">
                                    Sửa
                                  </button>
                                  <button onClick={() => handleDeleteClick(st.name)} className="bg-red-900/30 hover:bg-red-600 text-red-400 hover:text-white px-3 py-1 border border-red-800 hover:border-red-600 rounded text-sm transition-colors shadow">
                                    Xóa
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-lg p-6">
          <h3 className="text-xl font-bold mb-6 text-white">Biểu đồ Lịch chiếu ngày: <span className="text-cyan-400">{selectedDate}</span></h3>
          {renderTimelineChart(selectedDate, handleEditClick)}
        </div>
      )}

      {/* CREATE SHOWTIME MODAL (2 TABS) */}
      {showModal && (
        <div className="fixed inset-0 bg-black/90 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl max-w-4xl w-full shadow-[0_0_50px_rgba(0,0,0,0.5)] my-10 relative overflow-hidden">
            <div className="absolute top-4 right-4 z-10">
              <button onClick={() => setShowModal(false)} className="bg-black/50 text-gray-400 hover:text-white hover:bg-red-500 w-8 h-8 rounded-full flex items-center justify-center font-bold transition-all">✕</button>
            </div>
            
            <div className="p-6 border-b border-gray-800 bg-black/50">
              <h2 className="text-2xl font-black text-white">Lên Lịch Chiếu</h2>
              <p className="text-gray-400 mt-1 text-sm">Chọn 1 trong 2 chiến thuật để rải lịch chiếu.</p>
            </div>

            {/* TABS */}
            <div className="flex border-b border-gray-800 bg-gray-900/80 sticky top-0 z-10">
              <button 
                onClick={() => setActiveTab('by_movie')} 
                className={`flex-1 py-4 text-center font-bold transition-colors ${activeTab === 'by_movie' ? 'text-cinemaAccent border-b-2 border-cinemaAccent bg-cinemaAccent/5' : 'text-gray-500 hover:text-gray-300'}`}
              >
                🎬 Lên Lịch Theo Phim
              </button>
              <button 
                onClick={() => setActiveTab('by_time')} 
                className={`flex-1 py-4 text-center font-bold transition-colors ${activeTab === 'by_time' ? 'text-cyan-400 border-b-2 border-cyan-400 bg-cyan-400/5' : 'text-gray-500 hover:text-gray-300'}`}
              >
                🕒 Lên Lịch Theo Giờ (Trám Chỗ Trống)
              </button>
              <button 
                onClick={() => setActiveTab('by_auto')} 
                className={`flex-1 py-4 text-center font-bold transition-colors ${activeTab === 'by_auto' ? 'text-purple-400 border-b-2 border-purple-400 bg-purple-400/5' : 'text-gray-500 hover:text-gray-300'}`}
              >
                🤖 Tự Động Rải Lịch
              </button>
            </div>

            <div className="p-8">
              {activeTab === 'by_movie' && (
                <div className="animate-fade-in">
                  <div className="bg-cinemaAccent/10 border border-cinemaAccent/30 p-4 rounded-xl mb-6 text-sm text-yellow-200">
                    <strong>Chiến thuật Phủ sóng:</strong> Chọn 1 phim siêu HOT và rải kín lịch chiếu phim này cho 1 phòng xuyên suốt nhiều ngày liên tiếp.
                  </div>
                  
                  <div className="grid grid-cols-2 gap-6 mb-6">
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Chọn Phim</label>
                      <select value={m1Movie} onChange={e => setM1Movie(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cinemaAccent outline-none">
                        {movies.map(m => <option key={m.name} value={m.name}>{m.title}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Phòng chiếu</label>
                      <select value={m1Room} onChange={e => setM1Room(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cinemaAccent outline-none">
                        {rooms.map(r => <option key={r.name} value={r.name}>{r.room_name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Từ ngày</label>
                      <input type="date" value={m1StartDate} onChange={e => setM1StartDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cinemaAccent outline-none" />
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Đến ngày</label>
                      <input type="date" value={m1EndDate} onChange={e => setM1EndDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cinemaAccent outline-none" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Giá vé cơ bản (VNĐ)</label>
                      <input type="number" value={m1BasePrice} onChange={e => setM1BasePrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cinemaAccent outline-none" />
                    </div>
                  </div>

                  <div className="mb-6 bg-black/30 p-6 rounded-xl border border-gray-800">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold text-gray-300">Các Khung Giờ Sẽ Chiếu (Mỗi Ngày)</h3>
                      <button onClick={addTimeSlot} className="bg-gray-800 hover:bg-gray-700 text-white px-3 py-1 rounded text-sm font-bold">+ Thêm Khung Giờ</button>
                    </div>
                    <div className="space-y-3">
                      {m1TimeSlots.map((slot, idx) => (
                        <div key={idx} className="flex gap-4 items-center">
                          <input type="time" value={slot.start} onChange={e => updateTimeSlot(idx, 'start', e.target.value)} className="flex-1 bg-black border border-gray-700 p-2 rounded text-white focus:border-cinemaAccent outline-none" />
                          <span className="text-gray-500">-</span>
                          <input type="time" value={slot.end} readOnly className="flex-1 bg-black/50 border border-gray-800 p-2 rounded text-gray-500 outline-none cursor-not-allowed" title="Tự động tính theo thời lượng phim" />
                          {m1TimeSlots.length > 1 && (
                            <button onClick={() => removeTimeSlot(idx)} className="text-red-500 hover:text-red-400 p-2">✕</button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button onClick={submitMode1} disabled={submitting} className="bg-cinemaAccent hover:bg-yellow-400 text-black px-8 py-4 rounded-xl font-black text-lg transition-all w-full">
                      {submitting ? 'Đang xếp lịch...' : 'LƯU HÀNG LOẠT (THEO PHIM)'}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'by_time' && (
                <div className="animate-fade-in">
                  <div className="bg-cyan-400/10 border border-cyan-400/30 p-4 rounded-xl mb-6 text-sm text-cyan-200">
                    <strong>Chiến thuật Trám chỗ:</strong> Chọn 1 khung giờ Vàng (VD: 19h tối nay) và quyết định nhanh xem mỗi rạp sẽ chiếu phim gì để lấp đầy toàn bộ các rạp.
                  </div>

                  <div className="grid grid-cols-2 gap-6 mb-6">
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Ngày chiếu</label>
                      <input type="date" value={m2Date} onChange={e => setM2Date(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cyan-400 outline-none" />
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Giờ bắt đầu</label>
                      <input type="time" value={m2StartTime} onChange={e => setM2StartTime(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cyan-400 outline-none" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Giá vé cơ bản (VNĐ) cho toàn bộ suất chiếu này</label>
                      <input type="number" value={m2BasePrice} onChange={e => setM2BasePrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-cyan-400 outline-none" />
                    </div>
                  </div>

                  {/* THÊM BIỂU ĐỒ TIMELINE TẠI ĐÂY */}
                  {m2Date && (
                    <div className="mb-4 bg-black/50 border border-gray-800 rounded-xl p-3">
                      <label className="block text-gray-300 text-sm mb-2 font-bold border-b border-gray-800 pb-2">Biểu đồ rảnh/bận các phòng ngày {m2Date}</label>
                      {renderTimelineChart(m2Date, () => {
                        // Không làm gì khi click vào khối trong modal (tránh đè Modal sửa lên Modal Lên lịch)
                      }, true)}
                    </div>
                  )}

                  <div className="mb-4">
                    <label className="block text-gray-300 text-sm mb-4 font-bold border-b border-gray-800 pb-2">Bảng Phân Bổ Phim Theo Phòng</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {rooms.map(r => (
                        <div key={r.name} className="flex items-center gap-4 bg-black/40 p-4 rounded-lg border border-gray-800 hover:border-cyan-500/50 transition-colors">
                          <div className="w-1/3">
                            <div className="font-bold text-white">{r.room_name}</div>
                            <div className="text-xs text-gray-500">{r.screen_type}</div>
                          </div>
                          <div className="w-2/3">
                            <select 
                              value={m2RoomMap[r.name] || 'EMPTY'}
                              onChange={(e) => setM2RoomMap({...m2RoomMap, [r.name]: e.target.value})}
                              className={`w-full p-2 rounded border outline-none ${m2RoomMap[r.name] === 'EMPTY' ? 'bg-gray-800 border-gray-700 text-gray-400' : 'bg-cyan-900/30 border-cyan-500 text-cyan-100 font-bold'}`}
                            >
                              <option value="EMPTY">-- KHÔNG CHIẾU / BỎ TRỐNG --</option>
                              {movies.map(m => <option key={m.name} value={m.name}>{m.title}</option>)}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button onClick={submitMode2} disabled={submitting} className="bg-cyan-500 hover:bg-cyan-400 text-black px-8 py-4 rounded-xl font-black text-lg transition-all w-full shadow-[0_0_15px_rgba(34,211,238,0.3)]">
                      {submitting ? 'Đang xếp lịch...' : 'LƯU HÀNG LOẠT (THEO GIỜ)'}
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'by_auto' && (
                <div className="animate-fade-in">
                  <div className="bg-purple-500/10 border border-purple-500/30 p-4 rounded-xl mb-6 text-sm text-purple-200">
                    <strong>🤖 Lịch Trình Thông Minh:</strong> Chỉ định số lượng suất chiếu mong muốn cho mỗi phim trong ngày. Hệ thống sẽ tự động xếp phòng và giờ chiếu, ưu tiên rải phim có số lượng suất cao vào các khung Giờ Vàng (18:00 - 22:00).
                  </div>

                  <div className="grid grid-cols-3 gap-6 mb-6">
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Từ ngày</label>
                      <input type="date" value={m3StartDate} onChange={e => setM3StartDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Đến ngày</label>
                      <input type="date" value={m3EndDate} onChange={e => setM3EndDate(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-purple-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-gray-400 text-sm mb-1 font-bold">Giá vé cơ bản (VNĐ)</label>
                      <input type="number" value={m3BasePrice} onChange={e => setM3BasePrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-2 rounded-lg text-white focus:border-purple-500 outline-none" />
                    </div>
                  </div>

                  <div className="mb-6 bg-black/40 p-4 rounded-xl border border-gray-800">
                    <label className="block text-gray-300 text-sm mb-4 font-bold border-b border-gray-800 pb-2">Đăng Ký Số Suất Chiếu Mỗi Ngày</label>
                    
                    {/* ĐANG CHIẾU */}
                    <h3 className="font-bold text-green-400 mb-3 mt-2 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>Phim Đang Chiếu</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      {movies.filter(m => m.status === 'Đang chiếu').map(m => (
                        <div key={m.name} className="flex items-center justify-between p-3 bg-gray-900 border border-gray-800 rounded-lg hover:border-green-500/50 transition-colors">
                          <div className="flex items-center gap-3 w-2/3">
                             <img src={m.poster_url || 'https://via.placeholder.com/40x60'} alt={m.title} className="w-10 h-14 object-cover rounded shadow" />
                             <div className="font-bold text-sm truncate">{m.title}</div>
                          </div>
                          <div className="w-1/3 flex items-center">
                             <input 
                               type="number" 
                               min="0"
                               placeholder="0"
                               value={m3Demands[m.name] || ''}
                               onChange={(e) => setM3Demands({...m3Demands, [m.name]: Number(e.target.value)})}
                               className="w-full bg-black border border-gray-700 p-2 rounded text-center font-bold focus:border-green-500 outline-none" 
                             />
                             <span className="text-gray-500 text-xs ml-2">suất</span>
                          </div>
                        </div>
                      ))}
                      {movies.filter(m => m.status === 'Đang chiếu').length === 0 && <div className="text-gray-500 text-sm italic">Không có phim nào đang chiếu</div>}
                    </div>

                    {/* SẮP CHIẾU */}
                    <h3 className="font-bold text-yellow-400 mb-3 mt-6 flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-yellow-500"></span>Phim Sắp Chiếu</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {movies.filter(m => m.status === 'Sắp chiếu').map(m => (
                        <div key={m.name} className="flex items-center justify-between p-3 bg-gray-900 border border-gray-800 rounded-lg hover:border-yellow-500/50 transition-colors opacity-80 hover:opacity-100">
                          <div className="flex items-center gap-3 w-2/3">
                             <img src={m.poster_url || 'https://via.placeholder.com/40x60'} alt={m.title} className="w-10 h-14 object-cover rounded shadow" />
                             <div className="font-bold text-sm truncate text-gray-300">{m.title}</div>
                          </div>
                          <div className="w-1/3 flex items-center">
                             <input 
                               type="number" 
                               min="0"
                               placeholder="0"
                               value={m3Demands[m.name] || ''}
                               onChange={(e) => setM3Demands({...m3Demands, [m.name]: Number(e.target.value)})}
                               className="w-full bg-black border border-gray-700 p-2 rounded text-center font-bold focus:border-yellow-500 outline-none" 
                             />
                             <span className="text-gray-500 text-xs ml-2">suất</span>
                          </div>
                        </div>
                      ))}
                      {movies.filter(m => m.status === 'Sắp chiếu').length === 0 && <div className="text-gray-500 text-sm italic">Không có phim nào sắp chiếu</div>}
                    </div>
                  </div>

                  {m3Warning && (
                    <div className="mb-6 bg-red-900/30 border border-red-500/50 p-4 rounded-xl text-red-200 animate-fade-in flex items-start gap-3">
                      <span className="text-xl">⚠️</span>
                      <div>
                        <strong>{m3Warning}</strong>
                        <p className="text-sm opacity-80 mt-1">Admin hãy cân nhắc giảm bớt số suất chiếu yêu cầu hoặc tăng số lượng phòng chiếu lên để đáp ứng.</p>
                      </div>
                    </div>
                  )}

                  {m3PreviewData.length > 0 && (
                    <div className="mb-6 bg-black/50 border border-purple-500/30 rounded-xl p-4">
                      <div className="flex justify-between items-center mb-4 border-b border-gray-800 pb-2">
                        <h3 className="font-bold text-purple-400">Bản Xem Trước (Preview) - Tự động lên lịch</h3>
                        <div className="text-sm text-gray-400">Xem ngày: <span className="text-white font-bold">{selectedDate}</span> (Dùng thanh công cụ ở ngoài để đổi ngày)</div>
                      </div>
                      <div className="opacity-90">
                         {renderTimelineChart(selectedDate, () => {}, true, m3PreviewData)}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-4 justify-end">
                    <button onClick={fetchPreview} disabled={submitting} className="bg-gray-800 hover:bg-gray-700 text-white px-6 py-4 rounded-xl font-bold transition-all w-1/3 shadow">
                      {submitting ? '...' : 'TẠO PREVIEW'}
                    </button>
                    <button onClick={saveAutoSchedule} disabled={submitting || m3PreviewData.length === 0} className={`px-8 py-4 rounded-xl font-black text-lg transition-all w-2/3 shadow-[0_0_15px_rgba(168,85,247,0.3)] ${m3PreviewData.length > 0 ? 'bg-purple-600 hover:bg-purple-500 text-white' : 'bg-gray-800 text-gray-500 cursor-not-allowed'}`}>
                      {submitting ? 'Đang lưu...' : 'LƯU LỊCH TRÌNH VÀO HỆ THỐNG'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-md w-full shadow-2xl relative">
            <button onClick={() => setEditModal(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white font-bold text-xl">✕</button>
            <h2 className="text-2xl font-black mb-6 text-white border-b border-gray-800 pb-2">Sửa Suất Chiếu</h2>
            
            <form onSubmit={submitEdit} className="flex flex-col gap-4">
              <div>
                <label className="block text-gray-400 text-sm mb-1 font-bold">Phim</label>
                <select value={editMovie} onChange={e => setEditMovie(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none">
                  {movies.map(m => <option key={m.name} value={m.name}>{m.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1 font-bold">Phòng chiếu</label>
                <select value={editRoom} onChange={e => setEditRoom(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none">
                  {rooms.map(r => <option key={r.name} value={r.name}>{r.room_name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1 font-bold">Giờ bắt đầu</label>
                <input type="datetime-local" value={editStartTime} onChange={e => setEditStartTime(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none" />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1 font-bold">Giờ kết thúc</label>
                <input type="datetime-local" value={editEndTime} onChange={e => setEditEndTime(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none" />
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1 font-bold">Giá vé cơ bản (VNĐ)</label>
                <input type="number" value={editBasePrice} onChange={e => setEditBasePrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none" />
              </div>
              <div className="mt-4 flex justify-end">
                <button type="submit" disabled={submitting} className="bg-cinemaAccent text-black px-6 py-3 w-full rounded-lg font-black hover:bg-yellow-400 transition-colors">
                  Cập Nhật Lịch Chiếu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminShowtimesPage;
