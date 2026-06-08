import React from 'react';
import MovieList from '../components/MovieList';

const HomePage: React.FC = () => {
  return (
    <>
      <div className="w-full h-[30vh] bg-gradient-to-r from-gray-900 to-black flex items-center justify-center border-b border-gray-800">
        <div className="text-center px-4">
          <h2 className="text-4xl md:text-5xl font-black text-white mb-4">Trải nghiệm điện ảnh đỉnh cao</h2>
          <p className="text-gray-400 text-lg">Đặt vé nhanh chóng, tiện lợi, an toàn.</p>
        </div>
      </div>
      <MovieList />
    </>
  );
};

export default HomePage;
