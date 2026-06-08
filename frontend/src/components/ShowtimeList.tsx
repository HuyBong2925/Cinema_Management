import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Showtime } from '../types';

interface Props {
  showtimes: Showtime[];
}

const ShowtimeList: React.FC<Props> = ({ showtimes }) => {
  const [selectedDate, setSelectedDate] = useState<string>('');

  if (showtimes.length === 0) {
    return <div className="text-gray-400 py-4">Chưa có lịch chiếu nào cho phim này.</div>;
  }

  // Lấy danh sách các ngày có suất chiếu (định dạng YYYY-MM-DD)
  const uniqueDates = Array.from(new Set(showtimes.map(st => {
    const d = new Date(st.start_time);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }))).sort();

  useEffect(() => {
    if (uniqueDates.length > 0 && !selectedDate) {
      setSelectedDate(uniqueDates[0]);
    }
  }, [uniqueDates]);

  // Hàm format ngày sang Thứ (ví dụ: Thứ Hai, 8/6)
  const formatDateLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    const dayOfWeek = d.getDay();
    const days = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    const dateLabel = `${d.getDate()}/${d.getMonth() + 1}`;
    
    // Kiểm tra xem có phải hôm nay không
    const today = new Date();
    const isToday = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    
    if (isToday) return `Hôm nay (${dateLabel})`;
    return `${days[dayOfWeek]} (${dateLabel})`;
  };

  // Lọc showtimes theo selectedDate
  const filteredShowtimes = showtimes.filter(st => {
    const d = new Date(st.start_time);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return dateStr === selectedDate;
  });

  // Nhóm suất chiếu theo phòng (của ngày đã chọn)
  const groupedByRoom = filteredShowtimes.reduce((acc, showtime) => {
    // @ts-ignore - room_name added from backend
    const roomKey = showtime.room_name || showtime.room;
    if (!acc[roomKey]) {
      acc[roomKey] = [];
    }
    acc[roomKey].push(showtime);
    return acc;
  }, {} as Record<string, Showtime[]>);

  return (
    <div className="space-y-6">
      {/* Thanh chọn ngày */}
      <div className="flex overflow-x-auto gap-3 pb-2 custom-scrollbar">
        {uniqueDates.map(dateStr => (
          <button
            key={dateStr}
            onClick={() => setSelectedDate(dateStr)}
            className={`whitespace-nowrap px-6 py-3 rounded-lg font-bold text-sm transition-all duration-300 ${
              selectedDate === dateStr 
                ? 'bg-cinemaAccent text-cinemaPrimary shadow-[0_0_15px_rgba(255,215,0,0.4)]' 
                : 'bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700'
            }`}
          >
            {formatDateLabel(dateStr)}
          </button>
        ))}
      </div>

      {/* Danh sách suất chiếu */}
      {filteredShowtimes.length === 0 ? (
        <div className="text-gray-400 py-4">Không có suất chiếu nào trong ngày này.</div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {Object.entries(groupedByRoom).map(([room, times]) => (
            <div key={room} className="bg-gray-800 rounded-lg p-5 border border-gray-700">
              <h4 className="text-xl font-bold text-white mb-4 border-l-4 border-cinemaAccent pl-3">{room}</h4>
              <div className="flex flex-wrap gap-3">
                {times.map((st) => {
                  const startDate = new Date(st.start_time);
                  const timeString = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  return (
                    <Link to={`/showtime/${st.name}/seats`} key={st.name} className="block bg-gray-900 border border-gray-600 hover:border-cinemaAccent hover:bg-cinemaAccent/10 cursor-pointer rounded-md p-3 transition-colors text-center min-w-[100px]">
                      <div className="text-2xl font-bold text-cinemaAccent mb-1">{timeString}</div>
                      <div className="text-sm font-semibold text-white">{st.base_price.toLocaleString('vi-VN')} đ</div>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ShowtimeList;
