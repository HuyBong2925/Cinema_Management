import React, { useState } from 'react';
import api from '../../services/api';

const AdminBroadcastPage: React.FC = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('info');
  const [submitting, setSubmitting] = useState(false);

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !message) {
      alert("Vui lòng nhập đầy đủ tiêu đề và nội dung.");
      return;
    }
    
    if (!window.confirm(`Bạn có chắc chắn muốn phát sóng thông báo này tới toàn bộ khách hàng đang online?\n\nTiêu đề: ${title}`)) return;

    setSubmitting(true);
    try {
      await api.post('/api/method/cinema_management.api.admin_api.send_broadcast', {
        title,
        message,
        type
      });
      alert('Phát sóng thành công! Tất cả client đã nhận được thông báo.');
      setTitle('');
      setMessage('');
    } catch (err: any) {
      alert(err.message || 'Lỗi khi phát sóng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="mb-10 border-b border-gray-800 pb-4">
        <h2 className="text-4xl font-black text-white">
          Phát Thanh Vệ Tinh <span className="text-red-500 animate-pulse">● REC</span>
        </h2>
        <p className="text-gray-400 mt-2">Gửi thông báo khẩn cấp hoặc mã khuyến mãi tới toàn bộ màn hình khách hàng thời gian thực.</p>
      </div>

      <div className="max-w-2xl bg-gray-900 border border-gray-800 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        {/* Animated Background */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-red-500/10 blur-3xl rounded-full pointer-events-none"></div>
        
        <form onSubmit={handleSendBroadcast} className="space-y-6 relative z-10">
          <div>
            <label className="block text-sm font-bold text-gray-400 mb-2">Loại thông báo</label>
            <div className="flex gap-4">
              <label className={`flex-1 flex items-center justify-center p-4 rounded-xl border cursor-pointer transition-colors ${type === 'info' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'bg-black border-gray-800 text-gray-500 hover:border-gray-600'}`}>
                <input type="radio" name="type" value="info" checked={type==='info'} onChange={()=>setType('info')} className="hidden"/>
                ℹ️ THÔNG TIN (INFO)
              </label>
              <label className={`flex-1 flex items-center justify-center p-4 rounded-xl border cursor-pointer transition-colors ${type === 'warning' ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400' : 'bg-black border-gray-800 text-gray-500 hover:border-gray-600'}`}>
                <input type="radio" name="type" value="warning" checked={type==='warning'} onChange={()=>setType('warning')} className="hidden"/>
                ⚠️ CẢNH BÁO (WARNING)
              </label>
              <label className={`flex-1 flex items-center justify-center p-4 rounded-xl border cursor-pointer transition-colors ${type === 'promo' ? 'bg-pink-500/20 border-pink-500 text-pink-400' : 'bg-black border-gray-800 text-gray-500 hover:border-gray-600'}`}>
                <input type="radio" name="type" value="promo" checked={type==='promo'} onChange={()=>setType('promo')} className="hidden"/>
                🎁 KHUYẾN MÃI (PROMO)
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-400 mb-2">Tiêu đề (Headline) *</label>
            <input 
              required
              type="text" 
              value={title} 
              onChange={e=>setTitle(e.target.value)} 
              className="w-full bg-black border border-gray-700 p-4 rounded-xl text-white focus:border-red-500 outline-none font-bold text-lg" 
              placeholder="Vd: KHUYẾN MÃI GIỜ VÀNG! / BẢO TRÌ HỆ THỐNG..." 
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-400 mb-2">Nội dung chi tiết *</label>
            <textarea 
              required
              rows={4}
              value={message} 
              onChange={e=>setMessage(e.target.value)} 
              className="w-full bg-black border border-gray-700 p-4 rounded-xl text-white focus:border-red-500 outline-none resize-none" 
              placeholder="Nhập thông điệp muốn gửi tới người dùng..." 
            />
          </div>

          <button 
            disabled={submitting} 
            type="submit" 
            className="w-full bg-red-600 text-white font-black text-lg py-5 rounded-xl mt-4 hover:bg-red-500 transition-colors shadow-[0_0_20px_rgba(220,38,38,0.4)] disabled:opacity-50 flex justify-center items-center gap-2"
          >
            {submitting ? 'ĐANG PHÁT SÓNG...' : '🚀 PHÁT SÓNG NGAY (BROADCAST)'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminBroadcastPage;
