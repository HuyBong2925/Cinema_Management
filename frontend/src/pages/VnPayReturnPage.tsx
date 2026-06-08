import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const VnPayReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Đang đối soát giao dịch với VNPAY...');

  useEffect(() => {
    const verifyPayment = async () => {
      try {
        // Gom các params lại
        const params: Record<string, string> = {};
        searchParams.forEach((val, key) => {
          params[key] = val;
        });
        
        // Gọi API backend để hash lại chữ ký và cập nhật DB
        const res: any = await api.get('/api/method/cinema_management.api.vnpay_api.vnpay_return', { params });
        
        // res có thể là true/false (nếu unwrap data) hoặc nguyên object response.data
        if (res === true || (res && res.message && res.message.status === 'success') || (res && res.status === 'success')) {
          setStatus('success');
          setMessage('Giao dịch thành công! Đơn hàng đã được xác nhận.');
        } else {
          setStatus('error');
          
          let errorText = 'Xác thực chữ ký hoặc thanh toán thất bại.';
          if (res?.message && typeof res.message === 'string') {
            errorText = res.message;
          } else if (res?.message?.message && typeof res.message.message === 'string') {
            errorText = res.message.message;
          }
          
          setMessage(errorText);
        }
      } catch (err: any) {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Có lỗi kỹ thuật xảy ra trong quá trình đối soát.');
      }
    };
    
    if (searchParams.toString()) {
      verifyPayment();
    } else {
      setStatus('error');
      setMessage('Không tìm thấy thông số trả về từ VNPAY.');
    }
  }, [searchParams]);

  return (
    <div className="min-h-[80vh] flex items-center justify-center text-white px-4">
      <div className="bg-gray-900 border border-gray-800 p-8 rounded-2xl max-w-lg w-full text-center shadow-2xl relative overflow-hidden">
        
        {status === 'loading' && (
          <div className="animate-pulse">
            <div className="w-20 h-20 border-4 border-t-cinemaAccent border-gray-700 rounded-full animate-spin mx-auto mb-6"></div>
            <h2 className="text-2xl font-bold mb-2">Đang xử lý</h2>
            <p className="text-gray-400">{message}</p>
          </div>
        )}
        
        {status === 'success' && (
          <div>
            <div className="w-24 h-24 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            </div>
            <h2 className="text-3xl font-black text-white mb-2">Thanh Toán Thành Công</h2>
            <p className="text-green-400 mb-8">{message}</p>
            <div className="p-4 bg-gray-800 rounded-xl mb-8 border border-gray-700">
               <p className="text-sm text-gray-400">Vé của bạn đã được xuất và lưu vào Hồ sơ. Vui lòng sử dụng mã QR để check-in tại rạp.</p>
            </div>
            <Link to="/profile" className="inline-block bg-cinemaAccent text-black font-bold py-3 px-8 rounded-lg hover:bg-yellow-400 transition-colors">
              XEM VÉ NGAY
            </Link>
          </div>
        )}
        
        {status === 'error' && (
          <div>
            <div className="w-24 h-24 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" /></svg>
            </div>
            <h2 className="text-3xl font-black text-white mb-2">Giao Dịch Thất Bại</h2>
            <p className="text-red-400 mb-8">{message}</p>
            <button onClick={() => navigate(-1)} className="inline-block bg-gray-700 text-white font-bold py-3 px-8 rounded-lg hover:bg-gray-600 transition-colors border border-gray-600">
              QUAY LẠI TRANG THANH TOÁN
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default VnPayReturnPage;
