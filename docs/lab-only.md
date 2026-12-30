# Chỉ dùng cho QA cục bộ

## Mở Local Lab trên `127.0.0.1:4174`

```bash
npm run build:lab
npm run preview:lab
```

Truy cập `http://127.0.0.1:4174`. Server chỉ chấp nhận kết nối loopback (`127.0.0.1` / `localhost`) và áp dụng CSP nghiêm ngặt (`connect-src 'none'`, `form-action 'none'`, `frame-ancestors 'none'`).

## Chạy không cần webcam (dùng QR mẫu)

- **Local Lab:** Nhấn nút **Dùng QR mẫu** ngay trên màn hình chính. Ứng dụng tự tạo PNG QR mẫu (`Eden Star Saigon Hotel`, `g293925`, `d3673303`) và giải mã qua **bộ đọc QR thực tế** (`html5-qrcode` + parser).
- **Scanner:** Nhấn **Nạp ảnh QR** và chọn tệp `fixtures/safe/sample-hotel-qr.png` (có sẵn sau khi chạy `npm run generate:qr`).

## Chỉnh seed, chạy batch và kiểm tra biên nhận

1. Sau khi xác nhận khách sạn, nhấn **Mở form mô phỏng**.
2. Trong bảng **Công cụ kiểm thử** (cột phải trên desktop, nút **Công cụ** mở bottom sheet trên mobile):
   - Tab **Tạo mẫu**: chỉnh `Seed` (mặc định `hotel-lab-v2`), `Index`, `Tháng tham chiếu`, `Delay giả lập (ms)`, chế độ xếp hạng (`4–5 sao` / `1–5 sao`) hoặc preset dữ liệu lỗi.
   - Nhấn **Tạo mẫu khác** → **Điền thử** → tick xác nhận → **Gửi đánh giá · Mô phỏng**, hoặc nhấn **Chạy toàn bộ (1 lượt)**.
   - Tab **Batch**: chọn `10 / 100 / 300` lượt, đặt `Delay giả lập (ms) = 0` nếu muốn chạy nhanh, rồi nhấn **Chạy batch**.
   - Tab **Lịch sử**: xem thống kê batch độc lập (ví dụ `300/300`) và danh sách biên nhận `SIMULATED` trong RAM (giới hạn 20 biên nhận gần nhất, không lưu blob ảnh).

## Xóa phiên và quyền riêng tư

- Mặc định **Ghi nhớ phiên mô phỏng** ở trạng thái **TẮT** (không ghi `localStorage`).
- Khi bật ghi nhớ, ứng dụng chỉ lưu cờ bật/tắt, persona giả, thời điểm hết hạn giả và tùy chọn UI (`inspectorOpen`, `activeTab`, `ratingMode`). **Không bao giờ lưu nội dung bài viết hoặc ảnh.**
- Trong tab **Lịch sử**, có thể dùng **Giả lập hết hạn**, **Đăng xuất**, hoặc **Xóa phiên** (xóa sạch phiên giả và lịch sử biên nhận RAM).
