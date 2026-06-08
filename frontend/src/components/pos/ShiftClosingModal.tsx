import React, { useEffect, useState } from 'react';
import api from '../../services/api';

interface ShiftSummary {
  total_orders: number;
  total_revenue: number;
  total_tickets: number;
  total_concessions: number;
  date: string;
}

interface ShiftClosingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const ShiftClosingModal: React.FC<ShiftClosingModalProps> = ({ isOpen, onClose, onConfirm }) => {
  const [summary, setSummary] = useState<ShiftSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadSummary();
    }
  }, [isOpen]);

  const loadSummary = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.pos_api.get_shift_summary');
      if (res) {
        setSummary(res);
      }
    } catch (e) {
      console.error(e);
      alert('Không thể lấy dữ liệu chốt ca');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReport = async () => {
    setSubmitting(true);
    try {
      const res: any = await api.post('/api/method/cinema_management.api.pos_api.submit_shift_report');
      if (res && res.status === 'success') {
        onConfirm(); // Callback để đăng xuất
      } else {
        alert(res?.message || 'Có lỗi xảy ra khi nộp báo cáo.');
      }
    } catch (e: any) {
      console.error(e);
      alert(e.response?.data?.message || 'Có lỗi xảy ra khi nộp báo cáo.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 rounded-2xl w-full max-w-md border border-gray-700 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gray-800 p-6 text-center border-b border-gray-700">
          <div className="w-16 h-16 bg-blue-900/50 rounded-full flex items-center justify-center mx-auto mb-4 border border-blue-800">
            <span className="text-3xl">📊</span>
          </div>
          <h2 className="text-2xl font-bold text-white">Báo Cáo Chốt Ca</h2>
          <p className="text-gray-400 mt-2">Dữ liệu tổng hợp trong ngày của bạn</p>
        </div>

        {/* Content */}
        <div className="p-6 flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center items-center h-48">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cinemaAccent"></div>
            </div>
          ) : summary ? (
            <div className="space-y-4">
              <div className="bg-gray-800 rounded-xl p-4 flex justify-between items-center">
                <div className="text-gray-400">Ngày làm việc</div>
                <div className="text-white font-bold">{summary.date}</div>
              </div>

              <div className="bg-gray-800 rounded-xl p-4 flex justify-between items-center">
                <div className="text-gray-400 flex items-center gap-2"><span>🧾</span> Tổng đơn hàng</div>
                <div className="text-white font-bold text-xl">{summary.total_orders}</div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-800 rounded-xl p-4 text-center">
                  <div className="text-gray-400 text-sm mb-1">Vé đã bán</div>
                  <div className="text-white font-bold text-2xl text-cinemaAccent">{summary.total_tickets}</div>
                </div>
                <div className="bg-gray-800 rounded-xl p-4 text-center">
                  <div className="text-gray-400 text-sm mb-1">Bắp nước</div>
                  <div className="text-white font-bold text-2xl text-pink-500">{summary.total_concessions}</div>
                </div>
              </div>

              <div className="bg-green-900/20 border border-green-900/50 rounded-xl p-4 mt-2">
                <div className="text-green-500 text-sm mb-1">Tổng doanh thu (Tiền mặt)</div>
                <div className="text-green-400 font-black text-3xl">
                  {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(summary.total_revenue)}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center text-gray-500 py-8">Không có dữ liệu</div>
          )}
        </div>

        {/* Actions */}
        <div className="p-6 bg-gray-800/50 flex gap-4">
          <button
            onClick={onClose}
            disabled={submitting}
            className="flex-1 py-3 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-bold transition-colors disabled:opacity-50"
          >
            Quay Lại
          </button>
          <button
            onClick={handleSubmitReport}
            disabled={submitting}
            className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-colors shadow-[0_0_15px_rgba(220,38,38,0.3)] flex items-center justify-center disabled:opacity-50"
          >
            {submitting ? (
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
            ) : (
              "Xác nhận & Đăng Xuất"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ShiftClosingModal;
