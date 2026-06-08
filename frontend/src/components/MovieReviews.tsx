import React, { useState, useEffect } from 'react';
import { fetchMovieReviews, submitMovieReview } from '../services/customerService';
import { useAuthStore } from '../store/authStore';

interface MovieReviewsProps {
  movieId: string;
}

const MovieReviews: React.FC<MovieReviewsProps> = ({ movieId }) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  const user = useAuthStore(state => state.user);

  const loadReviews = async () => {
    try {
      const data = await fetchMovieReviews(movieId);
      setReviews(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [movieId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      alert('Vui lòng nhập nội dung đánh giá!');
      return;
    }
    
    setSubmitting(true);
    try {
      const res = await submitMovieReview(movieId, rating, comment);
      if (res && res.review_status === 'Approved') {
        alert('Cảm ơn bạn! Đánh giá của bạn đã được đăng thành công.');
        loadReviews(); // Reload list
      } else if (res && res.review_status === 'AI_Flagged') {
        alert('Đánh giá của bạn đã được ghi nhận và đang chờ quản trị viên duyệt (Có thể do hệ thống lọc tự động nghi ngờ nội dung không phù hợp).');
      }
      setShowForm(false);
      setComment('');
      setRating(5);
    } catch (err: any) {
      alert(err.message || 'Không thể gửi đánh giá lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const avgRating = reviews.length > 0 
    ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
    : 0;

  return (
    <div className="mt-12 bg-gray-900 rounded-xl p-8 border border-gray-800 shadow-2xl">
      <div className="flex justify-between items-end mb-8 border-b border-gray-800 pb-4">
        <div>
          <h3 className="text-3xl font-black text-white">Đánh Giá Từ Khán Giả</h3>
          <div className="flex items-center gap-4 mt-2">
            <div className="text-4xl font-bold text-cinemaAccent">{avgRating} <span className="text-2xl">★</span></div>
            <div className="text-gray-400">Dựa trên {reviews.length} lượt đánh giá</div>
          </div>
        </div>
        
        {user ? (
          <button 
            onClick={() => setShowForm(!showForm)}
            className="px-6 py-3 bg-cinemaAccent text-black font-bold rounded hover:bg-yellow-400 transition-colors"
          >
            {showForm ? 'Đóng lại' : 'Viết đánh giá'}
          </button>
        ) : (
          <div className="text-sm text-gray-500 italic">Vui lòng đăng nhập để đánh giá</div>
        )}
      </div>

      {showForm && (
        <div className="mb-10 bg-gray-800 p-6 rounded-lg border border-gray-700 animate-fade-in">
          <h4 className="text-xl font-bold text-white mb-4">Đánh giá của bạn</h4>
          <form onSubmit={handleSubmit}>
            <div className="mb-4 flex items-center gap-2">
              <span className="text-gray-400 mr-2">Chất lượng phim:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`text-3xl ${rating >= star ? 'text-cinemaAccent' : 'text-gray-600'} hover:scale-110 transition-transform`}
                >
                  ★
                </button>
              ))}
            </div>
            
            <div className="mb-4">
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ cảm nhận của bạn về bộ phim này (không tiết lộ nội dung quan trọng nhé)..."
                className="w-full h-32 bg-gray-900 border border-gray-700 text-white p-4 rounded focus:outline-none focus:border-cinemaAccent resize-none"
                required
              />
            </div>
            
            <div className="flex justify-end gap-3">
              <button 
                type="button" 
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-gray-400 hover:text-white transition-colors"
              >
                Hủy
              </button>
              <button 
                type="submit" 
                disabled={submitting}
                className="px-8 py-2 bg-cinemaAccent text-black font-bold rounded hover:bg-yellow-400 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Đang gửi...' : 'GỬI ĐÁNH GIÁ'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-6">
        {loading ? (
          <div className="text-center text-gray-500 py-10">Đang tải đánh giá...</div>
        ) : reviews.length === 0 ? (
          <div className="text-center text-gray-500 py-10">
            Chưa có đánh giá nào cho phim này. Hãy là người đầu tiên!
          </div>
        ) : (
          reviews.map((r, idx) => (
            <div key={idx} className="bg-gray-800/50 p-6 rounded-lg border border-gray-800">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-white text-lg">{r.customer_name}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {new Date(r.review_date).toLocaleDateString('vi-VN')}
                  </div>
                </div>
                <div className="text-cinemaAccent font-bold text-xl flex gap-1">
                  {[...Array(5)].map((_, i) => (
                    <span key={i} className={i < r.rating ? 'text-cinemaAccent' : 'text-gray-700'}>★</span>
                  ))}
                </div>
              </div>
              <p className="text-gray-300 leading-relaxed whitespace-pre-line">{r.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default MovieReviews;
