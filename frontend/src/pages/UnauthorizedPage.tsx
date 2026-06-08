import React from 'react';
import { Link } from 'react-router-dom';

const UnauthorizedPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-cinemaPrimary flex flex-col items-center justify-center text-white p-4">
      <h1 className="text-6xl mb-4">🚫</h1>
      <h2 className="text-3xl font-bold mb-2">Không có quyền truy cập</h2>
      <p className="text-gray-400 mb-8">Tài khoản của bạn không có vai trò phù hợp để xem trang này.</p>
      <Link to="/" className="bg-cinemaAccent text-cinemaPrimary font-bold py-2 px-6 rounded hover:bg-yellow-400 transition-colors">
        Quay lại Trang Chủ
      </Link>
    </div>
  );
};

export default UnauthorizedPage;
