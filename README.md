# Metro Quý Công – web bán vé tàu điện

Hai trang: khách hàng (`/`) và quản trị (`/admin`). React + Vite + Tailwind.

## Dữ liệu lưu ở đâu

| Chế độ | Khi nào | Dữ liệu |
|---|---|---|
| Có backend | đã đặt `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` | Supabase (Postgres + Auth). Đổi máy vẫn thấy vé và đơn. |
| Không backend | chưa đặt hai biến trên | localStorage của trình duyệt (như bản đầu). |

## Cài backend Supabase

1. Tạo project miễn phí tại supabase.com.
2. Mở **SQL Editor**, dán toàn bộ `supabase/schema.sql`, bấm Run. File tạo bảng, bật phân quyền theo dòng (RLS) và tạo hai tài khoản demo.
3. **Authentication > Providers > Email**: tắt "Confirm email" để đăng ký xong dùng được ngay.
4. Đặt hai biến môi trường (trên Vercel: Settings > Environment Variables; chạy máy: `.env.local`).
5. Lần đầu admin đăng nhập, web tự gieo ga, mã giảm giá và đơn mẫu.

Tài khoản demo: `khachhang@metroquycong.vn` / `123456`, `admin@metroquycong.vn` / `123456` (vào `/admin`).

## Cách hoạt động

- Mật khẩu do Supabase Auth giữ (không còn nằm trong mã web). Vai trò `admin` chỉ gán được bằng SQL.
- RLS: khách chỉ đọc và sửa đơn của mình; ga, mã giảm giá, giá cơ sở ai cũng xem được nhưng chỉ admin sửa.
- Web tải lại dữ liệu mỗi 8 giây để máy khác thấy thay đổi. Nếu hai người sửa cùng lúc, bản ghi sau cùng thắng.
- `anon key` nằm trong web là bình thường; bảo mật dựa vào RLS, tuyệt đối không đưa `service_role key` vào web.

## Chạy máy

```bash
npm install
npm run dev      # khách http://localhost:5173, admin http://localhost:5173/admin.html
npm run build
```
