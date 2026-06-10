import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const AdminRoomsPage: React.FC = () => {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editRoomId, setEditRoomId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Layout modal state
  const [layoutModal, setLayoutModal] = useState<{isOpen: boolean, roomName: string}>({isOpen: false, roomName: ''});
  const [roomDetails, setRoomDetails] = useState<any>(null);
  
  // Form state
  const [roomName, setRoomName] = useState('');
  const [screenType, setScreenType] = useState('2D');
  const [totalRows, setTotalRows] = useState(10);
  const [seatsPerRow, setSeatsPerRow] = useState(10);

  const fetchRooms = async () => {
    try {
      const res: any = await api.get('/api/method/cinema_management.api.admin_api.get_cinema_rooms');
      setRooms(res || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const openRoomLayout = async (rName: string) => {
    setLayoutModal({isOpen: true, roomName: rName});
    setRoomDetails(null);
    try {
      const res: any = await api.get(`/api/method/cinema_management.api.admin_api.get_room_details?room_name=${rName}`);
      setRoomDetails(res);
    } catch(err) {
      console.error(err);
      alert("Lỗi tải sơ đồ: " + err);
    }
  };

  const handleSeatClick = async (seat: any) => {
    const nextType = seat.seat_type === 'Standard' ? 'VIP' : seat.seat_type === 'VIP' ? 'Sweetbox' : 'Standard';
    
    // Optimistic update
    const updatedRoomDetails = { ...roomDetails };
    const seatIndex = updatedRoomDetails.seats.findIndex((s: any) => s.name === seat.name);
    if (seatIndex !== -1) {
      updatedRoomDetails.seats[seatIndex].seat_type = nextType;
      setRoomDetails(updatedRoomDetails);
    }

    try {
      await api.post('/api/method/cinema_management.api.admin_api.update_seat_type', {
        seat_id: seat.name,
        new_type: nextType
      });
    } catch (err) {
      alert("Lỗi đổi loại ghế");
    }
  };

  const handleSeatRightClick = async (e: React.MouseEvent, seat: any) => {
    e.preventDefault(); // Ngăn hiển thị menu chuột phải mặc định
    if (!window.confirm(`Bạn có chắc chắn muốn xóa ghế ${seat.row_char}${seat.seat_number} vĩnh viễn không?`)) return;

    // Optimistic delete
    const updatedRoomDetails = { ...roomDetails };
    updatedRoomDetails.seats = updatedRoomDetails.seats.filter((s: any) => s.name !== seat.name);
    setRoomDetails(updatedRoomDetails);

    try {
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.delete_cinema_seat', {
        seat_id: seat.name
      });
      // Optionally show success toast
    } catch (err: any) {
      alert(err.message || err.response?.data?.message || "Lỗi xóa ghế");
      // Rollback (re-fetch seats)
      openRoomLayout(roomDetails.room.name);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName) return alert('Vui lòng nhập tên phòng chiếu!');
    
    setSubmitting(true);
    try {
      const payload = {
        room_name: roomName,
        screen_type: screenType,
        total_rows: totalRows,
        seats_per_row: seatsPerRow
      };
      
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.create_cinema_room', { payload: JSON.stringify(payload) });
      alert(res.message);
      
      setShowModal(false);
      setRoomName('');
      setTotalRows(10);
      setSeatsPerRow(10);
      fetchRooms();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName) return alert('Vui lòng nhập tên phòng chiếu!');
    
    setSubmitting(true);
    try {
      const payload = {
        room_id: editRoomId,
        room_name: roomName,
        screen_type: screenType
      };
      
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.update_cinema_room', { payload: JSON.stringify(payload) });
      alert(res.message);
      
      setShowEditModal(false);
      setRoomName('');
      setEditRoomId('');
      fetchRooms();
    } catch (err: any) {
      alert("Lỗi: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRoom = async (e: React.MouseEvent, roomName: string) => {
    e.stopPropagation();
    if (!window.confirm(`Bạn có chắc chắn muốn xóa phòng ${roomName}? Hành động này sẽ xóa tất cả ghế trong phòng.`)) return;

    try {
      const res: any = await api.post('/api/method/cinema_management.api.admin_api.delete_cinema_room', {
        room_name: roomName
      });
      alert(res.message || "Xóa phòng chiếu thành công!");
      fetchRooms();
    } catch (err: any) {
      alert(err.message || err.response?.data?.message || "Lỗi xóa phòng chiếu.");
    }
  };

  if (loading) return <div className="p-8 text-white">Đang tải...</div>;

  // Render seats grid
  const renderSeatsGrid = () => {
    if (!roomDetails || !roomDetails.seats) return <div className="text-center text-gray-500 my-10 font-bold">Đang tải sơ đồ ghế từ cơ sở dữ liệu...</div>;
    
    const rowsMap: Record<string, any[]> = {};
    roomDetails.seats.forEach((seat: any) => {
      if (!rowsMap[seat.row_char]) rowsMap[seat.row_char] = [];
      rowsMap[seat.row_char].push(seat);
    });

    const rows = Object.keys(rowsMap).sort();

    return (
      <div className="flex flex-col gap-3 mt-12 mb-10 w-full overflow-x-auto px-4 pb-4 items-center">
        {rows.map(rowChar => (
          <div key={rowChar} className="flex gap-2 items-center justify-center min-w-max">
            <div className="w-8 text-center font-bold text-gray-500">{rowChar}</div>
            <div className="flex gap-2">
              {rowsMap[rowChar].sort((a,b) => a.seat_number - b.seat_number).map((seat, index) => {
                let seatColor = 'bg-gray-700 text-gray-300 border-gray-600';
                if (seat.seat_type === 'VIP') seatColor = 'bg-red-900/50 text-red-400 border-red-500/50 shadow-[0_0_10px_rgba(239,68,68,0.2)]';
                if (seat.seat_type === 'Sweetbox') seatColor = 'bg-pink-900/50 text-pink-400 border-pink-500/50 shadow-[0_0_10px_rgba(236,72,153,0.2)]';

                // Chỉ tạo lối đi cho hàng có trên 5 ghế (để hàng Sweetbox 5 ghế liền mạch cho đẹp)
                const isAisle = rowsMap[rowChar].length > 5 && index === Math.floor(rowsMap[rowChar].length / 2) - 1;

                return (
                  <React.Fragment key={seat.name}>
                    <div 
                      onClick={() => handleSeatClick(seat)}
                      onContextMenu={(e) => handleSeatRightClick(e, seat)}
                      className={`h-8 rounded-t-lg border-b-4 flex items-center justify-center text-xs font-bold cursor-pointer hover:opacity-80 hover:scale-110 transition-all ${seat.seat_type === 'Sweetbox' ? 'w-16' : 'w-8'} ${seatColor}`}
                      title={`${rowChar}${seat.seat_number} - ${seat.seat_type} (Click trái để đổi loại, Click phải để xóa)`}
                    >
                      {seat.seat_number}
                    </div>
                    {isAisle && <div className="w-8"></div>}
                  </React.Fragment>
                );
              })}
            </div>
            <div className="w-8 text-center font-bold text-gray-500">{rowChar}</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="p-8 text-white min-h-screen">
      <div className="flex justify-between items-center mb-10 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cinemaAccent to-yellow-200">
            Quản Lý Phòng Chiếu
          </h2>
          <p className="text-gray-400 mt-2">Cấu hình phòng chiếu và sơ đồ ghế tự động</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-cinemaAccent hover:bg-yellow-400 text-black font-black px-6 py-3 rounded-lg transition-colors shadow-[0_0_15px_rgba(234,179,8,0.3)]"
        >
          + Thêm Phòng Chiếu
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rooms.map((r, idx) => (
          <div 
            key={idx} 
            onClick={() => openRoomLayout(r.name)}
            className="cursor-pointer bg-gradient-to-br from-gray-900 to-black p-6 rounded-2xl border border-gray-800 hover:border-cinemaAccent transition-all shadow-xl relative overflow-hidden group transform hover:-translate-y-1"
          >
            <div className="absolute -right-4 -bottom-4 opacity-5 group-hover:opacity-20 group-hover:text-cinemaAccent transition-all">
              <svg className="w-32 h-32 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M4 18v3h3v-3h10v3h3v-6H4v3zm15-8h3v3h-3v-3zM2 10h3v3H2v-3zm15 3H7V5c0-1.1.9-2 2-2h6c1.1 0 2 .9 2 2v8z"></path></svg>
            </div>
            
            <div className="flex justify-between items-start mb-4 relative z-10">
              <h3 className="text-2xl font-bold text-white group-hover:text-cinemaAccent transition-colors">{r.room_name || r.name}</h3>
              <div className="flex gap-2 items-center">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  r.screen_type === 'IMAX' ? 'bg-blue-900/50 text-blue-400 border border-blue-500/50' : 
                  r.screen_type === '3D' ? 'bg-purple-900/50 text-purple-400 border border-purple-500/50' : 
                  'bg-gray-800 text-gray-300 border border-gray-700'
                }`}>
                  {r.screen_type || '2D'}
                </span>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditRoomId(r.name);
                    setRoomName(r.room_name || r.name);
                    setScreenType(r.screen_type || '2D');
                    setShowEditModal(true);
                  }}
                  className="bg-blue-900/30 hover:bg-blue-600 text-blue-400 hover:text-white px-2 py-1 rounded transition-colors text-xs border border-blue-900/50 hover:border-blue-600 shadow-sm"
                  title="Sửa phòng chiếu"
                >
                  ✎
                </button>
                <button 
                  onClick={(e) => handleDeleteRoom(e, r.name)}
                  className="bg-red-900/30 hover:bg-red-600 text-red-400 hover:text-white px-2 py-1 rounded transition-colors text-xs border border-red-900/50 hover:border-red-600 shadow-sm"
                  title="Xóa phòng chiếu"
                >
                  ✕
                </button>
              </div>
            </div>
            
            <div className="mt-6 flex gap-4 relative z-10">
              <div className="bg-black/50 p-3 rounded-lg border border-gray-800 flex-1 text-center group-hover:border-cinemaAccent/30">
                <div className="text-gray-500 text-xs mb-1 uppercase tracking-widest font-bold">Mã phòng</div>
                <div className="text-sm font-bold text-gray-300">{r.name}</div>
              </div>
            </div>
            
            <div className="mt-4 text-xs font-bold text-cinemaAccent opacity-0 group-hover:opacity-100 transition-opacity text-center flex items-center justify-center gap-1">
              👁️ Click để xem sơ đồ
            </div>
          </div>
        ))}
        {rooms.length === 0 && (
          <div className="col-span-full text-center py-20 text-gray-500 bg-black/30 border border-gray-800 rounded-2xl">
            Chưa có phòng chiếu nào. Hãy thêm phòng chiếu đầu tiên!
          </div>
        )}
      </div>

      {/* MODAL: SƠ ĐỒ PHÒNG CHIẾU */}
      {layoutModal.isOpen && (
        <div className="fixed inset-0 bg-black/95 flex items-start justify-center z-50 overflow-y-auto p-4">
          <div className="relative w-full max-w-5xl bg-gray-900 border border-gray-800 rounded-3xl overflow-hidden shadow-[0_0_50px_rgba(234,179,8,0.1)] my-10">
            <div className="absolute top-6 right-6 z-20">
              <button onClick={() => setLayoutModal({isOpen: false, roomName: ''})} className="bg-black/50 text-gray-400 hover:text-white hover:bg-red-500 w-10 h-10 rounded-full flex items-center justify-center font-bold text-xl transition-all shadow-lg border border-gray-700">✕</button>
            </div>
            
            <div className="p-8 border-b border-gray-800 text-center relative overflow-hidden bg-black/50">
              <div className="absolute inset-0 bg-gradient-to-b from-cinemaAccent/5 to-transparent"></div>
              <h2 className="text-3xl font-black text-white relative z-10">{roomDetails?.room?.room_name || layoutModal.roomName}</h2>
              <div className="text-gray-400 font-bold mt-2 relative z-10 uppercase tracking-[0.2em]">{roomDetails?.room?.screen_type || '2D'} CINEMA</div>
            </div>

            <div className="p-8 relative min-h-[500px] overflow-hidden">
              {/* CỬA VÀO / THOÁT HIỂM */}
              <div className="absolute bottom-20 left-8 bg-green-500/20 text-green-400 border border-green-500/50 px-4 py-2 rounded-lg text-sm font-bold flex flex-col items-center justify-center shadow-[0_0_15px_rgba(34,197,94,0.3)] z-10">
                <span className="text-2xl">🚪</span>
                <span>LỐI VÀO</span>
              </div>
              <div className="absolute top-10 left-8 bg-red-500/20 text-red-400 border border-red-500/50 px-4 py-2 rounded-lg text-sm font-bold flex flex-col items-center justify-center shadow-[0_0_15px_rgba(239,68,68,0.3)] z-10">
                <span className="text-2xl">🏃‍♂️</span>
                <span>THOÁT HIỂM</span>
              </div>
              <div className="absolute top-10 right-8 bg-red-500/20 text-red-400 border border-red-500/50 px-4 py-2 rounded-lg text-sm font-bold flex flex-col items-center justify-center shadow-[0_0_15px_rgba(239,68,68,0.3)] z-10">
                <span className="text-2xl">🏃‍♂️</span>
                <span>THOÁT HIỂM</span>
              </div>

              {/* MÀN HÌNH CHÍNH (Curved Screen) */}
              <div className="max-w-2xl mx-auto mb-16 relative">
                <div className="h-2 bg-gradient-to-r from-transparent via-cyan-400 to-transparent w-full mx-auto rounded-full shadow-[0_10px_30px_rgba(34,211,238,0.5)]"></div>
                <div className="h-8 w-full mx-auto border-t-4 border-cyan-500 rounded-[50%] mt-[-4px] opacity-70"></div>
                <div className="text-center text-cyan-400 font-black tracking-[0.5em] text-sm mt-4 opacity-70 uppercase shadow-cyan-500 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]">
                  MÀN HÌNH CHÍNH (SCREEN)
                </div>
              </div>

              {/* SEATING GRID */}
              <div className="relative z-20 bg-black/30 p-4 rounded-3xl border border-gray-800 backdrop-blur-sm mx-auto w-max max-w-full">
                {renderSeatsGrid()}
              </div>
              
              {/* LEGEND */}
              <div className="flex justify-center gap-8 mt-10 p-4 bg-black/50 rounded-xl border border-gray-800 w-max mx-auto">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-t border-b-2 bg-gray-700 border-gray-600"></div>
                  <span className="text-gray-400 text-sm font-bold">Thường (Standard)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-t border-b-2 bg-red-900/50 border-red-500/50"></div>
                  <span className="text-red-400 text-sm font-bold">VIP (Ghế Đẹp)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-6 rounded-t border-b-2 bg-pink-900/50 border-pink-500/50"></div>
                  <span className="text-pink-400 text-sm font-bold">Sweetbox (Ghế Đôi)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM PHÒNG CHIẾU */}
      {showModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60]">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-lg w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-2 text-white">Thêm Phòng Chiếu Mới</h2>
            <p className="text-gray-400 text-sm mb-6">Hệ thống sẽ tự động đúc ghế (generate seats) dựa trên số lượng hàng và ghế mỗi hàng bạn nhập.</p>
            
            <form onSubmit={handleCreateRoom} className="flex flex-col gap-5">
              <div>
                <label className="block text-gray-400 text-sm mb-2 font-bold">Tên phòng chiếu</label>
                <input 
                  type="text" required 
                  placeholder="VD: Phòng 1, Phòng IMAX..."
                  value={roomName} onChange={e => setRoomName(e.target.value)} 
                  className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none transition-colors" 
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm mb-2 font-bold">Loại màn hình</label>
                <select 
                  value={screenType} onChange={e => setScreenType(e.target.value)} 
                  className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none transition-colors"
                >
                  <option value="2D">2D Tiêu Chuẩn</option>
                  <option value="3D">3D Cao Cấp</option>
                  <option value="IMAX">IMAX Màn Hình Siêu Lớn</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-black/40 p-4 rounded-xl border border-gray-800">
                <div>
                  <label className="block text-gray-400 text-sm mb-2 font-bold">Tổng số hàng ghế</label>
                  <input 
                    type="number" required min="1" max="50"
                    value={totalRows} onChange={e => setTotalRows(Number(e.target.value))} 
                    className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none" 
                  />
                  <div className="text-xs text-gray-500 mt-1">Từ A tới {String.fromCharCode(64 + (totalRows > 26 ? 26 : totalRows))}</div>
                </div>
                <div>
                  <label className="block text-gray-400 text-sm mb-2 font-bold">Số ghế mỗi hàng</label>
                  <input 
                    type="number" required min="1" max="100"
                    value={seatsPerRow} onChange={e => setSeatsPerRow(Number(e.target.value))} 
                    className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none" 
                  />
                  <div className="text-xs text-gray-500 mt-1">Tổng cộng: <span className="text-cinemaAccent font-bold">{totalRows * seatsPerRow}</span> ghế</div>
                </div>
              </div>
              
              <div className="bg-blue-900/20 border border-blue-900 p-3 rounded-lg text-xs text-blue-300 mt-2">
                <strong>💡 Mẹo:</strong> Hệ thống sẽ tự động xếp hạng ghế VIP cho các hàng giữa và Sweetbox cho hàng cuối cùng.
              </div>

              <div className="flex justify-end gap-3 mt-4">
                <button type="button" onClick={() => setShowModal(false)} className="px-6 py-3 rounded-lg text-gray-400 hover:text-white font-bold transition-colors">
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className="bg-cinemaAccent hover:bg-yellow-400 text-black px-6 py-3 rounded-lg font-black transition-colors">
                  {submitting ? 'Đang tạo phòng và ghế...' : 'Xác Nhận Tạo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SỬA PHÒNG CHIẾU */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[60]">
          <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-md w-full shadow-2xl">
            <h2 className="text-2xl font-bold mb-6 text-white">Sửa Thông Tin Phòng</h2>
            
            <form onSubmit={handleEditRoom} className="flex flex-col gap-5">
              <div>
                <label className="block text-gray-400 text-sm mb-2 font-bold">Tên phòng chiếu</label>
                <input 
                  type="text" required 
                  placeholder="VD: Phòng 1, Phòng IMAX..."
                  value={roomName} onChange={e => setRoomName(e.target.value)} 
                  className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none transition-colors" 
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm mb-2 font-bold">Loại màn hình</label>
                <select 
                  value={screenType} onChange={e => setScreenType(e.target.value)} 
                  className="w-full bg-black border border-gray-700 p-3 rounded-lg text-white focus:border-cinemaAccent outline-none transition-colors"
                >
                  <option value="2D">2D Tiêu Chuẩn</option>
                  <option value="3D">3D Cao Cấp</option>
                  <option value="IMAX">IMAX Màn Hình Siêu Lớn</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 mt-4">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-6 py-3 rounded-lg text-gray-400 hover:text-white font-bold transition-colors">
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-lg font-black transition-colors">
                  {submitting ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRoomsPage;
