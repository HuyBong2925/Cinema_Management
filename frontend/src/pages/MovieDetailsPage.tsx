import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchMovieDetails, fetchShowtimes } from '../services/customerService';
import type { Movie, Showtime } from '../types';
import ShowtimeList from '../components/ShowtimeList';
import MovieReviews from '../components/MovieReviews';

const getYoutubeEmbedUrl = (url: string) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? `https://www.youtube.com/embed/${match[2]}` : null;
};

const MovieDetailsPage: React.FC = () => {
  const { movieName } = useParams<{ movieName: string }>();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      if (!movieName) return;
      try {
        setLoading(true);
        const [movieData, showtimesData] = await Promise.all([
          fetchMovieDetails(movieName),
          fetchShowtimes(movieName)
        ]);
        setMovie(movieData);
        setShowtimes(showtimesData);
      } catch (err: any) {
        setError(err.message || 'Lỗi khi tải chi tiết phim');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [movieName]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-cinemaAccent animate-pulse">
        <div className="text-xl font-semibold">Đang tải thông tin phim...</div>
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-red-500">
        <div className="text-xl font-semibold mb-2">Không thể tải chi tiết phim</div>
        <div className="text-sm">{error}</div>
        <Link to="/" className="mt-4 text-cinemaAccent underline">Quay lại trang chủ</Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Nút quay lại */}
      <Link to="/" className="inline-flex items-center text-gray-400 hover:text-cinemaAccent mb-6 transition-colors">
        <span className="mr-2">←</span> Quay lại
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        {/* Cột trái: Poster */}
        <div className="md:col-span-1">
          <div className="rounded-xl overflow-hidden shadow-2xl border border-gray-700">
             {movie.poster_url ? (
                <img src={movie.poster_url} alt={movie.title} className="w-full h-auto object-cover" />
              ) : (
                <div className="w-full aspect-[2/3] bg-gray-800 flex flex-col items-center justify-center text-gray-500">
                  <span className="text-5xl mb-2">🎬</span>
                  <span>Chưa có Poster</span>
                </div>
              )}
          </div>
        </div>

        {/* Cột phải: Thông tin & Lịch chiếu */}
        <div className="md:col-span-2">
          <h1 className="text-4xl font-black text-white mb-2">{movie.title}</h1>
          <div className="flex flex-wrap items-center gap-4 mb-6">
            <span className="bg-cinemaAccent text-cinemaPrimary font-bold px-3 py-1 rounded text-sm">
              {movie.age_restriction || 'P'}
            </span>
            <span className="text-gray-300 flex items-center">
              <span className="mr-1">⏱</span> {movie.duration} phút
            </span>
            <span className="text-gray-300">
              Ngôn ngữ: <strong className="text-white">{movie.language || 'Đang cập nhật'}</strong>
            </span>
            <span className="text-gray-300">
              Khởi chiếu: <strong className="text-white">{movie.release_date}</strong>
            </span>
          </div>

          <div className="mb-8 text-gray-300 leading-relaxed bg-gray-800/50 p-6 rounded-lg border border-gray-700">
            <h3 className="text-lg font-bold text-white mb-2">Nội dung phim</h3>
            <div dangerouslySetInnerHTML={{ __html: movie.description || 'Chưa có thông tin nội dung.' }} />
          </div>

          {/* Trailer */}
          {movie.trailer_url && getYoutubeEmbedUrl(movie.trailer_url) && (
            <div className="mb-8 bg-black p-1 rounded-xl border border-gray-800 shadow-2xl overflow-hidden">
              <div className="p-4 bg-gray-900 border-b border-gray-800">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <span className="text-red-500">▶</span> Trailer Chính Thức
                </h3>
              </div>
              <div className="relative w-full aspect-video bg-black">
                <iframe 
                  className="absolute top-0 left-0 w-full h-full"
                  src={getYoutubeEmbedUrl(movie.trailer_url)!} 
                  title="YouTube video player" 
                  frameBorder="0" 
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                  allowFullScreen
                ></iframe>
              </div>
            </div>
          )}

          {/* Lịch chiếu */}
          <div>
            <h3 className="text-2xl font-bold text-cinemaAccent mb-6 border-b border-gray-700 pb-2">
              Lịch Chiếu Phim
            </h3>
            <ShowtimeList showtimes={showtimes} />
          </div>
          
          {/* Đánh giá */}
          <MovieReviews movieId={movie.name} />
        </div>
      </div>
    </div>
  );
};

export default MovieDetailsPage;
