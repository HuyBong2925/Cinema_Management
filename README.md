# 🎬 CinemaSys - Modern Cinema Management System

CinemaSys là hệ thống Quản lý Rạp chiếu phim toàn diện (Full-stack), hỗ trợ đồng thời cả mảng B2C (Khách hàng đặt vé trực tuyến) và B2B (Nhân viên bán vé POS, Quản lý kho, Quản trị viên). Hệ thống được thiết kế với kiến trúc chịu tải cao, giao diện Dark-mode hiện đại và các tính năng thời gian thực.

![CinemaSys Banner](https://via.placeholder.com/1000x400.png?text=CinemaSys+Architecture)

## 🚀 Công Nghệ Sử Dụng (Tech Stack)

### Khối Backend (Máy chủ & API)
- **Frappe Framework v16 (Python):** Khung ứng dụng Metadata-driven mạnh mẽ.
- **PostgreSQL:** Quản trị CSDL quan hệ. Áp dụng cơ chế khóa bi quan (Pessimistic Locking) để chống đụng độ ghế (Race Condition).
- **Redis:** Lưu trữ bộ nhớ đệm (Cache) và hàng đợi (Queue).
- **Socket.io:** Xử lý kết nối WebSockets cho các tính năng thời gian thực.

### Khối Frontend (Giao diện Khách & Admin)
- **ReactJS 18+ (Vite & TypeScript):** Xây dựng ứng dụng SPA mượt mà.
- **Tailwind CSS:** Thiết kế giao diện (Utility-first), hỗ trợ Responsive và Glassmorphism.
- **Axios & Zustand:** Quản lý State và kết nối REST API bảo mật.

---

## 🌟 Các Tính Năng Nổi Bật (Features)

1. **Khách hàng (B2C):**
   - Xem lịch chiếu, lọc phim theo ngày và theo rạp.
   - Chọn ghế trực quan trên sơ đồ ma trận 2D.
   - Cơ chế Soft Lock (Giữ chỗ 5 phút) ngăn chặn 100% tình trạng trùng vé.
2. **Nhân viên (POS & Inventory):**
   - Quầy bán vé trực tiếp siêu tốc độ.
   - Soát vé tự động bằng Camera quét mã QR.
   - Quản lý kho bắp nước: Phiếu nhập, Phiếu xuất, Kiểm kê thẻ kho.
3. **Quản trị viên (Admin):**
   - Quản lý danh mục Phim, Phòng chiếu, Lịch chiếu.
   - Dashboard báo cáo doanh thu, chốt ca nhân viên.
   - **Phát thanh Vệ tinh (Global Broadcast):** Đẩy thông báo khẩn cấp thời gian thực xuống toàn bộ màn hình người dùng bằng WebSockets.

---

## 🛠 Hướng Dẫn Cài Đặt (Installation)

### 1. Yêu cầu hệ thống (Prerequisites)
- [Python 3.11+](https://www.python.org/)
- [Node.js 18+](https://nodejs.org/)
- [PostgreSQL 14+](https://www.postgresql.org/)
- [Redis 6+](https://redis.io/)
- Frappe Bench CLI.

### 2. Khởi chạy Backend (Frappe)
Mở terminal và trỏ vào thư mục `backend/v16-bench`:
```bash
cd backend/v16-bench

# Kích hoạt môi trường (nếu cần) và khởi chạy Server
bench start
```
*Server Backend sẽ chạy tại: `http://127.0.0.1:8000`*

### 3. Khởi chạy Frontend (React)
Mở một terminal mới và trỏ vào thư mục `frontend`:
```bash
cd frontend

# Cài đặt các gói phụ thuộc (Chỉ chạy lần đầu)
npm install

# Khởi chạy giao diện React
npm run dev
```
*Giao diện Web sẽ chạy tại: `http://localhost:5173`*

---

## 🔐 Tài Khoản Truy Cập Thử Nghiệm

Hệ thống đã có sẵn dữ liệu mẫu. Bạn có thể sử dụng các tài khoản sau để trải nghiệm:

- **Quản trị viên (Admin):** 
  - Tên đăng nhập: `admin@cinema.com`
  - Mật khẩu: `user123`
- **Khách hàng (Khách mua vé):**
  - Tên đăng nhập: `khachhang@gmail.com`
  - Mật khẩu: `user123`

---

## 🏗 Kiến Trúc Thư Mục (Folder Structure)

```text
Cinema_Management/
├── backend/
│   └── v16-bench/
│       └── apps/cinema_management/
│           ├── admin_api.py      # Bộ API quản trị (Yêu cầu xác thực)
│           └── customer_api.py   # Bộ API công khai (Public)
└── frontend/
    ├── src/
    │   ├── components/           # Các thẻ UI dùng chung (Navbar, Button...)
    │   ├── pages/                # Các trang chính (Home, Booking, Admin)
    │   └── services/             # Lớp giao tiếp API với Backend
    └── index.html
```

---
*Dự án được xây dựng với mục tiêu cung cấp giải pháp chuyển đổi số toàn diện cho chuỗi rạp chiếu phim hiện đại.* 🎬🍿
