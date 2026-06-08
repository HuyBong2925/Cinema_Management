import React, { useEffect, useState } from 'react';
import api from '../../services/api';

const AdminReviewsPage: React.FC = () => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [filterMovie, setFilterMovie] = useState('');
  const [filterDate, setFilterDate] = useState('');

  useEffect(() => {
    loadReviews();
  }, []);

  const loadReviews = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_all_reviews');
      if (Array.isArray(res)) {
        setReviews(res);
      } else if (res && res.data) {
        setReviews(res.data);
      }
    } catch (err) {
      console.error(err);
      alert('Không thể tải danh sách bình luận');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (reviewId: string, status: string) => {
    try {
      await api.post('/api/method/cinema_management.api.admin_api.update_review_status', {
        review_id: reviewId,
        status: status
      });
      alert(`Đã cập nhật trạng thái thành ${status}`);
      loadReviews();
    } catch (err: any) {
      alert(err.message || 'Lỗi cập nhật trạng thái');
    }
  };

  const handleToggleComment = async (email: string, blockComments: number) => {
    if (!email || email === "Guest") {
      alert("Không thể chặn bình luận của khách vãng lai");
      return;
    }
    try {
      await api.post('/api/method/cinema_management.api.admin_api.toggle_user_comment', { email, block_comments: blockComments });
      loadReviews();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    }
  };

  let filteredReviews = filter === 'All' 
    ? reviews 
    : reviews.filter(r => r.status === filter);

  if (filterMovie) {
    filteredReviews = filteredReviews.filter(r => (r.movie_title || r.movie) === filterMovie);
  }

  if (filterDate) {
    filteredReviews = filteredReviews.filter(r => r.review_date && r.review_date.startsWith(filterDate));
  }

  const uniqueMovies = Array.from(new Set(reviews.map(r => r.movie_title || r.movie)));

  // Group by movie
  const groupedReviews: { [key: string]: any[] } = {};
  filteredReviews.forEach(r => {
    const movieName = r.movie_title || r.movie;
    if (!groupedReviews[movieName]) groupedReviews[movieName] = [];
    groupedReviews[movieName].push(r);
  });

  return (
    <div className="p-8 text-white">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 border-b border-gray-800 pb-6 gap-6">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Quản Lý Bình Luận Phim</h2>
          <p className="text-gray-400 mt-2">Theo dõi và kiểm duyệt đánh giá từ khán giả</p>
        </div>
        <div className="flex flex-col gap-4 items-start md:items-end w-full md:w-auto">
          {/* Row 1: Movie & Date Filters */}
          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            <select 
              value={filterMovie} 
              onChange={(e) => setFilterMovie(e.target.value)}
              className="bg-gray-800 text-white px-4 py-2 rounded font-bold border border-gray-700 outline-none focus:border-cinemaAccent flex-1 md:flex-none"
            >
              <option value="">Tất cả phim</option>
              {uniqueMovies.map((m: any, i) => (
                <option key={i} value={m}>{m}</option>
              ))}
            </select>
            
            <input 
              type="date" 
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="bg-gray-800 text-white px-4 py-2 rounded font-bold border border-gray-700 outline-none focus:border-cinemaAccent flex-1 md:flex-none"
            />
          </div>

          {/* Row 2: Status Filters */}
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            <button onClick={() => setFilter('All')} className={`px-4 py-2 rounded font-bold flex-1 md:flex-none ${filter === 'All' ? 'bg-cinemaAccent text-black' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Tất cả</button>
            <button onClick={() => setFilter('Pending')} className={`px-4 py-2 rounded font-bold flex-1 md:flex-none ${filter === 'Pending' ? 'bg-gray-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Chờ duyệt</button>
            <button onClick={() => setFilter('AI_Flagged')} className={`px-4 py-2 rounded font-bold flex-1 md:flex-none ${filter === 'AI_Flagged' ? 'bg-red-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>AI Đánh Cờ</button>
            <button onClick={() => setFilter('Approved')} className={`px-4 py-2 rounded font-bold flex-1 md:flex-none ${filter === 'Approved' ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Đã duyệt</button>
            <button onClick={() => setFilter('Rejected')} className={`px-4 py-2 rounded font-bold flex-1 md:flex-none ${filter === 'Rejected' ? 'bg-gray-700 text-gray-400' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Từ chối</button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-gray-400">Đang tải dữ liệu...</div>
      ) : (
        <div className="flex flex-col gap-8">
          {Object.keys(groupedReviews).length === 0 ? (
            <div className="bg-gray-900 p-8 rounded-xl border border-gray-800 text-center text-gray-500">
              Không có bình luận nào phù hợp.
            </div>
          ) : (
            Object.keys(groupedReviews).sort().map((movieName) => (
              <div key={movieName} className="mb-6">
                <h3 className="text-2xl font-bold text-white mb-4 border-l-4 border-cinemaAccent pl-4">Phim: {movieName}</h3>
                <div className="grid grid-cols-1 gap-6">
                  {groupedReviews[movieName].map((r, idx) => (
                    <div key={idx} className={`bg-gray-900 p-6 rounded-xl border ${r.status === 'AI_Flagged' ? 'border-red-900 shadow-[0_0_15px_rgba(220,38,38,0.2)]' : 'border-gray-800'} relative`}>
                      
                      {/* Badge status */}
                      <div className="absolute top-6 right-6">
                        {r.status === 'Approved' && <span className="bg-green-900/50 text-green-400 px-3 py-1 rounded text-sm font-bold border border-green-800">Đã Duyệt</span>}
                        {r.status === 'AI_Flagged' && <span className="bg-red-900/50 text-red-400 px-3 py-1 rounded text-sm font-bold border border-red-800 animate-pulse">⚠️ AI Cảnh Báo</span>}
                        {r.status === 'Pending' && <span className="bg-gray-800 text-gray-300 px-3 py-1 rounded text-sm font-bold border border-gray-700">Chờ Duyệt</span>}
                        {r.status === 'Rejected' && <span className="bg-gray-900 text-gray-600 px-3 py-1 rounded text-sm font-bold border border-gray-800 line-through">Từ Chối</span>}
                      </div>

                      <div className="flex gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <span className="font-bold text-lg">{r.customer_name}</span>
                            <span className="text-sm text-gray-500">{new Date(r.review_date).toLocaleString('vi-VN')}</span>
                          </div>
                          
                          <div className="text-cinemaAccent text-xl mb-3">
                            {[...Array(5)].map((_, i) => (
                              <span key={i} className={i < r.rating ? 'text-cinemaAccent' : 'text-gray-700'}>★</span>
                            ))}
                          </div>
                          
                          <p className="text-gray-300 whitespace-pre-line text-lg mb-4">{r.comment}</p>

                          {r.status === 'AI_Flagged' && r.ai_analysis && (
                            <div className="bg-red-950/30 border border-red-900/50 p-4 rounded-lg mb-4 mt-6">
                              <span className="text-red-500 font-bold mr-2">🤖 AI Phân Tích:</span>
                              <span className="text-red-300 italic">{r.ai_analysis}</span>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-3 mt-6 pt-4 border-t border-gray-800 items-center justify-between">
                            <div className="flex gap-3">
                              {r.status !== 'Approved' && r.status !== 'Rejected' && (
                                <>
                                  <button 
                                    onClick={() => handleUpdateStatus(r.name, 'Approved')}
                                    className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded transition-colors"
                                  >
                                    ✓ Phê Duyệt
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateStatus(r.name, 'Rejected')}
                                    className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-red-400 hover:text-red-300 font-bold rounded transition-colors border border-gray-700"
                                  >
                                    ✗ Từ Chối
                                  </button>
                                </>
                              )}
                              
                              {r.status === 'Approved' && (
                                <button 
                                  onClick={() => handleUpdateStatus(r.name, 'Rejected')}
                                  className="text-sm text-gray-500 hover:text-red-400 underline py-2"
                                >
                                  Hủy duyệt (Ẩn bình luận này)
                                </button>
                              )}
                            </div>

                            {/* Block Comment Button moved here */}
                            {r.owner && r.owner !== 'Guest' && (
                              <button 
                                onClick={() => handleToggleComment(r.owner, r.block_comments ? 0 : 1)}
                                className={`px-4 py-2 rounded font-bold transition-colors border ${r.block_comments ? 'bg-orange-900/50 text-orange-500 border-orange-900' : 'bg-gray-800 text-gray-300 hover:bg-orange-900/50 hover:text-orange-400 border-gray-700'}`}
                              >
                                {r.block_comments ? 'Bỏ Chặn Tài Khoản' : '⛔ Chặn Tài Khoản'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default AdminReviewsPage;
