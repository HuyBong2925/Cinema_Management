import React, { useEffect, useState } from 'react';
import api from '../../services/api';

interface ShiftReport {
  name: string;
  staff: string;
  staff_name: string;
  shift_date: string;
  total_orders: number;
  total_tickets: number;
  total_concessions: number;
  total_revenue: number;
  status: 'Submitted' | 'Verified';
  verified_by?: string;
  verified_by_name?: string;
  verified_at?: string;
  creation: string;
}

const AdminShiftReportsPage: React.FC = () => {
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);

  useEffect(() => {
    loadReports();
  }, []);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_all_shift_reports');
      if (Array.isArray(res)) {
        setReports(res);
      } else if (res && res.data) {
        setReports(res.data);
      }
    } catch (error) {
      console.error('Failed to load reports', error);
      alert('Không thể tải danh sách báo cáo chốt ca.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (reportId: string) => {
    if (!window.confirm(`Bạn có chắc chắn đã nhận đủ tiền mặt và muốn duyệt báo cáo này không?`)) return;
    
    setVerifying(reportId);
    try {
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.verify_shift_report', { report_id: reportId });
      if (res && res.status === 'success') {
        alert('Đã duyệt báo cáo thành công!');
        loadReports();
      } else {
        alert(res?.message || 'Có lỗi xảy ra.');
      }
    } catch (error: any) {
      console.error(error);
      alert(error.message || 'Có lỗi xảy ra khi duyệt báo cáo.');
    } finally {
      setVerifying(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Quản Lý Báo Cáo Chốt Ca</h1>
          <p className="text-gray-400 mt-2">Duyệt và kiểm soát tiền mặt từ các ca làm việc của nhân viên POS</p>
        </div>
        <button 
          onClick={loadReports}
          className="bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-lg font-bold shadow-md transition-colors flex items-center gap-2"
        >
          🔄 Làm mới
        </button>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-800/80 text-gray-400 text-sm uppercase tracking-wider">
                <th className="p-4 font-bold border-b border-gray-700">Mã Báo Cáo / Ngày Giờ nộp</th>
                <th className="p-4 font-bold border-b border-gray-700">Nhân viên chốt ca</th>
                <th className="p-4 font-bold border-b border-gray-700 text-center">Doanh Số (Hóa đơn / Vé / Bắp nước)</th>
                <th className="p-4 font-bold border-b border-gray-700 text-right">Tổng Tiền Mặt</th>
                <th className="p-4 font-bold border-b border-gray-700 text-center">Trạng Thái</th>
                <th className="p-4 font-bold border-b border-gray-700 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800 text-gray-300">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-cinemaAccent"></div>
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">Không có dữ liệu báo cáo nào.</td>
                </tr>
              ) : (
                reports.map(report => (
                  <tr key={report.name} className="hover:bg-gray-800/50 transition-colors">
                    <td className="p-4">
                      <div className="text-white font-bold">{report.name}</div>
                      <div className="text-xs text-gray-500 mt-1">Ngày làm việc: <span className="text-gray-400">{report.shift_date}</span></div>
                      <div className="text-xs text-gray-500 mt-1">Nộp lúc: {formatDate(report.creation)}</div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-900 text-blue-400 flex items-center justify-center font-bold text-xs uppercase">
                          {(report.staff_name || report.staff).substring(0, 2)}
                        </div>
                        <div>
                          <div className="font-bold text-white">{report.staff_name || report.staff}</div>
                          <div className="text-xs text-gray-500">{report.staff}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-4 text-sm font-semibold">
                        <div className="text-gray-400" title="Tổng hóa đơn">🧾 {report.total_orders}</div>
                        <div className="text-cinemaAccent" title="Số vé">🎟️ {report.total_tickets}</div>
                        <div className="text-pink-500" title="Bắp nước">🍿 {report.total_concessions}</div>
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="text-xl font-black text-green-400">{formatCurrency(report.total_revenue)}</div>
                    </td>
                    <td className="p-4 text-center">
                      {report.status === 'Verified' ? (
                        <div className="inline-flex items-center gap-1 bg-green-900/30 text-green-400 px-3 py-1 rounded-full text-xs font-bold border border-green-800">
                          <span>✓</span> Đã duyệt
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1 bg-yellow-900/30 text-yellow-400 px-3 py-1 rounded-full text-xs font-bold border border-yellow-800">
                          <span>⏳</span> Đang chờ
                        </div>
                      )}
                      
                      {report.status === 'Verified' && report.verified_by_name && (
                        <div className="text-[10px] text-gray-500 mt-2">
                          Bởi: {report.verified_by_name} <br/>
                          {report.verified_at && formatDate(report.verified_at)}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {report.status === 'Submitted' ? (
                        <button
                          onClick={() => handleVerify(report.name)}
                          disabled={verifying === report.name}
                          className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded font-bold text-sm transition-colors shadow-lg shadow-green-900/20 disabled:opacity-50 inline-flex items-center justify-center min-w-[100px]"
                        >
                          {verifying === report.name ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          ) : (
                            "✔ Duyệt"
                          )}
                        </button>
                      ) : (
                        <button
                          disabled
                          className="bg-gray-800 text-gray-600 px-4 py-2 rounded font-bold text-sm cursor-not-allowed min-w-[100px]"
                        >
                          Đã Duyệt
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminShiftReportsPage;
