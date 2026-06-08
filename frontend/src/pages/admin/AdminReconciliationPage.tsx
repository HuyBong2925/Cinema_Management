import React, { useEffect, useState } from 'react';
import api from '../../services/api';

const AdminReconciliationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'finance' | 'inventory'>('finance');
  
  // Finance State
  const [financePeriod, setFinancePeriod] = useState('today');
  const [financeData, setFinanceData] = useState<any>(null);
  const [financeLoading, setFinanceLoading] = useState(false);

  // Inventory State
  const [audits, setAudits] = useState<any[]>([]);
  const [auditsLoading, setAuditsLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'finance') {
      loadFinanceData();
    } else {
      loadAudits();
    }
  }, [activeTab, financePeriod]);

  const loadFinanceData = async () => {
    setFinanceLoading(true);
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_financial_report?period=${financePeriod}`);
      if (res && res.status === 'success') {
        setFinanceData(res.data);
      } else if (res.cash_total !== undefined) {
          setFinanceData(res);
      }
    } catch (err) {
      console.error(err);
      alert('Không thể tải báo cáo tài chính');
    } finally {
      setFinanceLoading(false);
    }
  };

  const loadAudits = async () => {
    setAuditsLoading(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_pending_audits');
      if (Array.isArray(res)) {
          setAudits(res);
      } else if (res && res.data) {
        setAudits(res.data);
      } else {
          setAudits([]);
      }
    } catch (err) {
      console.error(err);
      alert('Không thể tải danh sách kiểm kê');
    } finally {
      setAuditsLoading(false);
    }
  };

  const handleReviewAudit = async (auditId: string, action: 'approve' | 'reject') => {
    if (!window.confirm(`Bạn có chắc chắn muốn ${action === 'approve' ? 'DUYỆT' : 'TỪ CHỐI'} phiếu kiểm kê này?`)) return;
    
    try {
      await api.post('/api/method/cinema_management.api.admin_api.review_audit', {
        audit_id: auditId,
        action: action
      });
      alert(`Đã ${action === 'approve' ? 'duyệt' : 'từ chối'} phiếu thành công!`);
      loadAudits();
    } catch (err: any) {
      alert(err.message || 'Lỗi xử lý phiếu kiểm kê');
    }
  };

  return (
    <div className="p-8 text-white">
      <div className="flex justify-between items-center mb-8 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-3xl font-bold text-cinemaAccent">Đối Soát & Báo Cáo</h2>
          <p className="text-gray-400 mt-2">Tổng hợp doanh thu và đối soát hao hụt kho hàng</p>
        </div>
        <div className="flex bg-gray-900 rounded-lg p-1 border border-gray-800">
          <button 
            onClick={() => setActiveTab('finance')}
            className={`px-6 py-2 rounded-md font-bold transition-colors ${activeTab === 'finance' ? 'bg-cinemaAccent text-black' : 'text-gray-400 hover:text-white'}`}
          >
            💰 Đối Soát Tài Chính
          </button>
          <button 
            onClick={() => setActiveTab('inventory')}
            className={`px-6 py-2 rounded-md font-bold transition-colors ${activeTab === 'inventory' ? 'bg-cinemaAccent text-black' : 'text-gray-400 hover:text-white'}`}
          >
            📦 Duyệt Hư Hao Kho
          </button>
        </div>
      </div>

      {activeTab === 'finance' && (
        <div className="space-y-6">
          <div className="flex justify-end gap-2 mb-4">
            {['today', 'week', 'month'].map(period => (
              <button
                key={period}
                onClick={() => setFinancePeriod(period)}
                className={`px-4 py-2 rounded font-bold ${financePeriod === period ? 'bg-gray-700 text-white' : 'bg-gray-900 text-gray-500 hover:bg-gray-800'}`}
              >
                {period === 'today' ? 'Hôm nay' : period === 'week' ? 'Tuần này' : 'Tháng này'}
              </button>
            ))}
          </div>

          {financeLoading ? <div className="text-gray-400">Đang tải báo cáo tài chính...</div> : financeData && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                <div className="bg-gray-900 p-6 rounded-xl border border-gray-800 shadow-lg">
                  <div className="text-gray-400 font-bold mb-2 text-sm">💵 Doanh thu Tiền mặt</div>
                  <div className="text-2xl font-bold text-green-400">{financeData.cash_total.toLocaleString('vi-VN')} đ</div>
                </div>
                
                <div className="bg-gray-900 p-6 rounded-xl border border-blue-900 shadow-lg shadow-blue-900/20">
                  <div className="text-gray-300 font-bold mb-2 text-sm">💳 Doanh thu VNPAY</div>
                  <div className="text-2xl font-bold text-blue-400">{financeData.vnpay_total.toLocaleString('vi-VN')} đ</div>
                </div>
                
                <div className="bg-gray-900 p-6 rounded-xl border border-cinemaAccent shadow-lg shadow-cinemaAccent/20">
                  <div className="text-gray-300 font-bold mb-2 text-sm">💰 TỔNG DOANH THU</div>
                  <div className="text-2xl font-bold text-cinemaAccent">{financeData.total_revenue.toLocaleString('vi-VN')} đ</div>
                </div>

                <div className="bg-gray-900 p-6 rounded-xl border border-orange-900 shadow-lg shadow-orange-900/20">
                  <div className="text-gray-300 font-bold mb-2 text-sm">📦 CHI PHÍ NHẬP KHO</div>
                  <div className="text-2xl font-bold text-orange-500">{(financeData.receipt_total || 0).toLocaleString('vi-VN')} đ</div>
                </div>

                <div className="bg-gray-900 p-6 rounded-xl border border-red-900 shadow-lg shadow-red-900/20">
                  <div className="text-gray-300 font-bold mb-2 text-sm">📉 THẤT THOÁT KHO</div>
                  <div className="text-2xl font-bold text-red-500">{(financeData.loss_total || 0).toLocaleString('vi-VN')} đ</div>
                </div>
              </div>

              <div className="mt-8 bg-gray-900 rounded-xl border border-gray-800 p-6">
                <h3 className="text-xl font-bold mb-6 text-white border-b border-gray-800 pb-4">Lịch Sử Giao Dịch Thành Công</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-800 text-gray-400">
                        <th className="py-4 font-bold">Mã Hóa Đơn</th>
                        <th className="py-4 font-bold">Thời Gian</th>
                        <th className="py-4 font-bold">Khách Hàng</th>
                        <th className="py-4 font-bold">Hình Thức</th>
                        <th className="py-4 font-bold text-right">Tổng Tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {financeData.transactions.map((t: any) => (
                        <tr key={t.name} className="border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors">
                          <td className="py-4 font-mono text-cinemaAccent">{t.name}</td>
                          <td className="py-4 text-gray-300">{new Date(t.creation).toLocaleString('vi-VN')}</td>
                          <td className="py-4 text-gray-300">{t.customer_name || 'Khách Vãng Lai'}</td>
                          <td className="py-4">
                            {t.payment_method === 'VNPAY' ? (
                              <span className="bg-blue-900/50 text-blue-400 px-2 py-1 rounded text-sm font-bold border border-blue-800">VNPAY</span>
                            ) : (
                              <span className="bg-green-900/50 text-green-400 px-2 py-1 rounded text-sm font-bold border border-green-800">CASH</span>
                            )}
                          </td>
                          <td className="py-4 font-bold text-right text-white">{t.total_price.toLocaleString('vi-VN')} đ</td>
                        </tr>
                      ))}
                      {financeData.transactions.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-gray-500 italic">Không có giao dịch nào trong khoảng thời gian này.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-8 bg-gray-900 rounded-xl border border-gray-800 p-6">
                <h3 className="text-xl font-bold mb-6 text-white border-b border-gray-800 pb-4 text-orange-400">Lịch Sử Chi Phí & Thất Thoát Kho</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-gray-800 text-gray-400">
                        <th className="py-4 font-bold">Mã Phiếu</th>
                        <th className="py-4 font-bold">Thời Gian</th>
                        <th className="py-4 font-bold">Loại Chi Phí</th>
                        <th className="py-4 font-bold">Lý Do / Đối Tác</th>
                        <th className="py-4 font-bold text-right">Tổng Tiền</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(financeData.expense_transactions || []).map((t: any) => (
                        <tr key={t.name} className="border-b border-gray-800/50 hover:bg-gray-800/50 transition-colors">
                          <td className="py-4 font-mono font-bold text-gray-300">{t.name}</td>
                          <td className="py-4 text-gray-400">{new Date(t.creation).toLocaleString('vi-VN')}</td>
                          <td className="py-4">
                            {t.type === 'Nhập Kho' ? (
                              <span className="bg-orange-900/50 text-orange-400 px-2 py-1 rounded text-sm font-bold border border-orange-800">{t.type}</span>
                            ) : (
                              <span className="bg-red-900/50 text-red-400 px-2 py-1 rounded text-sm font-bold border border-red-800">{t.type}</span>
                            )}
                          </td>
                          <td className="py-4 text-gray-300 truncate max-w-xs" title={t.reason}>{t.reason}</td>
                          <td className="py-4 font-bold text-right text-red-400">- {t.amount.toLocaleString('vi-VN')} đ</td>
                        </tr>
                      ))}
                      {(financeData.expense_transactions || []).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-gray-500 italic">Không có chi phí hoặc thất thoát kho nào.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="space-y-6">
          {auditsLoading ? <div className="text-gray-400">Đang tải danh sách kiểm kê...</div> : (
            <>
              {audits.length === 0 ? (
                <div className="bg-gray-900 p-12 rounded-xl border border-gray-800 text-center text-gray-500">
                  <div className="text-4xl mb-4">👍</div>
                  <div className="text-xl font-bold text-white mb-2">Tuyệt vời!</div>
                  <p>Kho hàng đang ổn định, không có phiếu báo cáo hao hụt nào cần duyệt.</p>
                </div>
              ) : (
                audits.map(audit => (
                  <div key={audit.name} className="bg-gray-900 p-6 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
                    <div className="flex justify-between items-start mb-6 border-b border-gray-800 pb-4">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-2xl font-bold text-white">{audit.name}</h3>
                          <span className="bg-orange-900/50 text-orange-400 px-3 py-1 rounded-full text-xs font-bold border border-orange-800 animate-pulse">Chờ Duyệt</span>
                        </div>
                        <p className="text-gray-400">Ngày kiểm kê: <span className="text-white font-mono">{audit.audit_date}</span></p>
                        <p className="text-gray-400">Người báo cáo: <span className="text-white font-bold">{audit.owner}</span></p>
                      </div>
                      <div className="flex gap-3">
                        <button 
                          onClick={() => handleReviewAudit(audit.name, 'approve')}
                          className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white font-bold rounded shadow-lg shadow-green-900/20 transition-all"
                        >
                          ✓ Chấp Nhận Hư Hao (Trừ Kho)
                        </button>
                        <button 
                          onClick={() => handleReviewAudit(audit.name, 'reject')}
                          className="px-6 py-2 bg-gray-800 hover:bg-gray-700 text-red-400 hover:text-red-300 font-bold rounded border border-gray-700 transition-all"
                        >
                          ✗ Từ Chối
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-4">
                      <h4 className="font-bold text-gray-300">Chi Tiết Hư Hao / Mất Mát:</h4>
                      <div className="grid grid-cols-1 gap-3">
                        {audit.items.filter((i:any) => i.discrepancy < 0).map((item: any, idx: number) => (
                          <div key={idx} className="bg-gray-800/50 p-4 rounded-lg flex items-center justify-between border-l-4 border-red-500">
                            <div>
                              <div className="font-bold text-lg">{item.product_name}</div>
                              <div className="text-gray-400 text-sm mt-1">Lý do: <span className="text-white italic">{item.reason || 'Không có lý do'}</span></div>
                            </div>
                            <div className="text-right">
                              <div className="flex items-center gap-4 text-sm text-gray-400 mb-1">
                                <span>Tồn hệ thống: {item.system_quantity}</span>
                                <span>→</span>
                                <span>Thực tế: {item.actual_quantity}</span>
                              </div>
                              <div className="text-xl font-bold text-red-500">
                                Lệch: {item.discrepancy}
                              </div>
                            </div>
                          </div>
                        ))}
                        {audit.items.filter((i:any) => i.discrepancy >= 0).length > 0 && (
                          <div className="text-sm text-gray-500 italic mt-2">
                            (Có {audit.items.filter((i:any) => i.discrepancy >= 0).length} mặt hàng khác khớp số lượng hoặc thừa, không cần xử lý)
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminReconciliationPage;
