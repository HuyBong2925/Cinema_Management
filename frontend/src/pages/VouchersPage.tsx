import React, { useEffect, useState } from 'react';
import api from '../services/api';

interface Voucher {
  name: string;
  code: string;
  discount_type: string;
  discount_amount: number;
  min_spend: number;
  expiry_date: string;
  max_usage: number;
  usage_count: number;
}

const VouchersPage: React.FC = () => {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const fetchVouchers = async () => {
      try {
        const res: any = await api.get('/api/method/cinema_management.api.customer_api.get_active_vouchers');
        if (Array.isArray(res)) {
          setVouchers(res);
        } else if (res && res.status === 'success') {
          setVouchers(res.data || []);
        }
      } catch (error) {
        console.error("Failed to load vouchers", error);
      } finally {
        setLoading(false);
      }
    };
    fetchVouchers();
  }, []);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white uppercase tracking-wider mb-2 border-l-4 border-cinemaAccent pl-4">Khuyến Mãi & Ưu Đãi</h1>
        <p className="text-gray-400">Săn ngay các mã giảm giá hấp dẫn để tận hưởng điện ảnh với mức giá siêu hời.</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cinemaAccent"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {vouchers.map((voucher, idx) => (
            <div key={idx} className="bg-gray-900 border border-gray-700 rounded-xl overflow-hidden shadow-lg flex flex-col relative group">
              {/* Top accent line */}
              <div className="h-2 w-full bg-gradient-to-r from-cinemaAccent to-yellow-600"></div>
              
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="bg-black border border-dashed border-gray-600 px-3 py-1 rounded">
                    <span className="text-xl font-mono font-bold text-cinemaAccent tracking-widest">{voucher.code}</span>
                  </div>
                  <button 
                    onClick={() => handleCopy(voucher.code)}
                    className="text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 p-2 rounded transition-colors"
                    title="Sao chép mã"
                  >
                    {copiedCode === voucher.code ? (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-green-400">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
                      </svg>
                    )}
                  </button>
                </div>
                
                <h3 className="text-2xl font-bold text-white mb-1">
                  {voucher.discount_type === 'Percentage' 
                    ? `Giảm ${voucher.discount_amount}%` 
                    : `Giảm ${voucher.discount_amount.toLocaleString('vi-VN')}đ`}
                </h3>
                
                <p className="text-sm text-gray-400 mb-4">
                  Áp dụng cho đơn hàng từ <span className="font-bold text-white">{voucher.min_spend.toLocaleString('vi-VN')}đ</span>
                </p>

                <div className="mt-auto pt-4 border-t border-gray-800 grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="block text-gray-500 mb-1">Hạn sử dụng</span>
                    <span className="text-gray-300 font-medium">
                      {voucher.expiry_date ? voucher.expiry_date : 'Vô thời hạn'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-gray-500 mb-1">Đã dùng</span>
                    <span className="text-gray-300 font-medium">
                      {voucher.usage_count} / {voucher.max_usage > 0 ? voucher.max_usage : '∞'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {vouchers.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-500">
              Hiện tại chưa có chương trình khuyến mãi nào.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VouchersPage;
