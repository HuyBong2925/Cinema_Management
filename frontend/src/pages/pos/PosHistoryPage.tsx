import React, { useState, useEffect } from 'react';
import api from '../../services/api';

interface OrderInfo {
  name: string;
  customer: string;
  total_price: number;
  final_amount: number;
  order_date: string;
  payment_status: string;
  staff_in_charge: string;
  ticket_count: number;
  concession_desc: string;
}

const formatMoney = (amount: number) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

const PosHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<OrderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res: any = await api.post('/api/method/cinema_management.api.pos_api.get_pos_orders');
      if (Array.isArray(res)) {
        setOrders(res);
      } else if (res && res.data) {
        setOrders(res.data);
      }
    } catch (error) {
      console.error("Failed to fetch orders", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleCancelOrder = async (orderId: string) => {
    if (!window.confirm(`Bạn có chắc chắn muốn HỦY đơn hàng ${orderId}?\nLưu ý: Hành động này sẽ giải phóng ghế và hoàn trả bắp nước về kho.`)) {
      return;
    }
    
    setCancelling(orderId);
    try {
      const res: any = await api.post('/api/method/cinema_management.api.pos_api.cancel_pos_order', {
        order_id: orderId
      });
      alert(res.message || "Đã hủy đơn hàng thành công");
      fetchOrders();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Có lỗi xảy ra khi hủy đơn';
      alert(msg);
    } finally {
      setCancelling(null);
    }
  };

  return (
    <div className="h-full flex flex-col p-6 text-white overflow-hidden">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-3xl font-black text-white">📜 Lịch Sử Giao Dịch (Hôm nay)</h2>
        <button 
          onClick={fetchOrders}
          className="bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 border border-gray-600"
        >
          🔄 Làm mới
        </button>
      </div>

      <div className="flex-1 bg-gray-900 rounded-xl border border-gray-700 overflow-hidden flex flex-col">
        {loading ? (
          <div className="flex-1 flex justify-center items-center">
             <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinemaAccent"></div>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex-1 flex justify-center items-center text-gray-500">
             Chưa có đơn hàng nào trong ngày hôm nay.
          </div>
        ) : (
          <div className="overflow-x-auto flex-1 custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-black text-gray-400 text-sm uppercase tracking-wider">
                  <th className="p-4 border-b border-gray-700 font-medium">Mã Đơn</th>
                  <th className="p-4 border-b border-gray-700 font-medium">Thời Gian</th>
                  <th className="p-4 border-b border-gray-700 font-medium">Chi tiết</th>
                  <th className="p-4 border-b border-gray-700 font-medium text-right">Tổng Tiền</th>
                  <th className="p-4 border-b border-gray-700 font-medium text-center">Trạng Thái</th>
                  <th className="p-4 border-b border-gray-700 font-medium text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const isCancelled = o.payment_status === 'Cancelled';
                  return (
                    <tr key={o.name} className={`hover:bg-gray-800/50 transition border-b border-gray-800 ${isCancelled ? 'opacity-60' : ''}`}>
                      <td className="p-4 font-mono font-bold text-cinemaAccent">{o.name}</td>
                      <td className="p-4 text-sm text-gray-300">{new Date(o.order_date).toLocaleString('vi-VN')}</td>
                      <td className="p-4 text-sm">
                        <div><span className="text-gray-400">Vé:</span> {o.ticket_count} vé</div>
                        {o.concession_desc && <div><span className="text-gray-400">Kèm:</span> {o.concession_desc}</div>}
                      </td>
                      <td className="p-4 font-bold text-right text-lg">{formatMoney(o.total_price)}</td>
                      <td className="p-4 text-center">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${isCancelled ? 'bg-red-900/50 text-red-400 border border-red-800' : 'bg-green-900/50 text-green-400 border border-green-800'}`}>
                          {isCancelled ? 'Đã Hủy' : 'Thành Công'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        {!isCancelled && (
                          <button
                            onClick={() => handleCancelOrder(o.name)}
                            disabled={cancelling === o.name}
                            className="bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white px-4 py-2 rounded font-bold text-sm transition"
                          >
                            {cancelling === o.name ? 'Đang Hủy...' : 'Hoàn / Hủy'}
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PosHistoryPage;
