import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const AdminMoviesPage: React.FC = () => {
  const [movies, setMovies] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  
  // Tabs State
  const [activeTab, setActiveTab] = useState<'Đang chiếu' | 'Sắp chiếu' | 'Ngừng chiếu'>('Đang chiếu');
  
  // Form State
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [ageRestriction, setAgeRestriction] = useState('P');
  const [posterUrl, setPosterUrl] = useState('');
  const [trailerUrl, setTrailerUrl] = useState('');
  const [status, setStatus] = useState('Sắp chiếu');
  const [submitting, setSubmitting] = useState(false);
  const [editMovieId, setEditMovieId] = useState('');

  // TMDB State
  const [showTmdbModal, setShowTmdbModal] = useState(false);
  const [tmdbId, setTmdbId] = useState('');
  const [tmdbData, setTmdbData] = useState<any>(null);
  const [loadingTmdb, setLoadingTmdb] = useState(false);

  // Showtimes Modal State
  const [showtimesModal, setShowtimesModal] = useState(false);
  const [selectedMovieForShowtimes, setSelectedMovieForShowtimes] = useState<any>(null);
  const [movieShowtimes, setMovieShowtimes] = useState<any[]>([]);
  const [loadingShowtimes, setLoadingShowtimes] = useState(false);
  const [expandedDates, setExpandedDates] = useState<string[]>([]);

  // Edit Single Showtime State
  const [editShowtimeModal, setEditShowtimeModal] = useState(false);
  const [editingShowtime, setEditingShowtime] = useState<any>(null);
  const [editStStart, setEditStStart] = useState('');
  const [editStEnd, setEditStEnd] = useState('');
  const [editStPrice, setEditStPrice] = useState(0);

  const fetchMovies = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_movies');
      setMovies(res || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchMovies();
  }, []);

  const handleAddOrEditMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = { title, duration: parseInt(duration), age_restriction: ageRestriction, poster_url: posterUrl, trailer_url: trailerUrl, status };
      
      if (editMovieId) {
        await api.post('/api/method/cinema_management.api.admin_api.update_movie', { name: editMovieId, payload: JSON.stringify(payload) });
        alert('Cập nhật phim thành công!');
      } else {
        await api.post('/api/method/cinema_management.api.admin_api.add_movie', { payload: JSON.stringify(payload) });
        alert('Thêm phim thành công!');
      }
      
      setShowModal(false);
      fetchMovies();
      // Reset form
      resetForm();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Có lỗi xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditClick = (movie: any) => {
    setTitle(movie.title);
    setDuration(movie.duration?.toString() || '');
    setAgeRestriction(movie.age_restriction || 'P');
    setPosterUrl(movie.poster_url || '');
    setTrailerUrl(movie.trailer_url || '');
    setStatus(movie.status || 'Sắp chiếu');
    setEditMovieId(movie.name);
    setShowModal(true);
  };

  const handleDeleteClick = async (movieId: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa phim này không?')) return;
    try {
      await api.post('/api/method/cinema_management.api.admin_api.delete_movie', { name: movieId });
      alert('Xóa phim thành công!');
      fetchMovies();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Không thể xóa phim.');
    }
  };

  const handleClearShowtimes = async (movieId: string, andStopShowing: boolean = false) => {
    if (!window.confirm(andStopShowing ? 'Xác nhận dọn sạch lịch trống và chuyển phim này sang trạng thái Đã ngưng chiếu?' : 'CẢNH BÁO: Hệ thống sẽ tự động quét và thu hồi toàn bộ suất chiếu trống của phim này để giải phóng phòng. Bạn có chắc chắn không?')) return;
    try {
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.clear_movie_showtimes', { movie_name: movieId });
      
      if (andStopShowing) {
        await api.post('/api/method/cinema_management.api.admin_api.update_movie', { name: movieId, payload: JSON.stringify({status: 'Ngừng chiếu'}) });
      }
      
      alert(res.message || 'Thao tác thành công!');
      if (andStopShowing) {
        setShowtimesModal(false);
        fetchMovies();
      } else {
        // Refresh showtimes if modal is open
        if (showtimesModal && selectedMovieForShowtimes) {
           const refreshRes: any = await api.get(`/api/method/cinema_management.api.admin_api.get_movie_showtimes?movie_name=${encodeURIComponent(selectedMovieForShowtimes.name)}`);
           setMovieShowtimes(Array.isArray(refreshRes) ? refreshRes : (refreshRes?.data || []));
        }
      }
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Lỗi dọn dẹp lịch.');
    }
  };

  const toggleDate = (date: string) => {
    if (expandedDates.includes(date)) setExpandedDates(expandedDates.filter(d => d !== date));
    else setExpandedDates([...expandedDates, date]);
  };

  const handleEditShowtimeClick = (st: any) => {
    setEditingShowtime(st);
    const formatDateTimeLocal = (dateStr: string) => {
      const d = new Date(dateStr);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      return d.toISOString().slice(0, 16);
    };
    setEditStStart(formatDateTimeLocal(st.start_time));
    setEditStEnd(formatDateTimeLocal(st.end_time));
    setEditStPrice(st.base_price);
    setEditShowtimeModal(true);
  };

  const handleSaveEditShowtime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        start_time: editStStart,
        end_time: editStEnd,
        base_price: editStPrice
      };
      await api.post('/api/method/cinema_management.api.admin_api.update_showtime', {
        name: editingShowtime.name,
        payload: JSON.stringify(payload)
      });
      alert('Cập nhật suất chiếu thành công!');
      setEditShowtimeModal(false);
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_movie_showtimes?movie_name=${encodeURIComponent(selectedMovieForShowtimes.name)}`);
      setMovieShowtimes(Array.isArray(res) ? res : (res?.data || []));
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Có lỗi xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteShowtime = async (stName: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa suất chiếu này? (Lưu ý: Không thể xóa nếu đã có khách đặt ghế)')) return;
    try {
      await api.post('/api/method/cinema_management.api.admin_api.delete_showtime', { name: stName });
      alert('Xóa suất chiếu thành công!');
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_movie_showtimes?movie_name=${encodeURIComponent(selectedMovieForShowtimes.name)}`);
      setMovieShowtimes(Array.isArray(res) ? res : (res?.data || []));
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Lỗi khi xóa suất chiếu.');
    }
  };

  const handleViewShowtimes = async (movie: any) => {
    setSelectedMovieForShowtimes(movie);
    setShowtimesModal(true);
    setLoadingShowtimes(true);
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_movie_showtimes?movie_name=${encodeURIComponent(movie.name)}`);
      setMovieShowtimes(Array.isArray(res) ? res : (res?.data || []));
    } catch (err: any) {
      alert("Lỗi tải lịch chiếu: " + err.message);
    } finally {
      setLoadingShowtimes(false);
    }
  };

  const resetForm = () => {
    setTitle(''); setDuration(''); setPosterUrl(''); setTrailerUrl(''); setEditMovieId(''); setStatus('Sắp chiếu'); setAgeRestriction('P');
  };

  const handleFetchTmdb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmdbId) return;
    setLoadingTmdb(true);
    setTmdbData(null);
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.fetch_tmdb_movie?tmdb_id=${tmdbId}`);
      setTmdbData(res);
      // Autofill fields for save
      setTitle(res.title);
      setDuration(res.duration.toString());
      setPosterUrl(res.poster_url);
    } catch (err: any) {
      alert(err.message || 'Có lỗi khi tải dữ liệu TMDB');
    } finally {
      setLoadingTmdb(false);
    }
  };

  const handleSaveTmdb = async () => {
    setSubmitting(true);
    try {
      const payload = { 
        title: tmdbData.title, 
        duration: tmdbData.duration, 
        age_restriction: ageRestriction, 
        poster_url: tmdbData.poster_url, 
        trailer_url: trailerUrl,
        status, 
        tmdb_id: tmdbData.tmdb_id,
        description: tmdbData.description
      };
      await api.post('/api/method/cinema_management.api.admin_api.add_movie', { payload: JSON.stringify(payload) });
      alert('Thêm phim từ TMDB thành công!');
      setShowTmdbModal(false);
      setTmdbData(null);
      setTmdbId('');
      fetchMovies();
      resetForm();
    } catch (err: any) {
      alert(err.message || 'Có lỗi xảy ra');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMovies = movies.filter(m => m.status === activeTab);

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">Quản Lý Phim</h2>
          <p className="text-gray-400 mt-2">Cơ sở dữ liệu điện ảnh trung tâm</p>
        </div>
        <div className="flex gap-4">
          <button onClick={() => {resetForm(); setShowTmdbModal(true)}} className="bg-blue-600/20 text-blue-400 border border-blue-600 font-bold px-6 py-3 rounded-lg hover:bg-blue-600 hover:text-white transition-colors flex items-center gap-2 shadow-[0_0_15px_rgba(37,99,235,0.2)]">
            ➕ DATA TMDB
          </button>
          <button onClick={() => {resetForm(); setShowModal(true)}} className="bg-cyan-500 hover:bg-cyan-400 text-black font-black px-6 py-3 rounded-lg shadow-[0_0_15px_rgba(34,211,238,0.3)] transition-transform transform hover:-translate-y-1">
            + THÊM PHIM
          </button>
        </div>
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex gap-6 mb-8 border-b border-gray-800">
        <button 
          onClick={() => setActiveTab('Đang chiếu')}
          className={`pb-4 px-2 font-bold text-lg transition-colors border-b-4 ${activeTab === 'Đang chiếu' ? 'text-green-400 border-green-400 drop-shadow-[0_0_10px_rgba(74,222,128,0.5)]' : 'text-gray-500 border-transparent hover:text-gray-300'}`}
        >
          🔥 Đang chiếu
        </button>
        <button 
          onClick={() => setActiveTab('Sắp chiếu')}
          className={`pb-4 px-2 font-bold text-lg transition-colors border-b-4 ${activeTab === 'Sắp chiếu' ? 'text-yellow-400 border-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]' : 'text-gray-500 border-transparent hover:text-gray-300'}`}
        >
          ⏰ Sắp chiếu
        </button>
        <button 
          onClick={() => setActiveTab('Ngừng chiếu')}
          className={`pb-4 px-2 font-bold text-lg transition-colors border-b-4 ${activeTab === 'Ngừng chiếu' ? 'text-gray-400 border-gray-400' : 'text-gray-600 border-transparent hover:text-gray-400'}`}
        >
          🗄️ Đã ngưng chiếu
        </button>
      </div>

      {/* MOVIE GRID CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {filteredMovies.map(m => (
          <div key={m.name} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden shadow-xl hover:shadow-[0_0_30px_rgba(34,211,238,0.15)] hover:-translate-y-2 transition-all duration-300 group flex flex-col">
            <div className="relative aspect-[2/3] overflow-hidden cursor-pointer" onClick={() => handleViewShowtimes(m)}>
              {m.poster_url ? (
                <img src={m.poster_url} alt={m.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
              ) : (
                <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-600">No Image</div>
              )}
              {/* Overlay Gradient */}
              <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/40 to-transparent opacity-90"></div>
              
              {/* Badges */}
              <div className="absolute top-3 right-3 flex flex-col gap-2">
                <span className="px-2 py-1 bg-black/60 backdrop-blur-md border border-gray-700 rounded text-xs font-bold text-white shadow-lg">
                  {m.age_restriction}
                </span>
              </div>
              <div className="absolute top-3 left-3">
                <span className="px-2 py-1 bg-black/60 backdrop-blur-md border border-gray-700 rounded text-xs text-cyan-300 shadow-lg">
                  ⏱️ {m.duration}p
                </span>
              </div>

              {/* Title inside poster at bottom */}
              <div className="absolute bottom-0 left-0 right-0 p-4">
                <h3 className="font-bold text-lg text-white leading-tight drop-shadow-md">{m.title}</h3>
                <p className="text-xs text-gray-400 mt-1 font-mono">{m.name}</p>
              </div>
            </div>
            
            {/* Actions Bar */}
            <div className="flex border-t border-gray-800 bg-gray-900 mt-auto">
              <button onClick={() => handleEditClick(m)} className="flex-1 py-3 text-sm font-bold text-gray-300 hover:text-white hover:bg-gray-800 transition-colors border-r border-gray-800">
                Sửa
              </button>
              <button onClick={() => handleClearShowtimes(m.name)} title="Thu hồi toàn bộ suất chiếu trống để giải phóng phòng" className="flex-1 py-3 text-sm font-bold text-yellow-500/70 hover:text-yellow-400 hover:bg-yellow-900/20 transition-colors border-r border-gray-800">
                Dọn lịch
              </button>
              <button onClick={() => handleDeleteClick(m.name)} className="flex-1 py-3 text-sm font-bold text-red-500/70 hover:text-red-400 hover:bg-red-900/20 transition-colors">
                Xóa
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* SHOWTIMES VIEWER MODAL */}
      {showtimesModal && selectedMovieForShowtimes && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-3xl w-full max-w-4xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-black/50">
              <div className="flex items-center gap-4">
                <img src={selectedMovieForShowtimes.poster_url} alt="poster" className="w-16 h-24 object-cover rounded shadow" />
                <div>
                  <h3 className="text-2xl font-black text-white">{selectedMovieForShowtimes.title}</h3>
                  <p className="text-gray-400 text-sm">Danh sách lịch chiếu hiện tại</p>
                </div>
              </div>
              <button onClick={() => setShowtimesModal(false)} className="text-gray-500 hover:text-white bg-gray-800 hover:bg-red-500 w-10 h-10 rounded-full flex items-center justify-center transition-colors">✕</button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {loadingShowtimes ? (
                <div className="text-center py-10 text-gray-500">Đang tải lịch chiếu...</div>
              ) : movieShowtimes.length === 0 ? (
                <div className="text-center py-20 text-gray-500 bg-black/30 rounded-2xl border border-gray-800">
                  <div className="text-4xl mb-4 opacity-50">📭</div>
                  <h4 className="text-xl font-bold text-gray-400">Không có suất chiếu nào</h4>
                  <p className="mt-2 text-sm">Bộ phim này hiện không có lịch chiếu trong hệ thống.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(movieShowtimes.reduce((acc: any, st: any) => {
                    const date = new Date(st.start_time).toLocaleDateString('vi-VN');
                    if (!acc[date]) acc[date] = [];
                    acc[date].push(st);
                    return acc;
                  }, {})).map(([date, showtimes]: [string, any]) => (
                    <div key={date} className="bg-black rounded-xl overflow-hidden border border-gray-800">
                      <div 
                        className="p-4 bg-gray-900/80 cursor-pointer flex justify-between items-center hover:bg-gray-800 transition-colors"
                        onClick={() => toggleDate(date)}
                      >
                        <h4 className="font-bold text-lg text-cyan-400">📅 Ngày: {date}</h4>
                        <div className="flex items-center gap-4 text-sm text-gray-400 font-bold">
                          <span>{showtimes.length} suất chiếu</span>
                          <span>{expandedDates.includes(date) ? '▲' : '▼'}</span>
                        </div>
                      </div>
                      
                      {expandedDates.includes(date) && (
                        <table className="w-full text-left bg-black">
                          <thead className="bg-gray-900 text-gray-400 text-xs uppercase">
                            <tr>
                              <th className="p-3">Phòng</th>
                              <th className="p-3">Bắt Đầu</th>
                              <th className="p-3">Kết Thúc</th>
                              <th className="p-3 text-right">Giá Gốc</th>
                              <th className="p-3 text-center">Thao tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-800">
                            {showtimes.map((st: any) => {
                              const sd = new Date(st.start_time);
                              const ed = new Date(st.end_time);
                              return (
                                <tr key={st.name} className="hover:bg-gray-800/50 transition-colors">
                                  <td className="p-3"><span className="px-2 py-1 bg-gray-800 border border-gray-700 rounded text-xs text-cyan-400 font-bold">{st.room_name}</span></td>
                                  <td className="p-3 text-green-400 font-mono text-base font-bold">{sd.toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}</td>
                                  <td className="p-3 text-red-400 font-mono text-xs opacity-80">{ed.toLocaleTimeString('vi-VN', {hour: '2-digit', minute:'2-digit'})}</td>
                                  <td className="p-3 text-right font-bold text-yellow-400 text-sm">{st.base_price.toLocaleString()} đ</td>
                                  <td className="p-3 text-center flex justify-center gap-2">
                                    <button onClick={() => handleEditShowtimeClick(st)} className="text-gray-400 hover:text-white p-1 rounded bg-gray-800 hover:bg-blue-600 transition-colors" title="Sửa suất chiếu">✏️</button>
                                    <button onClick={() => handleDeleteShowtime(st.name)} className="text-gray-400 hover:text-white p-1 rounded bg-gray-800 hover:bg-red-600 transition-colors" title="Xóa suất chiếu">🗑️</button>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-gray-800 bg-black/50 flex flex-col md:flex-row justify-end gap-4">
              <button 
                onClick={() => handleClearShowtimes(selectedMovieForShowtimes.name, false)} 
                className="bg-gray-800 hover:bg-gray-700 text-white font-bold px-6 py-3 rounded-lg border border-gray-600 flex items-center justify-center gap-2 transition-colors"
              >
                🧹 DỌN SẠCH LỊCH TRỐNG
              </button>
              <button 
                onClick={() => handleClearShowtimes(selectedMovieForShowtimes.name, true)} 
                className="bg-yellow-500 hover:bg-yellow-400 text-black font-black px-6 py-3 rounded-lg shadow-[0_0_15px_rgba(234,179,8,0.3)] flex items-center justify-center gap-2 transition-transform transform hover:-translate-y-1"
              >
                🗄️ DỌN LỊCH & NGỪNG CHIẾU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SINGLE SHOWTIME MODAL */}
      {editShowtimeModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60] p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-sm shadow-2xl relative p-6">
            <button onClick={() => setEditShowtimeModal(false)} className="absolute top-4 right-4 text-gray-500 hover:text-white">✕</button>
            <h3 className="text-xl font-black text-white mb-4">Cập Nhật Suất Chiếu</h3>
            <form onSubmit={handleSaveEditShowtime} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-1">Thời gian Bắt Đầu</label>
                <input required type="datetime-local" value={editStStart} onChange={e=>setEditStStart(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded text-white focus:border-cyan-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-1">Thời gian Kết Thúc</label>
                <input required type="datetime-local" value={editStEnd} onChange={e=>setEditStEnd(e.target.value)} className="w-full bg-black border border-gray-700 p-2 rounded text-white focus:border-cyan-500 outline-none" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-400 mb-1">Giá Gốc (VNĐ)</label>
                <input required type="number" min="0" step="1000" value={editStPrice} onChange={e=>setEditStPrice(Number(e.target.value))} className="w-full bg-black border border-gray-700 p-2 rounded text-white text-right font-mono text-yellow-400 font-bold focus:border-cyan-500 outline-none" />
              </div>
              <button disabled={submitting} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded mt-4 transition-colors">
                {submitting ? 'ĐANG LƯU...' : 'LƯU THAY ĐỔI'}
              </button>
            </form>
          </div>
        </div>
      )}

      {filteredMovies.length === 0 && (
        <div className="text-center py-20 text-gray-500 border border-gray-800 rounded-3xl bg-black/30">
          <div className="text-5xl mb-4 opacity-50">🍿</div>
          <h3 className="text-xl font-bold">Trống rỗng</h3>
          <p className="mt-2 text-sm">Chưa có phim nào trong mục này.</p>
        </div>
      )}

      {/* ADD/EDIT MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 p-8 rounded-2xl w-full max-w-lg border border-gray-800 shadow-[0_0_50px_rgba(0,0,0,0.8)] relative">
            <button onClick={() => setShowModal(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white text-xl">✕</button>
            <h3 className="text-2xl font-black mb-6 text-white border-b border-gray-800 pb-4">{editMovieId ? 'Cập Nhật Phim' : 'Thêm Phim Mới'}</h3>
            <form onSubmit={handleAddOrEditMovie} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-gray-400 mb-2">Tên phim *</label>
                <input required type="text" value={title} onChange={e=>setTitle(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-gray-400 mb-2">Thời lượng (phút) *</label>
                  <input required type="number" min="1" value={duration} onChange={e=>setDuration(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-400 mb-2">Giới hạn tuổi *</label>
                  <select value={ageRestriction} onChange={e=>setAgeRestriction(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors">
                    <option value="P">P - Mọi lứa tuổi</option>
                    <option value="K">K - Dưới 13T có phụ huynh</option>
                    <option value="T13">T13 - Từ 13 tuổi</option>
                    <option value="T16">T16 - Từ 16 tuổi</option>
                    <option value="T18">T18 - Từ 18 tuổi</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-400 mb-2">Poster URL</label>
                <input type="text" value={posterUrl} onChange={e=>setPosterUrl(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors" placeholder="https://..." />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-400 mb-2">Trailer URL (YouTube)</label>
                <input type="text" value={trailerUrl} onChange={e=>setTrailerUrl(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors" placeholder="https://youtube.com/..." />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-400 mb-2">Trạng thái hiện tại</label>
                <select value={status} onChange={e=>setStatus(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cyan-500 outline-none transition-colors">
                  <option value="Sắp chiếu">Sắp chiếu</option>
                  <option value="Đang chiếu">Đang chiếu</option>
                  <option value="Ngừng chiếu">Ngừng chiếu</option>
                </select>
              </div>
              <button disabled={submitting} type="submit" className="w-full bg-cyan-500 text-black font-black text-lg py-4 rounded-xl mt-6 hover:bg-cyan-400 transition-colors shadow-[0_0_15px_rgba(34,211,238,0.2)]">
                {submitting ? 'ĐANG LƯU...' : (editMovieId ? 'CẬP NHẬT PHIM' : 'LƯU PHIM')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TMDB MODAL */}
      {showTmdbModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 p-8 rounded-2xl w-full max-w-lg border border-blue-900/50 shadow-[0_0_50px_rgba(37,99,235,0.2)] relative">
            <button onClick={() => setShowTmdbModal(false)} className="absolute top-6 right-6 text-gray-500 hover:text-white text-xl">✕</button>
            <h3 className="text-2xl font-black mb-6 text-white border-b border-gray-800 pb-4">Thêm phim từ TMDB</h3>
            
            {!tmdbData ? (
              <form onSubmit={handleFetchTmdb} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2 font-bold">TMDB ID</label>
                  <input required type="text" value={tmdbId} onChange={e=>setTmdbId(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-blue-500 outline-none" placeholder="Ví dụ: 533535" />
                  <p className="text-xs text-gray-500 mt-2">Lấy ID từ TheMovieDB. Ví dụ URL: themoviedb.org/movie/533535</p>
                </div>
                <button disabled={loadingTmdb} type="submit" className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-500 transition-colors">
                  {loadingTmdb ? 'Đang tải dữ liệu...' : 'TÌM KIẾM'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="flex gap-4 p-4 bg-black/50 rounded-xl border border-gray-800">
                  <img src={tmdbData.poster_url} className="w-24 rounded shadow-lg" alt="poster" />
                  <div>
                    <h4 className="font-bold text-xl">{tmdbData.title}</h4>
                    <p className="text-sm text-gray-400 mt-1">Thời lượng: {tmdbData.duration} phút</p>
                    <p className="text-xs text-gray-500 mt-2 line-clamp-3">{tmdbData.description}</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1 font-bold">Giới hạn tuổi *</label>
                    <select value={ageRestriction} onChange={e=>setAgeRestriction(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white">
                      <option value="P">P - Mọi lứa tuổi</option>
                      <option value="T13">T13 - Từ 13 tuổi</option>
                      <option value="T16">T16 - Từ 16 tuổi</option>
                      <option value="T18">T18 - Từ 18 tuổi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1 font-bold">Trailer URL</label>
                    <input type="text" value={trailerUrl} onChange={e=>setTrailerUrl(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1 font-bold">Trạng thái (Khởi tạo)</label>
                  <select value={status} onChange={e=>setStatus(e.target.value)} className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white">
                    <option value="Sắp chiếu">Sắp chiếu</option>
                    <option value="Đang chiếu">Đang chiếu</option>
                  </select>
                </div>
                <button onClick={handleSaveTmdb} disabled={submitting} className="w-full bg-cyan-500 text-black font-black text-lg py-4 rounded-xl mt-4 hover:bg-cyan-400 transition-colors shadow-[0_0_15px_rgba(34,211,238,0.2)]">
                  {submitting ? 'ĐANG LƯU...' : 'XÁC NHẬN LƯU PHIM'}
                </button>
                <button onClick={() => setTmdbData(null)} className="w-full bg-transparent text-gray-400 py-2 hover:text-white transition-colors">Hủy</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMoviesPage;
