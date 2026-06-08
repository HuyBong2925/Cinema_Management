import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import api from '../../services/api';

interface LedgerEntry {
  name: string;
  product: string;
  product_name: string;
  posting_date: string;
  voucher_type: string;
  voucher_no: string;
  qty_change: number;
  stock_balance: number;
  remarks: string;
}

const StockLedgerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const productFilter = searchParams.get('product');
  
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLedger();
  }, [productFilter]);

  const fetchLedger = async () => {
    try {
      setLoading(true);
      const url = productFilter 
        ? `/api/method/cinema_management.api.inventory_api.get_stock_ledger?product_id=${productFilter}`
        : `/api/method/cinema_management.api.inventory_api.get_stock_ledger`;
        
      const res: any = await api.get(url);
      
      let data = [];
      if (Array.isArray(res)) {
        data = res;
      } else if (res && res.data) {
        data = res.data;
      }
      
      setLedger(data || []);
    } catch (err) {
      console.error(err);
      alert('Không thể tải dữ liệu Thẻ kho.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const renderVoucherType = (type: string) => {
    switch (type) {
      case 'Order': return <span className="px-2 py-1 bg-blue-900/50 text-blue-400 rounded text-xs font-bold border border-blue-800">POS: Bán Hàng</span>;
      case 'Inventory Receipt': return <span className="px-2 py-1 bg-green-900/50 text-green-400 rounded text-xs font-bold border border-green-800">Nhập Kho</span>;
      case 'Inventory Issue': return <span className="px-2 py-1 bg-red-900/50 text-red-400 rounded text-xs font-bold border border-red-800">Xuất Kho</span>;
      case 'Inventory Audit': return <span className="px-2 py-1 bg-purple-900/50 text-purple-400 rounded text-xs font-bold border border-purple-800">Kiểm Kê</span>;
      default: return <span className="px-2 py-1 bg-gray-800 text-gray-400 rounded text-xs font-bold">{type}</span>;
    }
  };

  if (loading) return <div className="p-8 text-white">Đang tải thẻ kho...</div>;

  return (
    <div className="p-8 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Thẻ Kho (Lịch Sử Biến Động)</h2>
          <p className="text-gray-400 mt-2">
            {productFilter 
              ? `Đang xem lịch sử của mặt hàng: ${productFilter}` 
              : `Toàn bộ dòng chảy hàng hóa trong hệ thống`}
          </p>
        </div>
        {productFilter && (
          <Link to="/inventory/ledger" className="text-blue-400 hover:text-blue-300 font-bold underline">
            Xem tất cả mặt hàng
          </Link>
        )}
      </div>

      <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800 shadow-xl">
        <table className="w-full text-left">
          <thead className="bg-gray-800 text-gray-400 text-sm">
            <tr>
              <th className="p-4 uppercase">Thời Gian</th>
              {!productFilter && <th className="p-4 uppercase">Mặt Hàng</th>}
              <th className="p-4 uppercase">Loại Giao Dịch</th>
              <th className="p-4 uppercase">Số Phiếu</th>
              <th className="p-4 uppercase text-right">Biến Động</th>
              <th className="p-4 uppercase text-right">Tồn Cuối</th>
              <th className="p-4 uppercase">Ghi chú</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800 text-sm">
            {ledger.length === 0 ? (
              <tr>
                <td colSpan={productFilter ? 6 : 7} className="p-8 text-center text-gray-500">Không có dữ liệu giao dịch nào.</td>
              </tr>
            ) : (
              ledger.map((entry, idx) => (
                <tr key={idx} className="hover:bg-gray-800/50 transition-colors">
                  <td className="p-4 font-mono text-gray-400">{formatDate(entry.posting_date)}</td>
                  {!productFilter && (
                    <td className="p-4">
                      <Link to={`/inventory/ledger?product=${entry.product}`} className="font-bold text-white hover:text-cinemaAccent">
                        {entry.product_name}
                      </Link>
                    </td>
                  )}
                  <td className="p-4">{renderVoucherType(entry.voucher_type)}</td>
                  <td className="p-4 font-mono text-gray-500">{entry.voucher_no}</td>
                  <td className={`p-4 text-right font-mono font-bold ${entry.qty_change > 0 ? 'text-green-500' : entry.qty_change < 0 ? 'text-red-500' : 'text-gray-500'}`}>
                    {entry.qty_change > 0 ? `+${entry.qty_change}` : entry.qty_change}
                  </td>
                  <td className="p-4 text-right font-mono text-lg font-black text-cinemaAccent">{entry.stock_balance}</td>
                  <td className="p-4 text-gray-400 max-w-[200px] truncate" title={entry.remarks}>{entry.remarks}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StockLedgerPage;
