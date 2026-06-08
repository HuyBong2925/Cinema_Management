import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
interface Notification {
  name: string;
  title: string;
  message: string;
  type: string;
  creation: string;
}

const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.customer_api.get_notifications');
      if (Array.isArray(res)) {
        setNotifications(res);
        setUnreadCount(res.length > 0 ? 1 : 0);
      } else if (res && res.status === 'success') {
        setNotifications(res.data || []);
        setUnreadCount(res.data?.length > 0 ? 1 : 0);
      }
    } catch (e) {
      console.error('Failed to fetch notifications', e);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Also listen for real-time broadcasts
    const handleBroadcast = () => {
      fetchNotifications();
      setUnreadCount(1);
    };
    window.addEventListener('global_broadcast', handleBroadcast);
    return () => {
      window.removeEventListener('global_broadcast', handleBroadcast);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
      setUnreadCount(0); // mark read
    }
  };

  const getIconColor = (type: string) => {
    switch(type) {
      case 'warning': return 'text-yellow-400';
      case 'error': return 'text-red-500';
      case 'success': return 'text-green-400';
      default: return 'text-blue-400';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={toggleDropdown}
        className="text-gray-300 hover:text-white relative p-1 transition-colors flex items-center justify-center"
      >
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 block h-2 w-2 rounded-full ring-2 ring-black bg-red-500"></span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 bg-gray-900 rounded-lg shadow-2xl border border-gray-700 overflow-hidden z-50">
          <div className="bg-gray-800 px-4 py-3 border-b border-gray-700 flex justify-between items-center">
            <h3 className="text-white font-bold text-sm uppercase tracking-wider">Thông Báo</h3>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-gray-500 text-sm">
                Không có thông báo nào.
              </div>
            ) : (
              notifications.map((n, i) => (
                <div key={i} className="p-4 border-b border-gray-800 hover:bg-gray-800/50 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className={`mt-1 ${getIconColor(n.type)}`}>
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                        <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 01.67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 11-.671-1.34l.041-.022zM12 9a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">{n.title}</h4>
                      <p className="text-xs text-gray-400 whitespace-pre-wrap leading-relaxed">{n.message}</p>
                      <p className="text-[10px] text-gray-600 mt-2">
                        {new Date(n.creation).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
