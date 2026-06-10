import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const GlobalBroadcastNotification: React.FC = () => {
  const [notification, setNotification] = useState<{title: string, message: string, type: string} | null>(null);

  useEffect(() => {
    const socket = io(`http://${window.location.hostname}:9000/cinema.localhost`, { 
      path: '/socket.io', 
      withCredentials: true 
    });

    socket.on('global_notification', (data: any) => {
      setNotification(data);
      
      // Tự động ẩn sau 15 giây nếu không phải loại warning
      if (data.type !== 'warning') {
        setTimeout(() => setNotification(null), 15000);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  if (!notification) return null;

  const bgColors = {
    info: 'bg-blue-600',
    warning: 'bg-yellow-600',
    promo: 'bg-pink-600'
  };

  const icons = {
    info: 'ℹ️',
    warning: '⚠️',
    promo: '🎁'
  };

  const bgColor = bgColors[notification.type as keyof typeof bgColors] || bgColors.info;
  const icon = icons[notification.type as keyof typeof icons] || icons.info;

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] w-full max-w-md">
      <div className={`animate-[slideDown_0.5s_ease-out] ${bgColor} text-white p-4 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/20 relative overflow-hidden backdrop-blur-md`}>
        {/* Animated Background effect */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full animate-[shimmer_2s_infinite]"></div>
        
        <button 
          onClick={() => setNotification(null)}
          className="absolute top-2 right-2 text-white/70 hover:text-white"
        >
          ✖
        </button>
        
        <div className="flex gap-4 relative z-10">
          <div className="text-3xl flex-shrink-0">{icon}</div>
          <div>
            <h3 className="font-black text-lg uppercase tracking-wide drop-shadow-md">{notification.title}</h3>
            <p className="mt-1 text-sm text-white/90 leading-relaxed font-medium">
              {notification.message}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalBroadcastNotification;
