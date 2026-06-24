# News Enjoy - Web Admin Serverless (Thuần HTML/CSS/JS)

Chào bạn! Đây là phiên bản **Web Admin chạy độc lập 100% không cần cài đặt Node.js hay chạy Terminal**. Hệ thống kết nối trực tiếp từ trình duyệt web của bạn tới cơ sở dữ liệu **Supabase** thời gian thực của ứng dụng đọc báo thông minh **News Enjoy**.

Bạn có thể mở giao diện quản trị này trên bất kỳ máy tính nào bằng cách **chỉ cần nhấp đúp chuột vào tệp `index.html`**.

---

## 1. Cách Khởi Chạy & Đăng Nhập

1.  Mở thư mục `baoxeom-admin-web`.
2.  Nhấp đúp chuột vào tệp **`index.html`** để mở trực tiếp bằng Chrome, Edge, Safari hoặc Firefox.
3.  Đăng nhập với tài khoản quản trị mặc định:
    *   **Tài khoản (Username):** `admin`
    *   **Mật khẩu (Password):** `admin123`

---

## 2. Hướng dẫn thiết lập Cơ sở dữ liệu Supabase (Bắt buộc làm 1 lần)

Vì hệ thống chạy trực tiếp dưới dạng Client-side mà không có máy chủ trung gian để tự tạo bảng, bạn cần chạy một đoạn mã SQL ngắn trong bảng điều khiển Supabase của bạn để khởi tạo bảng quản trị.

### Bước 1: Mở SQL Editor trên Supabase
1.  Truy cập trang quản trị Supabase: [https://supabase.com](https://supabase.com) và chọn dự án của bạn (`wzpixqfyjfedbqbqcczk`).
2.  Nhấp vào biểu tượng **SQL Editor** ở thanh menu bên trái (biểu tượng chiếc bảng có ký tự `SQL`).
3.  Chọn nút **New Query** để mở khung soạn thảo mới.

### Bước 2: Sao chép và chạy đoạn mã SQL dưới đây
Dán toàn bộ đoạn mã sau vào khung soạn thảo và bấm nút **Run** (ở góc dưới bên phải):

```sql
-- 1. Tạo bảng quản trị viên
CREATE TABLE IF NOT EXISTS public.admins (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name VARCHAR(100),
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Thêm tài khoản admin mặc định (tài khoản: admin / mật khẩu: admin123)
INSERT INTO public.admins (username, password_hash, name, avatar_url)
VALUES (
  'admin', 
  '240753a181d23b20658826727282b0e6e7368d40776b25121666661a337198a2', 
  'System Administrator', 
  'https://api.dicebear.com/7.x/bottts/svg?seed=admin'
)
ON CONFLICT (username) DO NOTHING;

-- 3. Đảm bảo RLS (Bảo mật dòng) không chặn quyền truy cập của Admin từ Trình duyệt (Dành cho Đồ Án Tốt Nghiệp)
ALTER TABLE public.admins DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.users DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks DISABLE ROW LEVEL SECURITY;
```

*Đoạn mã trên sẽ tạo bảng `admins`, thêm tài khoản quản trị mặc định và tắt Row Level Security (RLS) để đảm bảo trình duyệt có quyền đọc/ghi dữ liệu trực tiếp mà không bị chặn.*

---

## 3. Các chức năng chính đã tích hợp

Hệ thống hoạt động hoàn toàn trực tiếp và tức thời:
*   **Dashboard:** Thống kê tổng số lượng dữ liệu (người dùng, tin tức, tương tác) và vẽ biểu đồ mượt mà thông qua việc tải trực tiếp từ Supabase.
*   **Quản lý Người dùng:** Thực hiện tìm kiếm trực tiếp, chỉnh sửa thông tin hoặc xóa tài khoản (đồng thời tự động dọn sạch các bảng tương tác liên quan để giữ toàn vẹn dữ liệu).
*   **Quản lý Bài viết:** Hiển thị danh sách tin bài có phân trang, hỗ trợ viết bài mới hoặc sửa/xóa bài viết trực tiếp lên Supabase.
*   **Quản lý Thông báo di động:** Soạn thông báo và gửi ngay lập tức tới bảng `notifications` (hỗ trợ gửi Broadcast cho tất cả hoặc gửi cá nhân). Người dùng mở app Flutter di động lên sẽ thấy thông báo này lập tức.
*   **Cài đặt:** Hỗ trợ đổi mật khẩu quản trị và xem thông tin kết nối an toàn.
