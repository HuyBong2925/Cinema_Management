import React, { useEffect, useState } from 'react';
import api from '../../services/api';

const AdminInventoryDocsPage: React.FC = () => {
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  
  const [selectedDoc, setSelectedDoc] = useState<any>(null);
  const [docDetails, setDocDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    loadDocs();
  }, []);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_all_inventory_docs');
      
      let data: any = { receipts: [], issues: [], audits: [] };
      if (res && res.data) {
        data = res.data;
      } else if (res && res.receipts) {
        // Unwrap in case interceptor returns the inner object directly
        data = res;
      }
      
      const allDocs = [
        ...(data.receipts || []),
        ...(data.issues || []),
        ...(data.audits || [])
      ].sort((a: any, b: any) => new Date(b.creation).getTime() - new Date(a.creation).getTime());
      
      setDocs(allDocs);
    } catch (err) {
      console.error(err);
      alert('Không thể tải danh sách chứng từ kho');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const handleRowClick = async (doc: any) => {
    setSelectedDoc(doc);
    setLoadingDetails(true);
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_inventory_doc_details?doc_type=${doc.doc_type}&doc_name=${doc.name}`);
      if (res && res.data) {
        setDocDetails(res.data);
      } else {
        setDocDetails(res);
      }
    } catch (err) {
      console.error(err);
      alert('Không thể tải chi tiết chứng từ');
      setSelectedDoc(null);
    } finally {
      setLoadingDetails(false);
    }
  };

  const filteredDocs = filter === 'All' ? docs : docs.filter(d => d.doc_type === filter);

  return (
    <div className="p-8 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Quản Lý Chứng Từ Kho</h2>
          <p className="text-gray-400 mt-2">Theo dõi toàn bộ phiếu nhập, xuất, kiểm kê của nhân viên kho</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setFilter('All')} className={`px-4 py-2 rounded font-bold ${filter === 'All' ? 'bg-cinemaAccent text-black' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Tất cả</button>
          <button onClick={() => setFilter('Nhập Kho')} className={`px-4 py-2 rounded font-bold ${filter === 'Nhập Kho' ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Nhập Kho</button>
          <button onClick={() => setFilter('Xuất Kho')} className={`px-4 py-2 rounded font-bold ${filter === 'Xuất Kho' ? 'bg-red-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Xuất Kho</button>
          <button onClick={() => setFilter('Kiểm Kê')} className={`px-4 py-2 rounded font-bold ${filter === 'Kiểm Kê' ? 'bg-purple-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>Kiểm Kê</button>
        </div>
      </div>

      {loading ? (
        <div className="text-gray-400">Đang tải dữ liệu...</div>
      ) : (
        <div className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800 shadow-xl">
          <table className="w-full text-left">
            <thead className="bg-gray-800 text-gray-400 text-sm">
              <tr>
                <th className="p-4 uppercase">Thời Gian Báo Cáo</th>
                <th className="p-4 uppercase">Mã Chứng Từ</th>
                <th className="p-4 uppercase">Loại</th>
                <th className="p-4 uppercase">Người / Đơn Vị Liên Quan</th>
                <th className="p-4 uppercase text-center">Trạng Thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800 text-sm">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">Không có chứng từ nào.</td>
                </tr>
              ) : (
                filteredDocs.map((doc: any, idx: number) => {
                  let relatedEntity = "";
                  if (doc.doc_type === "Nhập Kho") relatedEntity = `NCC: ${doc.supplier}`;
                  else if (doc.doc_type === "Xuất Kho") relatedEntity = `Lý do: ${doc.reason}`;
                  else if (doc.doc_type === "Kiểm Kê") relatedEntity = "Nhân viên tự kiểm đếm";
                  
                  return (
                    <tr key={idx} onClick={() => handleRowClick(doc)} className="hover:bg-gray-800/50 transition-colors cursor-pointer">
                      <td className="p-4 font-mono text-gray-400">{formatDate(doc.creation)}</td>
                      <td className="p-4 font-bold text-blue-400 hover:text-blue-300 underline">{doc.name}</td>
                      <td className="p-4">
                        {doc.doc_type === "Nhập Kho" && <span className="px-2 py-1 bg-green-900/50 text-green-400 rounded text-xs font-bold border border-green-800">{doc.doc_type}</span>}
                        {doc.doc_type === "Xuất Kho" && <span className="px-2 py-1 bg-red-900/50 text-red-400 rounded text-xs font-bold border border-red-800">{doc.doc_type}</span>}
                        {doc.doc_type === "Kiểm Kê" && <span className="px-2 py-1 bg-purple-900/50 text-purple-400 rounded text-xs font-bold border border-purple-800">{doc.doc_type}</span>}
                      </td>
                      <td className="p-4 text-gray-300">{relatedEntity}</td>
                      <td className="p-4 text-center">
                        <span className="px-3 py-1 bg-blue-900/50 text-blue-400 rounded-full text-xs font-bold border border-blue-800/50">
                          Đã Ghi Sổ
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {selectedDoc && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-gray-800 rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-800/50">
              <div>
                <h3 className="text-2xl font-bold text-cinemaAccent">
                  Phiếu {selectedDoc.doc_type} - {selectedDoc.name}
                </h3>
                <p className="text-gray-400 text-sm mt-1">Ngày lập: {formatDate(selectedDoc.creation)}</p>
              </div>
              <button onClick={() => {setSelectedDoc(null); setDocDetails(null);}} className="text-gray-400 hover:text-white font-bold text-xl px-4">&times;</button>
            </div>
            
            <div className="p-6 overflow-auto flex-1">
              {loadingDetails ? (
                <div className="text-center text-gray-400 py-10">Đang tải chi tiết...</div>
              ) : docDetails ? (
                <div>
                  <div className="mb-6 grid grid-cols-2 gap-4">
                    {selectedDoc.doc_type === 'Nhập Kho' && (
                      <div className="bg-gray-800 p-4 rounded-lg">
                        <div className="text-sm text-gray-400">Nhà Cung Cấp</div>
                        <div className="text-lg font-bold">{docDetails.supplier}</div>
                      </div>
                    )}
                    {selectedDoc.doc_type === 'Xuất Kho' && (
                      <div className="bg-gray-800 p-4 rounded-lg">
                        <div className="text-sm text-gray-400">Lý Do Xuất</div>
                        <div className="text-lg font-bold">{docDetails.reason}</div>
                      </div>
                    )}
                    <div className="bg-gray-800 p-4 rounded-lg">
                      <div className="text-sm text-gray-400">Trạng Thái</div>
                      <div className="text-lg font-bold text-blue-400">Đã Ghi Sổ ({docDetails.status})</div>
                    </div>
                  </div>
                  
                  <h4 className="text-lg font-bold mb-4 border-b border-gray-800 pb-2">Chi tiết mặt hàng</h4>
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-800 text-gray-400">
                      <tr>
                        <th className="p-3">Tên Hàng</th>
                        {selectedDoc.doc_type === 'Kiểm Kê' ? (
                          <>
                            <th className="p-3 text-right">Tồn Máy</th>
                            <th className="p-3 text-right">Thực Tế</th>
                            <th className="p-3 text-right">Chênh Lệch</th>
                            <th className="p-3">Lý Do Chênh Lệch</th>
                          </>
                        ) : (
                          <th className="p-3 text-right">Số Lượng</th>
                        )}
                        {selectedDoc.doc_type === 'Nhập Kho' && (
                          <>
                            <th className="p-3 text-right">Đơn Giá</th>
                            <th className="p-3 text-right">Thành Tiền</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {docDetails.items?.map((item: any, idx: number) => (
                        <tr key={idx} className="hover:bg-gray-800/50">
                          <td className="p-3 font-bold">{item.product_name || item.product}</td>
                          
                          {selectedDoc.doc_type === 'Kiểm Kê' ? (
                            <>
                              <td className="p-3 text-right font-mono">{item.system_quantity}</td>
                              <td className="p-3 text-right font-mono text-cinemaAccent font-bold">{item.actual_quantity}</td>
                              <td className={`p-3 text-right font-mono font-bold ${item.actual_quantity - item.system_quantity < 0 ? 'text-red-500' : item.actual_quantity - item.system_quantity > 0 ? 'text-green-500' : 'text-gray-500'}`}>
                                {item.actual_quantity - item.system_quantity > 0 ? '+' : ''}{item.actual_quantity - item.system_quantity}
                              </td>
                              <td className="p-3 text-gray-400 italic">{item.discrepancy_reason || '-'}</td>
                            </>
                          ) : (
                            <td className="p-3 text-right font-mono font-bold text-cinemaAccent">{item.quantity}</td>
                          )}
                          
                          {selectedDoc.doc_type === 'Nhập Kho' && (
                            <>
                              <td className="p-3 text-right font-mono">{item.unit_price?.toLocaleString()} đ</td>
                              <td className="p-3 text-right font-mono text-green-400 font-bold">{(item.amount || (item.quantity * (item.unit_price || 0)))?.toLocaleString()} đ</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center text-red-500">Không có dữ liệu.</div>
              )}
            </div>
            
            <div className="p-6 border-t border-gray-800 flex justify-end">
              <button onClick={() => {setSelectedDoc(null); setDocDetails(null);}} className="px-6 py-2 bg-gray-700 hover:bg-gray-600 rounded text-white font-bold transition-colors">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminInventoryDocsPage;
