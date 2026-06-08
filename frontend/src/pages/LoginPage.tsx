import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { login, requestOtp, verifyOtp, fetchCurrentUser } from '../services/authService';

const LoginPage: React.FC = () => {
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const authLogin = useAuthStore((state) => state.login);
  const navigate = useNavigate();

  const handleSuccess = async () => {
    const userInfo = await fetchCurrentUser();
    authLogin({ email: userInfo.email, full_name: userInfo.full_name }, userInfo.roles);
    
    if (userInfo.roles.includes('Cinema Admin') || userInfo.roles.includes('System Manager')) {
      navigate('/admin');
    } else if (userInfo.roles.includes('Staff POS')) {
      navigate('/pos');
    } else if (userInfo.roles.includes('Inventory Staff')) {
      navigate('/inventory');
    } else {
      navigate('/');
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      await handleSuccess();
    } catch (err: any) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại Email hoặc Mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    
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

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return;
    
    setLoading(true);
    setError('');
    try {
      await verifyOtp(email, otp);
      await handleSuccess();
    } catch (err: any) {
      setError(err.message || 'Mã OTP không đúng hoặc tài khoản chưa tồn tại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cinemaPrimary flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md">
        <h2 className="text-3xl font-black text-cinemaAccent text-center mb-8">
          CINEMA<span className="text-white">SYS</span>
        </h2>
        
        {error && <div className="bg-red-500/10 border border-red-500 text-red-500 px-4 py-3 rounded mb-6 text-sm">{error}</div>}
        
        {mode === 'password' ? (
          <form onSubmit={handlePasswordLogin} className="space-y-6">
            <div>
              <label className="block text-gray-400 text-sm font-bold mb-2">Email đăng nhập</label>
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
                placeholder="••••••••"
                required
              />
            </div>
            <button 
              type="submit" 
              disabled={loading || !email || !password}
              className="w-full bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50"
            >
              {loading ? 'Đang xử lý...' : 'ĐĂNG NHẬP'}
            </button>
            <div className="flex justify-between items-center mt-4">
              <button 
                type="button" 
                onClick={() => { setMode('otp'); setStep(1); setError(''); }}
                className="text-sm text-gray-400 hover:text-white underline"
              >
                Đăng nhập bằng Email (OTP)
              </button>
              <Link to="/forgot-password" className="text-sm text-gray-400 hover:text-white underline">
                Quên mật khẩu?
              </Link>
            </div>
          </form>
        ) : (
          step === 1 ? (
            <form onSubmit={handleRequestOtp} className="space-y-6">
              <div>
                <label className="block text-gray-400 text-sm font-bold mb-2">Email của bạn</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg py-3 px-4 focus:outline-none focus:border-cinemaAccent"
                  placeholder="VD: nguyenvan@gmail.com"
                  required
                />
              </div>
              <button 
                type="submit" 
                disabled={loading || !email}
                className="w-full bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? 'ĐANG GỬI...' : 'NHẬN MÃ OTP'}
              </button>
              <div className="text-center mt-4">
                <button 
                  type="button" 
                  onClick={() => { setMode('password'); setError(''); }}
                  className="text-sm text-gray-400 hover:text-white underline"
                >
                  Quay lại đăng nhập bằng Mật khẩu
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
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
                {loading ? 'ĐANG XÁC THỰC...' : 'XÁC NHẬN ĐĂNG NHẬP'}
              </button>
              <div className="text-center mt-4">
                <button 
                  type="button"
                  onClick={() => { setStep(1); setError(''); }}
                  className="text-sm text-gray-400 hover:text-white underline"
                >
                  Đổi email khác
                </button>
              </div>
            </form>
          )
        )}
        
        <div className="mt-8 pt-6 border-t border-gray-800 text-center">
          <p className="text-gray-400 text-sm">
            Chưa có tài khoản? <Link to="/register" className="text-cinemaAccent hover:text-yellow-400 font-bold ml-1">Đăng ký ngay</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
