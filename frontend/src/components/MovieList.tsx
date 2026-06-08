import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { fetchMovies } from '../services/customerService';
import type { Movie } from '../types';

const MovieList: React.FC = () => {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'showing' | 'coming'>('showing');

  useEffect(() => {
    const loadMovies = async () => {
      try {
        const data = await fetchMovies();
        setMovies(data);
      } catch (err: any) {
        setError(err.message || 'Lỗi khi tải dữ liệu phim');
      } finally {
        setLoading(false);
      }
    };
    loadMovies();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-cinemaAccent animate-pulse">
        <div className="text-xl font-semibold">Đang tải danh sách phim...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-red-500">
        <div className="text-xl font-semibold mb-2">Không thể tải dữ liệu</div>
        <div className="text-sm">{error}</div>
      </div>
    );
  }

  const showingMovies = movies.filter(m => m.status === 'Đang chiếu');
  const comingMovies = movies.filter(m => m.status === 'Sắp chiếu');
  const displayMovies = activeTab === 'showing' ? showingMovies : comingMovies;

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4 border-b border-gray-800 pb-4">
        <h2 className="text-3xl font-black text-white uppercase tracking-wide border-l-4 border-cinemaAccent pl-4">
          Lịch Chiếu Phim
        </h2>
        
        <div className="flex space-x-2 bg-gray-900 p-1.5 rounded-xl border border-gray-800 relative z-20 shadow-lg">
          <button 
            type="button"
            onClick={() => setActiveTab('showing')}
            className={`px-8 py-2.5 rounded-lg font-bold text-sm uppercase transition-all duration-300 cursor-pointer flex-1 md:flex-none text-center ${activeTab === 'showing' ? 'bg-cinemaAccent text-black shadow-lg shadow-cinemaAccent/20' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
          >
            Đang Chiếu ({showingMovies.length})
          </button>
          <button 
            type="button"
            onClick={() => setActiveTab('coming')}
            className={`px-8 py-2.5 rounded-lg font-bold text-sm uppercase transition-all duration-300 cursor-pointer flex-1 md:flex-none text-center ${activeTab === 'coming' ? 'bg-cinemaAccent text-black shadow-lg shadow-cinemaAccent/20' : 'text-gray-400 hover:text-white hover:bg-gray-800'}`}
          >
            Sắp Chiếu ({comingMovies.length})
          </button>
        </div>
      </div>

      {displayMovies.length === 0 ? (
        <div className="text-center py-20 text-gray-500 bg-gray-900/50 rounded-xl border border-gray-800 border-dashed">
          <div className="text-xl">Hiện chưa có phim nào trong mục này.</div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {displayMovies.map((movie) => (
            <div 
              key={movie.name} 
              className="group bg-gray-900 rounded-xl overflow-hidden shadow-lg hover:shadow-cinemaAccent/20 hover:-translate-y-1.5 transition-all duration-300 border border-gray-800 hover:border-cinemaAccent/50 flex flex-col"
            >
            <Link to={`/movie/${movie.name}`} className="relative aspect-[2/3] w-full overflow-hidden block">
              {movie.poster_url ? (
                <img 
                  src={movie.poster_url} 
                  alt={movie.title} 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                />
              ) : (
                <div className="w-full h-full bg-gray-700 flex flex-col items-center justify-center text-gray-500">
                  <span className="text-4xl mb-2">🎬</span>
                  <span>Chưa có Poster</span>
                </div>
              )}
              
              <div className="absolute top-3 right-3 bg-cinemaAccent text-cinemaPrimary font-black px-2 py-1 rounded shadow text-xs">
                {movie.age_restriction || 'P'}
              </div>
            </Link>
            
            
            <div className="p-4 flex-1 flex flex-col">
              <h3 className="text-lg font-bold text-white mb-1 line-clamp-2 leading-tight flex-1">{movie.title}</h3>
              <div className="flex items-center text-xs text-gray-400 mt-2 mb-3 space-x-2">
                <span className="flex items-center"><span className="mr-1">⏱</span>{movie.duration} phút</span>
                <span>|</span>
                <span>{movie.release_date}</span>
              </div>
              <Link to={`/movie/${movie.name}`} className="block w-full text-center text-xs bg-gray-800 text-white border border-gray-700 hover:border-cinemaAccent hover:bg-cinemaAccent hover:text-black font-bold py-2 px-3 rounded transition-all duration-300">
                Chi Tiết & Đặt Vé
              </Link>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
};

export default MovieList;
