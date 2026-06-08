import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';

const AuditFormPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);

  // State cho món hàng đang chọn
  const [selectedProduct, setSelectedProduct] = useState('');
  const [actualQuantity, setActualQuantity] = useState(0);
  const [discrepancyReason, setDiscrepancyReason] = useState('');

  // Danh sách các món đã thêm vào phiếu
  const [items, setItems] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Auto-fill actual quantity with system quantity when selecting product
  useEffect(() => {
    if (selectedProduct && products.length > 0) {
      const p = products.find(prod => prod.name === selectedProduct);
      if (p) setActualQuantity(p.stock_quantity || 0);
    }
  }, [selectedProduct, products]);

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
    if (!selectedProduct || actualQuantity < 0) return;

    const prod = products.find(p => p.name === selectedProduct);
    const sysQty = prod.stock_quantity || 0;

    if (actualQuantity !== sysQty && !discrepancyReason) {
      alert('Vui lòng nhập lý do chênh lệch vì Số lượng thực tế khác với Số lượng trên máy.');
      return;
    }

    // Kiểm tra xem đã thêm món này chưa, nếu có thì thay thế (kiểm kê chỉ 1 dòng/sản phẩm)
    const existing = items.find(i => i.product_id === selectedProduct);
    if (existing) {
      setItems(items.map(i => i.product_id === selectedProduct ? {
        ...i, actual_quantity: actualQuantity, system_quantity: sysQty, discrepancy_reason: discrepancyReason
      } : i));
    } else {
      setItems([...items, {
        product_id: selectedProduct,
        product_name: prod.product_name,
        system_quantity: sysQty,
        actual_quantity: actualQuantity,
        discrepancy_reason: discrepancyReason
      }]);
    }

    // Reset form
    setDiscrepancyReason('');
  };

  const handleRemoveItem = (prodId: string) => {
    setItems(items.filter(i => i.product_id !== prodId));
  };

  const handleSubmitAudit = async () => {
    if (items.length === 0) {
      alert('Vui lòng thêm ít nhất 1 mặt hàng vào phiếu kiểm kê');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/api/method/cinema_management.api.inventory_api.submit_audit', { items: items });
      alert('Chốt Phiếu Kiểm Kê Thành Công! Tồn kho đã được tự động điều chỉnh.');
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
          <h2 className="text-3xl font-bold text-cinemaAccent">Lập Phiếu Kiểm Kê</h2>
          <p className="text-gray-400 mt-2">Đếm thực tế, đối soát và điều chỉnh tồn kho</p>
        </div>
        <button onClick={() => navigate('/inventory/products')} className="text-gray-400 hover:text-white transition-colors">
          Trở về Danh sách
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {/* Form nhập liệu */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-xl">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Thông tin mặt hàng</h3>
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
                  <label className="block text-sm text-gray-400 mb-2">SL Hệ Thống</label>
                  <input
                    type="number"
                    disabled
                    value={products.find(p => p.name === selectedProduct)?.stock_quantity || 0}
                    className="w-full bg-gray-800 border border-gray-700 p-3 rounded text-gray-500 focus:outline-none cursor-not-allowed text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm text-cinemaAccent mb-2 font-bold">SL Thực tế </label>
                  <input
                    type="number"
                    min="0"
                    value={actualQuantity}
                    onChange={(e) => setActualQuantity(Number(e.target.value))}
                    className="w-full bg-gray-800 border border-cinemaAccent p-3 rounded text-white focus:outline-none focus:ring-1 focus:ring-cinemaAccent text-right font-mono font-bold"
                  />
                </div>
              </div>

              {/* Chỉ hiện lý do chênh lệch nếu số lượng khác nhau */}
              {actualQuantity !== (products.find(p => p.name === selectedProduct)?.stock_quantity || 0) && (
                <div className="mt-4 p-4 bg-red-900/20 border border-red-500/50 rounded animate-fade-in">
                  <label className="block text-sm text-red-400 mb-2 font-bold flex items-center gap-2">
                    <span>⚠️ Phát hiện chênh lệch</span>
                  </label>
                  <input
                    type="text"
                    value={discrepancyReason}
                    onChange={(e) => setDiscrepancyReason(e.target.value)}
                    placeholder="Nhập lý do chênh lệch..."
                    className="w-full bg-gray-800 border border-red-500/50 p-2 rounded text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              )}

              <button
                onClick={handleAddItem}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded mt-4 transition-colors shadow-lg shadow-purple-900/50"
              >
                + Ghi nhận kiểm đếm
              </button>
            </div>
          </div>
        </div>

        {/* Bảng chi tiết phiếu */}
        <div className="md:col-span-2">
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-xl h-full flex flex-col">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-800 pb-2">Danh sách mặt hàng đã kiểm kê ({items.length})</h3>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-800 text-gray-400 text-sm">
                  <tr>
                    <th className="p-3">Tên hàng</th>
                    <th className="p-3 text-right">SL Hệ Thống</th>
                    <th className="p-3 text-right">SL Thực Tế</th>
                    <th className="p-3 text-right">Độ Lệch</th>
                    <th className="p-3">Ghi chú</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800 text-sm">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500">Chưa có mặt hàng nào được chọn.</td>
                    </tr>
                  ) : (
                    items.map((i, idx) => {
                      const diff = i.actual_quantity - i.system_quantity;
                      return (
                        <tr key={idx} className={diff !== 0 ? 'bg-red-900/10' : ''}>
                          <td className="p-3 font-bold">{i.product_name}</td>
                          <td className="p-3 text-right font-mono text-gray-500">{i.system_quantity}</td>
                          <td className="p-3 text-right font-mono text-cinemaAccent font-bold">{i.actual_quantity}</td>
                          <td className={`p-3 text-right font-mono font-bold ${diff > 0 ? 'text-green-500' : diff < 0 ? 'text-red-500' : 'text-gray-500'}`}>
                            {diff > 0 ? `+${diff}` : diff}
                          </td>
                          <td className="p-3 text-xs text-gray-400 italic max-w-[150px] truncate">{i.discrepancy_reason}</td>
                          <td className="p-3 text-center">
                            <button onClick={() => handleRemoveItem(i.product_id)} className="text-red-500 hover:text-red-400 font-bold">X</button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-6 pt-6 border-t border-gray-800 flex justify-end items-center">
              <button
                onClick={handleSubmitAudit}
                disabled={submitting}
                className="px-8 py-4 bg-purple-600 text-white font-black rounded-lg hover:bg-purple-700 transition-all transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-900/50"
              >
                {submitting ? 'ĐANG CHỐT...' : 'CHỐT PHIẾU KIỂM KÊ'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditFormPage;
