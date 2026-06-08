import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

const ReceiptFormPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [supplier, setSupplier] = useState('');
  
  // State cho món hàng đang chọn
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  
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
    if (!selectedProduct || quantity <= 0 || unitPrice < 0) return;
    
    const prod = products.find(p => p.name === selectedProduct);
    
    // Kiểm tra xem đã thêm món này chưa, nếu có thì cộng dồn
    const existing = items.find(i => i.product_id === selectedProduct);
    if (existing) {
      setItems(items.map(i => i.product_id === selectedProduct ? { ...i, quantity: i.quantity + quantity } : i));
    } else {
      setItems([...items, { product_id: selectedProduct, product_name: prod.product_name, quantity, unit_price: unitPrice }]);
    }
    
    // Reset form
    setQuantity(1);
    setUnitPrice(0);
  };

  const handleGenerateProposal = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.inventory_api.generate_restock_proposal?warning_days=7&target_days=14');
      let proposalData = [];
      if (Array.isArray(res)) proposalData = res;
      else if (res && res.data) proposalData = res.data;
      
      if (proposalData.length === 0) {
        alert('Tuyệt vời! Hiện tại kho vẫn an toàn, không có mặt hàng nào cần nhập gấp.');
        return;
      }
      
      // Lấy mặt hàng cạn kiệt nhất (đầu tiên) để điền vào form bên trái
      const firstItem = proposalData[0];
      setSelectedProduct(firstItem.product_id);
      setQuantity(firstItem.suggested_qty);
      
      let msg = `AI đề xuất nhập: ${firstItem.product_name} (Số lượng đề xuất: ${firstItem.suggested_qty}). \n\nBạn vui lòng tự nhập Đơn Giá cho mặt hàng này rồi bấm "Thêm vào danh sách" nhé!`;
      if (proposalData.length > 1) {
        msg += `\n\n(AI phát hiện còn ${proposalData.length - 1} mặt hàng khác cũng sắp cạn, bạn có thể kiểm tra ở Dashboard).`;
      }
      alert(msg);
    } catch (err) {
      console.error(err);
      alert('Không thể tạo đề xuất nhập hàng tự động.');
    }
  };

  const handleRemoveItem = (prodId: string) => {
    setItems(items.filter(i => i.product_id !== prodId));
  };

  const handleUpdateItemPrice = (prodId: string, price: number) => {
    setItems(items.map(i => i.product_id === prodId ? { ...i, unit_price: price } : i));
  };

  const handleUpdateItemQuantity = (prodId: string, qty: number) => {
    setItems(items.map(i => i.product_id === prodId ? { ...i, quantity: qty } : i));
  };

  const handleSubmitReceipt = async () => {
    if (!supplier) {
      alert('Vui lòng nhập Tên Nhà cung cấp');
      return;
    }
    if (items.length === 0) {
      alert('Vui lòng thêm ít nhất 1 mặt hàng vào phiếu nhập');
      return;
    }
    
    setSubmitting(true);
    try {
      const payload = {
        supplier,
        items: items
      };
      await api.post('/api/method/cinema_management.api.inventory_api.submit_receipt', payload);
      alert('Chốt Phiếu Nhập Thành Công! Tồn kho đã được cập nhật.');
      navigate('/inventory/products');
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || 'Có lỗi xảy ra khi lập phiếu');
    } finally {
      setSubmitting(false);
    }
  };

  const totalValue = items.reduce((acc, curr) => acc + (curr.quantity * curr.unit_price), 0);

  return (
    <div className="max-w-5xl mx-auto p-8 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent flex items-center gap-2">
            Lập Phiếu Nhập Kho
            <button 
              onClick={handleGenerateProposal}
              className="ml-4 text-sm px-4 py-1.5 bg-purple-600/20 text-purple-400 border border-purple-500/50 rounded-full hover:bg-purple-600 hover:text-white transition-colors flex items-center gap-1 shadow-lg shadow-purple-900/20 animate-pulse"
            >
              ✨ AI: Gợi ý Nhập Hàng
            </button>
          </h2>
          <p className="text-gray-400 mt-2">Bổ sung vật tư từ nhà cung cấp</p>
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
              <label className="block text-sm text-gray-400 mb-2">Nhà cung cấp *</label>
              <input 
                type="text" 
                value={supplier} 
                onChange={(e) => setSupplier(e.target.value)} 
                className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-white focus:outline-none focus:border-cinemaAccent"
                placeholder="VD: Công ty TNHH Coca-Cola"
              />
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
              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Đơn giá nhập</label>
                  <input 
                    type="number" 
                    min="0"
                    step="1000"
                    value={unitPrice} 
                    onChange={(e) => setUnitPrice(Number(e.target.value))} 
                    className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-white focus:outline-none focus:border-cinemaAccent text-right"
                  />
                </div>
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
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Danh sách mặt hàng nhập ({items.length})</h3>
            
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-800 text-gray-400 text-sm">
                  <tr>
                    <th className="p-3">Tên hàng</th>
                    <th className="p-3 text-right">Số lượng</th>
                    <th className="p-3 text-right">Đơn giá</th>
                    <th className="p-3 text-right">Thành tiền</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800 text-sm">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">Chưa có mặt hàng nào được chọn.</td>
                    </tr>
                  ) : (
                    items.map((i, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-bold">{i.product_name}</td>
                        <td className="p-3 text-right">
                          <input 
                            type="number" 
                            min="1" 
                            className="w-20 bg-gray-800 border border-gray-700 p-1 rounded text-white text-right font-mono focus:border-cinemaAccent focus:outline-none"
                            value={i.quantity}
                            onChange={(e) => handleUpdateItemQuantity(i.product_id, Number(e.target.value))}
                          />
                        </td>
                        <td className="p-3 text-right flex justify-end items-center gap-1">
                          <input 
                            type="number" 
                            min="0" 
                            step="1000"
                            className="w-28 bg-gray-800 border border-gray-700 p-1 rounded text-white text-right font-mono focus:border-cinemaAccent focus:outline-none"
                            value={i.unit_price}
                            onChange={(e) => handleUpdateItemPrice(i.product_id, Number(e.target.value))}
                          />
                          <span className="text-gray-400">đ</span>
                        </td>
                        <td className="p-3 text-right font-mono text-cinemaAccent font-bold">{(i.quantity * i.unit_price).toLocaleString()} đ</td>
                        <td className="p-3 text-center">
                          <button onClick={() => handleRemoveItem(i.product_id)} className="text-red-500 hover:text-red-400 font-bold">X</button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            <div className="mt-6 pt-6 border-t border-gray-800 flex justify-between items-center">
              <div>
                <span className="text-gray-400 text-sm uppercase">Tổng giá trị phiếu:</span>
                <div className="text-3xl font-black text-white">{totalValue.toLocaleString()} đ</div>
              </div>
              <button 
                onClick={handleSubmitReceipt}
                disabled={submitting}
                className="px-8 py-4 bg-cinemaAccent text-black font-black rounded-lg hover:bg-yellow-400 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'ĐANG CHỐT...' : 'CHỐT PHIẾU NHẬP'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceiptFormPage;
