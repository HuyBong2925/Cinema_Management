import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const AdminVouchersPage: React.FC = () => {
  const [vouchers, setVouchers] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [type, setType] = useState('Percentage');
  const [amount, setAmount] = useState('');
  const [minSpend, setMinSpend] = useState('');
  const [expiry, setExpiry] = useState('');
  const [maxUsage, setMaxUsage] = useState('');
  const [editVoucherId, setEditVoucherId] = useState('');

  const fetchVouchers = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_vouchers');
      setVouchers(res || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchVouchers();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editVoucherId) {
        await api.post('/api/method/cinema_management.api.admin_api.update_voucher', {
          name: editVoucherId, code, discount_type: type, discount_amount: amount, min_spend: minSpend, expiry_date: expiry, max_usage: maxUsage
        });
      } else {
        await api.post('/api/method/cinema_management.api.admin_api.create_voucher', {
          code, discount_type: type, discount_amount: amount, min_spend: minSpend, expiry_date: expiry, max_usage: maxUsage
        });
      }
      setShowModal(false);
      fetchVouchers();
      // reset
      setEditVoucherId('');
      setCode(''); setAmount(''); setMinSpend(''); setMaxUsage(''); setExpiry('');
    } catch(err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (v: any) => {
    setEditVoucherId(v.name);
    setCode(v.code);
    setType(v.discount_type);
    setAmount(v.discount_amount);
    setMinSpend(v.min_spend || '');
    setExpiry(v.expiry_date || '');
    setMaxUsage(v.max_usage || '');
    setShowModal(true);
  };

  const handleDelete = async (name: string) => {
    if(!window.confirm("Bạn có chắc chắn muốn xóa voucher này vĩnh viễn?")) return;
    try {
      await api.post('/api/method/cinema_management.api.admin_api.delete_voucher', { name });
      fetchVouchers();
    } catch(err: any) {
      alert("Lỗi khi xóa: " + (err.response?.data?.message || err.message));
    }
  };

  const handleToggle = async (name: string, status: number) => {
    try {
      await api.post('/api/method/cinema_management.api.admin_api.toggle_voucher', { name, status });
      fetchVouchers();
    } catch(err) {
      alert("Lỗi");
    }
  };

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-500">Quản Lý Khuyến Mãi (Voucher)</h2>
          <p className="text-gray-400 mt-2">Phát hành mã giảm giá và kích cầu doanh số</p>
        </div>
        <button onClick={() => {
          setEditVoucherId('');
          setCode(''); setAmount(''); setMinSpend(''); setMaxUsage(''); setExpiry('');
          setShowModal(true);
        }} className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-6 rounded-lg transition shadow-lg shadow-emerald-500/30">
          + TẠO VOUCHER
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {vouchers.map(v => (
          <div key={v.name} className={`bg-gray-900 border ${v.is_active ? 'border-emerald-800' : 'border-gray-800 opacity-50'} rounded-2xl p-6 relative overflow-hidden shadow-lg`}>
            {v.is_active ? <div className="absolute top-0 right-0 bg-emerald-500 text-black text-xs font-bold px-3 py-1 rounded-bl-lg">ACTIVE</div> : null}
            
            <div className="text-3xl font-black text-white mb-2">{v.code}</div>
            <div className="text-emerald-400 font-bold text-xl mb-4">
              Giảm {v.discount_type === 'Percentage' ? `${v.discount_amount}%` : `${v.discount_amount.toLocaleString()}đ`}
            </div>
            
            <div className="space-y-2 text-sm text-gray-400">
              <div className="flex justify-between">
                <span>Đơn tối thiểu:</span>
                <span className="text-white">{v.min_spend ? `${v.min_spend.toLocaleString()}đ` : 'Không giới hạn'}</span>
              </div>
              <div className="flex justify-between">
                <span>Hạn sử dụng:</span>
                <span className="text-white">{v.expiry_date || 'Vô thời hạn'}</span>
              </div>
              <div className="flex justify-between">
                <span>Đã dùng / Tối đa:</span>
                <span className="text-white">{v.usage_count} / {v.max_usage || '∞'}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2">
               <div className="flex gap-2">
                 <button 
                  onClick={() => handleEdit(v)}
                  className="flex-1 py-2 rounded font-bold transition bg-blue-900/50 text-blue-400 hover:bg-blue-900/80"
                 >
                   Sửa
                 </button>
                 <button 
                  onClick={() => handleDelete(v.name)}
                  className="flex-1 py-2 rounded font-bold transition bg-gray-800 text-gray-400 hover:bg-red-900/80 hover:text-red-400"
                 >
                   Xóa
                 </button>
               </div>
               <button 
                onClick={() => handleToggle(v.name, v.is_active ? 0 : 1)}
                className={`w-full py-2 rounded font-bold transition ${v.is_active ? 'bg-red-900/50 text-red-500 hover:bg-red-900/80' : 'bg-emerald-900/50 text-emerald-500 hover:bg-emerald-900/80'}`}
               >
                 {v.is_active ? 'Vô hiệu hóa' : 'Kích hoạt lại'}
               </button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-gray-900 p-8 rounded-2xl w-full max-w-md border border-gray-800">
            <h3 className="text-2xl font-bold mb-6 text-emerald-400">{editVoucherId ? 'Sửa Voucher' : 'Tạo Voucher Mới'}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-gray-400 text-sm mb-1">Mã Voucher (Code)</label>
                <input required type="text" value={code} onChange={e=>setCode(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white" placeholder="VD: SUMMER50" />
              </div>
              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-gray-400 text-sm mb-1">Loại giảm giá</label>
                  <select value={type} onChange={e=>setType(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white">
                    <option value="Percentage">Phần trăm (%)</option>
                    <option value="Fixed Amount">Tiền mặt (VNĐ)</option>
                  </select>
                </div>
                <div className="w-1/2">
                  <label className="block text-gray-400 text-sm mb-1">Mức giảm</label>
                  <input required type="number" value={amount} onChange={e=>setAmount(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white" />
                </div>
              </div>
              <div>
                <label className="block text-gray-400 text-sm mb-1">Đơn hàng tối thiểu (VNĐ)</label>
                <input type="number" value={minSpend} onChange={e=>setMinSpend(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white" placeholder="0 = Không yêu cầu" />
              </div>
              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-gray-400 text-sm mb-1">Hạn sử dụng</label>
                  <input type="date" value={expiry} onChange={e=>setExpiry(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white" />
                </div>
                <div className="w-1/2">
                  <label className="block text-gray-400 text-sm mb-1">Số lượng tối đa</label>
                  <input type="number" value={maxUsage} onChange={e=>setMaxUsage(e.target.value)} className="w-full bg-black border border-gray-700 rounded p-2 text-white" placeholder="0 = Không giới hạn" />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-gray-400 hover:text-white transition">Hủy</button>
                <button type="submit" disabled={submitting} className="px-6 py-2 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded transition">{submitting ? 'Đang tạo...' : 'Lưu Voucher'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminVouchersPage;
