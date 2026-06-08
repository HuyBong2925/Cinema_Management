import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';

const InventoryDashboardPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInventory();
  }, []);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const res: any = await api.get('/api/method/cinema_management.api.inventory_api.get_inventory_forecast?days=14');
      
      // Unwrap data array similarly to what we did in AdminShiftReportsPage
      let data = [];
      if (Array.isArray(res)) {
        data = res;
      } else if (res && res.data) {
        data = res.data;
      }
      
      setProducts(data || []);
    } catch (err) {
      console.error(err);
      alert('Không thể tải dữ liệu kho.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-8 text-white">Đang tải dữ liệu kho...</div>;

  return (
    <div className="p-8 text-white">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Quản Lý Tồn Kho</h2>
          <p className="text-gray-400 mt-2">Theo dõi và cảnh báo mặt hàng chạm mức tối thiểu</p>
        </div>
        <div className="flex gap-3">
          <Link to="/inventory/audit/new" className="px-6 py-3 bg-purple-600 text-white font-bold rounded hover:bg-purple-700 transition-colors shadow-lg shadow-purple-900/50">
            KIỂM KÊ KHO
          </Link>
          <Link to="/inventory/issue/new" className="px-6 py-3 bg-red-600 text-white font-bold rounded hover:bg-red-700 transition-colors shadow-lg shadow-red-900/50">
            XUẤT KHO
          </Link>
          <Link to="/inventory/receipts/new" className="px-6 py-3 bg-cinemaAccent text-black font-bold rounded hover:bg-yellow-400 transition-colors shadow-lg shadow-yellow-900/50">
            + LẬP PHIẾU NHẬP
          </Link>
        </div>
      </div>

      <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800 shadow-xl">
        <table className="w-full text-left">
          <thead className="bg-gray-800 text-gray-400 text-sm">
            <tr>
              <th className="p-4 uppercase">Mã Mặt Hàng</th>
              <th className="p-4 uppercase">Tên Mặt Hàng</th>
              <th className="p-4 uppercase text-right">Tồn Kho Hiện Tại</th>
              <th className="p-4 uppercase text-right">Tốc Độ Tiêu Thụ</th>
              <th className="p-4 uppercase text-center">Dự Báo Cạn Kho (AI)</th>
              <th className="p-4 uppercase text-right">Thao Tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800 text-sm">
            {products.map((p, idx) => {
              if (p.is_combo) return null; // Dự phòng nếu API trả về combo
              
              const minAlert = p.min_stock_alert || 50;
              const maxCapacity = Math.max(p.current_stock, minAlert * 5);
              const percentage = Math.min(100, Math.max(0, (p.current_stock / maxCapacity) * 100));
              const isLowStock = p.current_stock <= minAlert;
              
              let forecastColor = 'text-green-500 bg-green-900/20 border-green-500/50';
              let forecastLabel = 'An Toàn';
              if (p.days_remaining !== 'N/A') {
                if (p.days_remaining <= 3) {
                  forecastColor = 'text-red-500 bg-red-900/20 border-red-500/50 font-black animate-pulse';
                  forecastLabel = `Cạn trong ${p.days_remaining} ngày`;
                } else if (p.days_remaining <= 7) {
                  forecastColor = 'text-yellow-500 bg-yellow-900/20 border-yellow-500/50 font-bold';
                  forecastLabel = `Cạn trong ${p.days_remaining} ngày`;
                } else {
                  forecastLabel = `Đủ dùng ${p.days_remaining} ngày`;
                }
              } else if (p.avg_daily_consumption === 0) {
                forecastColor = 'text-gray-400 bg-gray-800 border-gray-700';
                forecastLabel = 'Chưa có data';
              }
              
              return (
                <tr key={idx} className={`hover:bg-gray-800/50 transition-colors ${isLowStock ? 'bg-red-900/10' : ''}`}>
                  <td className="p-4 font-mono text-gray-400">{p.product_id || p.name}</td>
                  <td className="p-4 font-bold">{p.product_name}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-3">
                      <div className="flex-1 max-w-[150px] h-2 bg-gray-800 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all duration-1000 ${isLowStock ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)] animate-pulse' : 'bg-green-500'}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className={`font-mono text-lg font-bold w-12 text-right ${isLowStock ? 'text-red-500' : 'text-green-500'}`}>
                        {p.current_stock}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 text-right font-mono text-gray-300">
                    {p.avg_daily_consumption > 0 ? `~${p.avg_daily_consumption}/ngày` : '-'}
                  </td>
                  <td className="p-4 text-center">
                    <span className={`inline-block px-3 py-1 rounded text-xs border ${forecastColor}`}>
                      {forecastLabel}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <Link to={`/inventory/ledger?product=${p.product_id || p.name}`} className="text-blue-400 hover:text-blue-300 font-semibold underline">
                      Thẻ kho
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        
        {products.length === 0 && (
          <div className="p-8 text-center text-gray-500">Chưa có dữ liệu sản phẩm trong kho.</div>
        )}
      </div>
    </div>
  );
};

export default InventoryDashboardPage;
