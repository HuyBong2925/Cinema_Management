import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';
import api from '../../services/api';

const PosCheckinPage: React.FC = () => {
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [scanResult, setScanResult] = useState<{ status: string, message: string, data?: any } | null>(null);

  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const isProcessingRef = useRef(false);

  useEffect(() => {
    // Inject print styles when component mounts
    const style = document.createElement('style');
    style.innerHTML = `
      @media print {
        body * {
          visibility: hidden;
        }
        #checkin-ticket-print-area, #checkin-ticket-print-area * {
          visibility: visible;
        }
        #checkin-ticket-print-area {
          position: absolute;
          left: 0;
          top: 0;
          width: 80mm;
          margin: 0;
          padding: 10px;
          border: none;
          box-shadow: none;
          background: white;
          color: black;
          font-family: monospace;
        }
        #checkin-ticket-print-area p, #checkin-ticket-print-area h1, #checkin-ticket-print-area h4 {
          margin: 0;
          padding: 2px 0;
        }
      }
    `;
    document.head.appendChild(style);
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  useEffect(() => {
    // Initialize Scanner when component mounts
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 } },
      /* verbose= */ false
    );
    scannerRef.current = scanner;

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scanner.clear().catch(error => console.error("Failed to clear html5QrcodeScanner. ", error));
    };
  }, []); // Run once

  const handleCheckIn = async (qrCode: string) => {
    if (!qrCode) return;
    
    setLoading(true);
    setScanResult(null);
    try {
      const response: any = await api.post('/api/method/cinema_management.api.pos_api.check_in_order', { qr_code: qrCode });
      // Do api.ts interceptor tự động trả về response.data.message.data nếu thành công
      // Nên response ở đây chính là object data { movie, room, seats, ... }
      setScanResult({
          status: 'success',
          message: 'Vé hợp lệ!',
          data: response
      });
    } catch (error: any) {
      const respData = error.response?.data;
      if (respData?.message && typeof respData.message === 'object') {
        setScanResult(respData.message);
      } else if (respData?.message && typeof respData.message === 'string') {
        setScanResult({ status: 'error', message: respData.message });
      } else {
        setScanResult({ status: 'error', message: 'Mã vé không hợp lệ hoặc không tồn tại.' });
      }
    } finally {
      setLoading(false);
      // Resume scanner sau 3 giây để tránh quét đúp
      setTimeout(() => {
        isProcessingRef.current = false;
        if (scannerRef.current) {
          try { scannerRef.current.resume(); } catch(e) {}
        }
        setManualCode('');
      }, 3000);
    }
  };

  const onScanSuccess = (decodedText: string) => {
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    
    if (scannerRef.current) {
      try { scannerRef.current.pause(true); } catch(e) {}
    }
    
    handleCheckIn(decodedText);
  };

  const onScanFailure = () => {
    // ignore
  };

  return (
    <div className="h-full flex flex-col p-6 text-white relative">
      <h2 className="text-3xl font-black text-white mb-6">📷 Soát Vé Bằng Camera</h2>

      <div className="flex flex-col lg:flex-row gap-8 flex-1">
        
        {/* Cột trái: Vùng quét mã */}
        <div className="lg:w-1/2 flex flex-col gap-6">
          <div className="bg-gray-800 rounded-xl p-4 border border-gray-700 shadow-lg">
            <div id="reader" className="w-full bg-black rounded-lg overflow-hidden border-2 border-dashed border-gray-600"></div>
          </div>
          
          <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg">
            <h3 className="text-gray-400 font-semibold mb-3 uppercase tracking-wider text-sm">Nhập mã vé thủ công</h3>
            <div className="flex gap-3">
              <input 
                type="text" 
                value={manualCode}
                onChange={e => setManualCode(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCheckIn(manualCode)}
                placeholder="Ví dụ: ORD-2026-00001"
                className="flex-1 bg-gray-900 border border-gray-600 text-white p-3 rounded-lg focus:outline-none focus:border-cinemaAccent"
              />
              <button 
                onClick={() => handleCheckIn(manualCode)}
                disabled={loading}
                className="bg-cinemaAccent text-cinemaPrimary font-bold px-6 py-3 rounded-lg hover:bg-yellow-400 transition"
              >
                Kiểm tra
              </button>
            </div>
          </div>
        </div>

        {/* Cột phải: Kết quả quét */}
        <div className="lg:w-1/2 flex flex-col">
          <div className="bg-gray-800 rounded-xl border border-gray-700 shadow-lg h-full flex flex-col relative overflow-hidden">
            {loading && (
              <div className="absolute inset-0 bg-gray-900/80 z-10 flex items-center justify-center">
                <div className="text-xl font-bold text-cinemaAccent animate-pulse">Đang kiểm tra...</div>
              </div>
            )}
            
            <div className="p-6 border-b border-gray-700 bg-black/20">
              <h3 className="text-xl font-bold">Kết quả Soát vé</h3>
            </div>

            <div className="p-8 flex-1 flex flex-col items-center justify-center text-center">
              {!scanResult ? (
                 <div className="text-gray-500">
                   <div className="text-6xl mb-4">🎫</div>
                   <p className="text-lg">Hướng camera vào mã QR hoặc gõ mã vé để bắt đầu</p>
                 </div>
              ) : scanResult.status === 'success' ? (
                 <div className="w-full flex flex-col items-center animate-in fade-in zoom-in duration-300">
                    <div className="w-24 h-24 bg-green-500 rounded-full flex items-center justify-center text-white text-4xl mb-6 shadow-[0_0_30px_rgba(34,197,94,0.5)]">
                      ✓
                    </div>
                    <h2 className="text-3xl font-black text-green-500 mb-2">{scanResult.message}</h2>
                    <p className="text-gray-400 mb-8">Cửa đã mở, mời khách vào rạp</p>
                    
                    <div className="w-full bg-gray-900 rounded-xl p-6 text-left border border-green-900/30">
                      <h4 className="text-xl font-bold text-white mb-4 border-b border-gray-800 pb-2">{scanResult.data?.movie}</h4>
                      
                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div>
                          <p className="text-gray-500 text-xs uppercase tracking-wider">Phòng chiếu</p>
                          <p className="font-bold text-lg">{scanResult.data?.room}</p>
                        </div>
                        <div>
                          <p className="text-gray-500 text-xs uppercase tracking-wider">Ghế</p>
                          <p className="font-bold text-lg text-cinemaAccent">{scanResult.data?.seats}</p>
                        </div>
                      </div>

                      {scanResult.data?.foods && scanResult.data.foods.length > 0 && (
                        <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-lg p-4 mb-4">
                          <p className="text-yellow-500 text-xs uppercase tracking-wider font-bold mb-2">🎁 Kèm theo (Giao tại quầy vé)</p>
                          <ul className="list-disc list-inside text-gray-300 font-medium">
                            {scanResult.data.foods.map((c: string, idx: number) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      
                      {/* Printable Area (Hidden on screen, visible on print) */}
                      <div id="checkin-ticket-print-area" className="hidden" style={{ display: 'none' }}>
                         <div style={{ textAlign: 'center', marginBottom: '10px', borderBottom: '1px solid black', paddingBottom: '10px' }}>
                           <h1 style={{ fontWeight: 'bold', fontSize: '24px', textTransform: 'uppercase', letterSpacing: '2px' }}>CINEMASYS</h1>
                           <p style={{ fontSize: '10px' }}>Rạp chiếu phim hiện đại nhất vũ trụ</p>
                         </div>
                         <h4 style={{ fontWeight: 'bold', fontSize: '18px', textAlign: 'center', marginBottom: '10px' }}>{scanResult.data?.movie}</h4>
                         
                         <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ccc', paddingBottom: '5px', marginBottom: '5px', fontSize: '12px' }}>
                           <span>Phòng chiếu:</span>
                           <span style={{ fontWeight: 'bold' }}>{scanResult.data?.room}</span>
                         </div>
                         
                         <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ccc', paddingBottom: '5px', marginBottom: '5px', fontSize: '12px' }}>
                           <span>Suất chiếu:</span>
                           <span style={{ fontWeight: 'bold' }}>{new Date(scanResult.data?.start_time).toLocaleString()}</span>
                         </div>
                         
                         <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #ccc', paddingBottom: '5px', marginBottom: '5px', fontSize: '12px' }}>
                           <span>Ghế:</span>
                           <span style={{ fontWeight: 'bold' }}>{scanResult.data?.seats}</span>
                         </div>
                         
                         {scanResult.data?.foods && scanResult.data.foods.length > 0 && (
                           <div style={{ marginTop: '10px', fontSize: '12px' }}>
                             <strong>Kèm Bắp Nước:</strong>
                             <ul style={{ paddingLeft: '15px', marginTop: '5px' }}>
                               {scanResult.data.foods.map((c: string, idx: number) => (
                                 <li key={idx}>{c}</li>
                               ))}
                             </ul>
                           </div>
                         )}
                         <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '10px', fontStyle: 'italic' }}>
                           Cảm ơn quý khách đã chọn CinemaSys!
                         </div>
                      </div>
                    </div>

                    <div className="flex gap-4 mt-8 w-full">
                        <button 
                          onClick={() => {
                            const printArea = document.getElementById('checkin-ticket-print-area');
                            if (printArea) printArea.style.display = 'block';
                            window.print();
                            if (printArea) printArea.style.display = 'none';
                          }}
                          className="flex-1 bg-cinemaAccent text-cinemaPrimary font-bold py-3 rounded-lg hover:bg-yellow-400 transition"
                        >
                          🖨️ In Vé
                        </button>
                        <button 
                          onClick={() => setScanResult(null)}
                          className="flex-1 bg-gray-700 hover:bg-gray-600 text-white py-3 rounded-lg font-bold transition flex justify-center items-center gap-2"
                        >
                          <span>📷</span> Quét tiếp
                        </button>
                    </div>
                 </div>
              ) : (
                 <div className="w-full flex flex-col items-center animate-in fade-in zoom-in duration-300">
                    <div className="w-24 h-24 bg-red-600 rounded-full flex items-center justify-center text-white text-4xl mb-6 shadow-[0_0_30px_rgba(220,38,38,0.5)]">
                      ✕
                    </div>
                    <h2 className="text-3xl font-black text-red-500 mb-2">TỪ CHỐI!</h2>
                    <p className="text-gray-300 text-lg">{scanResult.message}</p>
                    
                    <button 
                      onClick={() => setScanResult(null)}
                      className="mt-8 bg-gray-700 hover:bg-gray-600 text-white px-8 py-3 rounded-lg font-bold transition flex items-center gap-2"
                    >
                      <span>🔄</span> Thử lại
                    </button>
                 </div>
              )}
            </div>

          </div>
        </div>
        
      </div>
    </div>
  );
};

export default PosCheckinPage;
