import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

const IssueFormPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [reason, setReason] = useState('POS Supply');
  
  // State cho món hàng đang chọn
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState(1);
  
  // Danh sách các món đã thêm vào phiếu
  const [items, setItems] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  
  const navigate = useNavigate();

  useEffect(() => {
    // Tận dụng api lấy products của dashboard hoặc customer
    const loadProducts = async () => {
      try {
        const data: any = await api.get('/api/method/cinema_management.api.inventory_api.get_inventory_status');
        // Unwrap data array similarly to what we did in AdminShiftReportsPage
        let prodList = [];
        if (Array.isArray(data)) {
          prodList = data;
        } else if (data && data.data) {
          prodList = data.data;
        }
        
        const rawProducts = prodList.filter((p: any) => !p.is_combo);
        setProducts(rawProducts);
        
        if (rawProducts.length > 0) {
          setSelectedProduct(rawProducts[0].name);
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadProducts();
  }, []);

  const handleAddItem = () => {
    if (!selectedProduct || quantity <= 0) return;
    
    const prod = products.find(p => p.name === selectedProduct);
    
    // Kiểm tra xem đã thêm món này chưa, nếu có thì cộng dồn
    const existing = items.find(i => i.product_id === selectedProduct);
    if (existing) {
      setItems(items.map(i => i.product_id === selectedProduct ? { ...i, quantity: i.quantity + quantity } : i));
    } else {
      setItems([...items, { product_id: selectedProduct, product_name: prod.product_name, quantity }]);
    }
    
    // Reset form
    setQuantity(1);
  };

  const handleRemoveItem = (prodId: string) => {
    setItems(items.filter(i => i.product_id !== prodId));
  };

  const handleSubmitIssue = async () => {
    if (items.length === 0) {
      alert('Vui lòng thêm ít nhất 1 mặt hàng vào phiếu xuất');
      return;
    }
    
    setSubmitting(true);
    try {
      const payload = {
        reason,
        items: items
      };
      await api.post('/api/method/cinema_management.api.inventory_api.submit_issue', payload);
      alert('Chốt Phiếu Xuất Thành Công! Tồn kho đã được cập nhật.');
      navigate('/inventory/products');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi lập phiếu');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-8 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Lập Phiếu Xuất Kho</h2>
          <p className="text-gray-400 mt-2">Cấp phát vật tư hoặc xuất hủy</p>
        </div>
        <button onClick={() => navigate('/inventory/products')} className="text-gray-400 hover:text-white transition-colors">
          Trở về Danh sách
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Form nhập liệu */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-xl">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Thông tin chung</h3>
            <div>
              <label className="block text-sm text-gray-400 mb-2">Lý do xuất *</label>
              <select 
                value={reason} 
                onChange={(e) => setReason(e.target.value)} 
                className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-white focus:outline-none focus:border-cinemaAccent"
              >
                <option value="POS Supply">Cấp phát quầy POS</option>
                <option value="Wastage">Xuất Hủy (Hỏng/Hết Hạn)</option>
              </select>
            </div>
          </div>

          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-xl">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Chi tiết mặt hàng</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Sản phẩm</label>
                <select 
                  value={selectedProduct} 
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-white focus:outline-none focus:border-cinemaAccent"
                >
                  {products.map(p => (
                    <option key={p.name} value={p.name}>{p.product_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Số lượng</label>
                <input 
                  type="number" 
                  min="1"
                  value={quantity} 
                  onChange={(e) => setQuantity(Number(e.target.value))} 
                  className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-white focus:outline-none focus:border-cinemaAccent text-right"
                />
              </div>
              <button 
                onClick={handleAddItem}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 rounded mt-4 transition-colors"
              >
                + Thêm vào danh sách
              </button>
            </div>
          </div>
        </div>

        {/* Bảng chi tiết phiếu */}
        <div className="md:col-span-2">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-xl h-full flex flex-col">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Danh sách mặt hàng xuất ({items.length})</h3>
            
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-800 text-gray-400 text-sm">
                  <tr>
                    <th className="p-3">Tên hàng</th>
                    <th className="p-3 text-right">Số lượng xuất</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800 text-sm">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-8 text-center text-gray-500">Chưa có mặt hàng nào được chọn.</td>
                    </tr>
                  ) : (
                    items.map((i, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-bold">{i.product_name}</td>
                        <td className="p-3 text-right font-mono text-red-500 font-bold">- {i.quantity}</td>
                        <td className="p-3 text-center">
                          <button onClick={() => handleRemoveItem(i.product_id)} className="text-red-500 hover:text-red-400 font-bold">X</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="mt-6 pt-6 border-t border-gray-800 flex justify-end items-center">
              <button 
                onClick={handleSubmitIssue}
                disabled={submitting}
                className="px-8 py-4 bg-red-600 text-white font-black rounded-lg hover:bg-red-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'ĐANG CHỐT...' : 'CHỐT PHIẾU XUẤT'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IssueFormPage;
