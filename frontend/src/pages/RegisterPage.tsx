import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { requestOtp, registerWithOtp, fetchCurrentUser } from '../services/authService';

const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const authLogin = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !fullName || !password) return;
    
    setLoading(true);
    setError('');
    try {
      await requestOtp(email);
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Lỗi gửi OTP. Vui lòng kiểm tra email hoặc thử lại sau.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return;
    
    setLoading(true);
    setError('');
    try {
      await registerWithOtp(email, password, fullName, otp);
      const userInfo = await fetchCurrentUser();
      authLogin({ email: userInfo.email, full_name: userInfo.full_name }, userInfo.roles);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Mã OTP không đúng hoặc có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cinemaPrimary flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h2 className="text-3xl font-black text-cinemaAccent text-center mb-8">
          ĐĂNG <span className="text-white">KÝ</span>
        </h2>
        
        {error && <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded mb-6 text-sm">{error}</div>}
        
        {step === 1 ? (
          <form onSubmit={handleRequestOtp} className="space-y-6">
            <div>
              <label className="block text-gray-400 text-sm font-bold mb-2">Họ và Tên</label>
              <input 
                type="text" 
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg py-3 px-4 focus:outline-none focus:border-cinemaAccent"
                placeholder="VD: Nguyễn Văn A"
                required
              />
            </div>
            <div>
              <label className="block text-gray-400 text-sm font-bold mb-2">Email</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg py-3 px-4 focus:outline-none focus:border-cinemaAccent"
                placeholder="VD: nguyenvan@gmail.com"
                required
              />
            </div>
            <div>
              <label className="block text-gray-400 text-sm font-bold mb-2">Mật khẩu</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg py-3 px-4 focus:outline-none focus:border-cinemaAccent"
                placeholder="Tạo mật khẩu cho tài khoản"
                required
              />
            </div>
            <button 
              type="submit" 
              disabled={loading || !email || !password || !fullName}
              className="w-full bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  ĐANG GỬI...
                </>
              ) : 'NHẬN MÃ XÁC THỰC'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-6">
            <div>
              <label className="block text-gray-400 text-sm font-bold mb-2">Mã xác thực (OTP)</label>
              <input 
                type="text" 
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg py-3 px-4 focus:outline-none focus:border-cinemaAccent text-center text-2xl tracking-[0.5em] font-mono"
                placeholder="------"
                maxLength={6}
                required
              />
              <p className="text-xs text-gray-500 mt-2 text-center">Vui lòng kiểm tra hộp thư <span className="text-white font-bold">{email}</span></p>
            </div>
            <button 
              type="submit" 
              disabled={loading || otp.length !== 6}
              className="w-full bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
            >
              {loading ? 'ĐANG XỬ LÝ...' : 'HOÀN TẤT ĐĂNG KÝ'}
            </button>
            <div className="text-center mt-4">
              <button 
                type="button"
                onClick={() => { setStep(1); setError(''); }}
                className="text-sm text-gray-400 hover:text-white underline"
              >
                Quay lại sửa thông tin
              </button>
            </div>
          </form>
        )}
        
        <div className="mt-8 pt-6 border-t border-gray-800 text-center">
          <p className="text-gray-400 text-sm">
            Đã có tài khoản? <Link to="/login" className="text-cinemaAccent hover:text-yellow-400 font-bold ml-1">Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
