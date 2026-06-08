import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchProducts, createOrder } from '../services/customerService';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { Seat } from '../types';

interface CheckoutState {
  selectedSeats: Seat[];
  showtimeId: string;
}

const CheckoutPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as CheckoutState;
  
  const [products, setProducts] = useState<any[]>([]);
  const [cart, setCart] = useState<{ [key: string]: number }>({});
  const [loading, setLoading] = useState(false);
  const [basePrice, setBasePrice] = useState(120000);
  
  // Voucher & Loyalty states
  const [voucherCode, setVoucherCode] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{code: string, discount: number} | null>(null);
  const [voucherError, setVoucherError] = useState('');
  const [voucherLoading, setVoucherLoading] = useState(false);
  
  const [userPoints, setUserPoints] = useState(0);
  const [usePoints, setUsePoints] = useState(false);
  
  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated || !state?.selectedSeats || state.selectedSeats.length === 0) {
      navigate('/');
      return;
    }
    const loadData = async () => {
      try {
        const [productsData, showtimeRes, profileRes] = await Promise.all([
          fetchProducts(),
          api.get('/api/method/cinema_management.api.customer_api.get_showtime_info', { params: { showtime_name: state.showtimeId } }),
          api.get('/api/method/cinema_management.api.customer_api.get_my_profile')
        ]);
        setProducts(productsData);
        if (showtimeRes && (showtimeRes as any).base_price) {
          setBasePrice((showtimeRes as any).base_price);
        }
        if (profileRes && (profileRes as any).data && (profileRes as any).data.loyalty_points !== undefined) {
          setUserPoints((profileRes as any).data.loyalty_points);
        } else if (profileRes && (profileRes as any).loyalty_points !== undefined) {
          setUserPoints((profileRes as any).loyalty_points);
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, [isAuthenticated, state, navigate]);

  if (!state) return null;

  const handleUpdateCart = (productName: string, qty: number) => {
    setCart(prev => ({
      ...prev,
      [productName]: Math.max(0, (prev[productName] || 0) + qty)
    }));
  };

  // Tính tiền vé thực tế từ DB
  let ticketTotal = 0;
  state.selectedSeats.forEach(s => {
    let price = basePrice;
    if (s.seat_type === 'VIP') price += 20000;
    if (s.seat_type === 'Sweetbox') price += 40000;
    ticketTotal += price;
  });

  let productTotal = 0;
  products.forEach(p => {
    if (cart[p.name]) {
      productTotal += p.price * cart[p.name];
    }
  });

  const subtotal = ticketTotal + productTotal;
  
  const handleApplyVoucher = async () => {
    if (!voucherCode.trim()) return;
    setVoucherLoading(true);
    setVoucherError('');
    try {
      const res: any = await api.get('/api/method/cinema_management.api.customer_api.validate_voucher', {
        params: { code: voucherCode, subtotal }
      });
      if (res && res.status === 'success') {
        setAppliedVoucher({ code: voucherCode, discount: res.discount });
      } else {
        let errorMsg = 'Mã giảm giá không hợp lệ.';
        if (typeof res.message === 'string') errorMsg = res.message;
        else if (res.message && typeof res.message.message === 'string') errorMsg = res.message.message;
        else if (res.message && typeof res.message.status === 'string') errorMsg = 'Không đủ điều kiện dùng mã này.';
        setVoucherError(errorMsg);
      }
    } catch (err: any) {
      let emsg = 'Có lỗi xảy ra khi áp dụng mã.';
      const resMsg = err.response?.data?.message;
      if (typeof resMsg === 'string') emsg = resMsg;
      else if (resMsg && typeof resMsg.message === 'string') emsg = resMsg.message;
      setVoucherError(emsg);
    } finally {
      setVoucherLoading(false);
    }
  };
  
  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCode('');
  };

  // Loyalty Points logic
  let pointsDiscount = 0;
  let pointsToUse = 0;
  let finalSubtotal = subtotal;
  
  if (appliedVoucher) {
    finalSubtotal = Math.max(0, finalSubtotal - appliedVoucher.discount);
  }
  
  if (usePoints && userPoints > 0) {
    // 1 point = 1000 VND
    pointsToUse = Math.min(userPoints, Math.ceil(finalSubtotal / 1000));
    pointsDiscount = pointsToUse * 1000;
    finalSubtotal = Math.max(0, finalSubtotal - pointsDiscount);
  }
  
  const finalTotal = finalSubtotal;

  const handleCheckout = async () => {
    setLoading(true);
    try {
      const seatNames = state.selectedSeats.map(s => s.name);
      const productList = Object.entries(cart)
        .filter(([_, qty]) => qty > 0)
        .map(([name, qty]) => ({ name, quantity: qty }));
        
      // 1. Tạo đơn hàng vào Database
      const orderRes: any = await createOrder(
        state.showtimeId, 
        seatNames, 
        productList, 
        appliedVoucher?.code, 
        usePoints ? pointsToUse : 0
      );
      
      const orderId = orderRes?.order_id || orderRes?.name;
      
      if (!orderId) {
        throw new Error("Không thể tạo đơn hàng.");
      }
      
      // 2. Lấy link thanh toán VNPAY
      const vnpayRes: any = await api.post('/api/method/cinema_management.api.vnpay_api.create_payment_url', { order_id: orderId });
      
      if (vnpayRes && vnpayRes.payment_url) {
        // Chuyển hướng sang VNPAY
        window.location.href = vnpayRes.payment_url;
      } else {
        throw new Error("Lỗi lấy link thanh toán.");
      }
      
    } catch (err: any) {
      alert(err.message || err.response?.data?.message || 'Có lỗi xảy ra khi thanh toán.');
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 text-white">
      <h2 className="text-3xl font-black text-cinemaAccent mb-8 text-center">Thanh Toán & Dịch vụ đi kèm</h2>
      
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="lg:w-2/3 space-y-6">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Chọn Bắp Nước</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {products.map(p => (
                <div key={p.name} className="bg-gray-800 p-4 rounded-lg flex justify-between items-center">
                  <div>
                    <h4 className="font-bold">{p.product_name}</h4>
                    <p className="text-cinemaAccent">{p.price.toLocaleString('vi-VN')} đ</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button onClick={() => handleUpdateCart(p.name, -1)} className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center hover:bg-gray-600">-</button>
                    <span className="w-4 text-center">{cart[p.name] || 0}</span>
                    <button onClick={() => handleUpdateCart(p.name, 1)} className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center hover:bg-gray-600">+</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:w-1/3">
          <div className="bg-gray-800 p-6 rounded-xl sticky top-24 border border-gray-700">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-700 pb-2">Đơn Hàng Của Bạn</h3>
            
            <div className="space-y-4 mb-4">
              <div className="text-sm font-bold text-gray-400 uppercase tracking-wider">Vé Phim</div>
              {state.selectedSeats.map(s => {
                let p = basePrice;
                if (s.seat_type === 'VIP') p += 20000;
                if (s.seat_type === 'Sweetbox') p += 40000;
                return (
                  <div key={s.name} className="flex justify-between text-sm">
                    <span>Ghế {s.row_char}{s.seat_number}</span>
                    <span>{p.toLocaleString('vi-VN')} đ</span>
                  </div>
                )
              })}
              
              {productTotal > 0 && (
                <>
                  <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mt-4 pt-4 border-t border-gray-700">Bắp Nước</div>
                  {products.map(p => cart[p.name] > 0 && (
                    <div key={p.name} className="flex justify-between text-sm">
                      <span>{cart[p.name]}x {p.product_name}</span>
                      <span>{(p.price * cart[p.name]).toLocaleString('vi-VN')} đ</span>
                    </div>
                  ))}
                </>
              )}
            </div>
            
            {/* Voucher Section */}
            <div className="border-t border-gray-700 pt-4 mb-4">
              <div className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-2">Mã Khuyến Mãi</div>
              {!appliedVoucher ? (
                <div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={voucherCode}
                      onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                      placeholder="Nhập mã..." 
                      className="flex-1 bg-gray-900 border border-gray-700 rounded p-2 text-sm focus:outline-none focus:border-cinemaAccent"
                    />
                    <button 
                      onClick={handleApplyVoucher}
                      disabled={voucherLoading || !voucherCode}
                      className="bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded text-sm font-bold disabled:opacity-50"
                    >
                      {voucherLoading ? 'Đang kiểm tra' : 'Áp Dụng'}
                    </button>
                  </div>
                  {voucherError && <div className="text-red-400 text-xs mt-1">{voucherError}</div>}
                </div>
              ) : (
                <div className="flex justify-between items-center bg-gray-900 border border-green-500 rounded p-2 text-sm">
                  <div>
                    <span className="font-bold text-green-400">{appliedVoucher.code}</span>
                    <span className="text-xs text-gray-400 block">- {appliedVoucher.discount.toLocaleString('vi-VN')} đ</span>
                  </div>
                  <button onClick={handleRemoveVoucher} className="text-gray-400 hover:text-white text-xs">Bỏ</button>
                </div>
              )}
            </div>

            {/* Loyalty Points Section */}
            {userPoints > 0 && (
              <div className="border-t border-gray-700 pt-4 mb-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={usePoints} 
                    onChange={(e) => setUsePoints(e.target.checked)}
                    className="mt-1 w-4 h-4 text-cinemaAccent bg-gray-900 border-gray-700 rounded focus:ring-cinemaAccent focus:ring-2"
                  />
                  <div>
                    <div className="text-sm font-bold">Dùng điểm tích luỹ</div>
                    <div className="text-xs text-gray-400">Bạn có <span className="text-cinemaAccent font-bold">{userPoints}</span> điểm (-{(userPoints * 1000).toLocaleString('vi-VN')} đ)</div>
                  </div>
                </label>
                {usePoints && pointsDiscount > 0 && (
                  <div className="text-xs text-green-400 mt-2 ml-7">
                    Áp dụng {pointsToUse} điểm (-{pointsDiscount.toLocaleString('vi-VN')} đ)
                  </div>
                )}
              </div>
            )}
            
            <div className="border-t border-gray-700 pt-4 mb-6">
              <div className="flex justify-between items-center text-sm text-gray-400 mb-2">
                <span>Tạm tính:</span>
                <span>{subtotal.toLocaleString('vi-VN')} đ</span>
              </div>
              
              {appliedVoucher && (
                <div className="flex justify-between items-center text-sm text-green-400 mb-2">
                  <span>Giảm giá Voucher:</span>
                  <span>- {appliedVoucher.discount.toLocaleString('vi-VN')} đ</span>
                </div>
              )}
              
              {usePoints && pointsDiscount > 0 && (
                <div className="flex justify-between items-center text-sm text-green-400 mb-2">
                  <span>Giảm giá Điểm:</span>
                  <span>- {pointsDiscount.toLocaleString('vi-VN')} đ</span>
                </div>
              )}

              <div className="flex justify-between items-center text-lg font-bold mt-2">
                <span>Tổng Cộng:</span>
                <span className="text-2xl text-cinemaAccent">{finalTotal.toLocaleString('vi-VN')} đ</span>
              </div>
              
              <div className="text-right text-xs text-gray-400 mt-1">
                Tích luỹ sau khi thanh toán: <span className="text-yellow-400 font-bold">+{Math.floor(finalTotal / 10000)} điểm</span>
              </div>
            </div>

            <button 
              onClick={handleCheckout}
              disabled={loading || finalTotal < 0}
              className="w-full bg-[#005BAA] text-white font-bold py-4 rounded-lg hover:bg-[#004A8B] transition-colors flex items-center justify-center gap-2"
            >
              {loading ? 'Đang kết nối VNPAY...' : 'Thanh Toán qua VNPAY'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
