# Checklist Khôi phục Hotel Assistant V2 (Mục 01–04 & Phần A–D)

Tài liệu đối chiếu toàn bộ yêu cầu trong `Hotel-Assistant-QR-V2-Full-Restore-Anti.md` với source code trước khi sửa lại toàn diện.

## 1. Bảng kiểm kê trạng thái source hiện tại so với tài liệu

| Hạng mục | Yêu cầu trong tài liệu | Hiện trạng trước khi sửa | Hành động thực hiện |
| --- | --- | --- | --- |
| **01. Kiểm tra phiên ngay sau quét QR** | Dừng camera → hiện `"Đang kiểm tra phiên Tripadvisor…"` → kiểm tra phiên thật kể cả khi web hiện form công khai cho khách vãng lai | **SAI / THIẾU** — Trước đó thấy form công khai là trả `READY` ngay cả khi chưa login | Tách riêng `authStatus` (`AUTHENTICATED` / `UNAUTHENTICATED` / `AUTH_UNKNOWN`) và `pageStatus`; bắt buộc `AUTHENTICATED` trước khi trả `READY` |
| **01–02. Khung Đăng nhập Tripadvisor thật** | Tự mở khung **Đăng nhập Tripadvisor** toàn màn hình với nút **Quay lại**, kích hoạt điều khiển login chính thức trên web, không che bàn phím/hộp thoại | **CHƯA ĐỦ** — Banner dày, yêu cầu bấm thủ công `"Tôi đã đăng nhập"` / `"Kiểm tra lại"` | Dựng thanh điều hướng mỏng `Đăng nhập Tripadvisor` + `Quay lại`; tự động phát hiện đăng nhập xong (cả chuyển trang lẫn đóng modal tại chỗ qua `MutationObserver`) |
| **02. Trở về đúng khách sạn sau login** | Tự đóng khung login, hiện `"Đang kiểm tra mã QR…"`, tải lại URL gốc tối đa 1 lần nếu bị chuyển đi nơi khác, chống lặp redirect | **THIẾU** — Chưa tự động quay về URL đích và chưa có bộ đếm chống vòng lặp redirect login | Bổ sung `loginReturnCountRef` + tự động reload `canonicalUrl` 1 lần sau khi `AUTHENTICATED`, dừng nếu web vẫn ép về login |
| **02.5. Đăng nhập qua trình duyệt ngoài** | Khi quay lại app, kiểm tra lại phiên trong WebView; nếu chưa có phiên thì báo `"Chưa xác nhận được đăng nhập trong ứng dụng. Vui lòng thử phương thức khác trên Tripadvisor."` | **THIẾU** | Theo dõi `AppState` (`active`) + `onShouldStartLoadWithRequest` cho luồng ngoài, xác minh lại trong WebView và hiện đúng thông báo khi thiếu phiên |
| **03. Header phiên, Đổi tài khoản & Đăng xuất** | Header hiện `"Đã đăng nhập Tripadvisor"` (kèm tên thật nếu đọc được), menu **Đổi tài khoản** & **Đăng xuất** thật trên Tripadvisor, xác minh thoát phiên | **THIẾU** — Header chưa có trạng thái đăng nhập thật, chưa có nút Đăng xuất và xác minh thoát phiên | Thêm pill trạng thái phiên + sheet/menu tài khoản với **Đổi tài khoản** và **Đăng xuất** thật trong WebView, xác minh `UNAUTHENTICATED` trước khi báo thành công |
| **B1. Hệ giao diện Fragma (4 mẫu)** | `Lucent Header`, `Liquid Dock`, `Studio Shell`, `Bare Arc` (cung 1/4 xoay nhẹ, icon vector sắc nét kiểu Lucide, không dùng emoji hay hộp vuông thô) | **SAI UI** — Đang dùng `<View>` giả làm icon và `ActivityIndicator` mặc định của hệ điều hành | Cài `react-native-svg`, dựng đủ bộ icon vector nét mảnh chuẩn Lucide và component `BareArc` cung 1/4 thật + hệ bề mặt kính Fragma |
| **B2–B4. Camera, Parser & Responsive** | 4 màn hình rõ ràng, khung quét vuông 4 góc + `"Đưa mã QR vào khung hình"`, dock ngoài khung, parser chặn host giả/userinfo/port/encoded slash | **ĐÃ CÓ PARSER, CẦN CHUẨN HÓA UI** | Giữ `parseTripadvisorQrUrl` (`@scan-core/parser`), hoàn thiện layout responsive `360×800`, `390×844`, `768×1024`, `1440×900` và `KeyboardAvoidingView` |
| **C. Kiểm tra lần 1 & Popup 2 nút** | Gặp `CODE_USED`, `ALREADY_REVIEWED`, `THANK_YOU_BEFORE_SEND` → hiện nguyên văn popup `"Mã QR đã được sử dụng"` với 2 nút `Đổi tài khoản` và `Quét mã mới` | **ĐÃ CÓ CƠ BẢN** — Cần nối chặt với kiểm tra tài khoản mới (không báo đã đổi nếu quay lại cùng tài khoản cũ) | Ràng buộc `previousAccountKey` khi đổi tài khoản và chặn tuyệt đối nút Back mở khóa form |
| **C. Cam kết, Kiểm tra lần 2 & Submit 1 lần** | Checkbox cam kết bỏ chọn mặc định, bấm Submit 1 lần → tải lại URL gốc → xác minh phiên + địa điểm + form → điền qua prototype setter → đồng bộ cam kết → click gửi 1 lần | **CẦN BỔ SUNG KIỂM TRA HẾT PHIÊN KHI CHECK 2** | Kiểm tra lại `AUTHENTICATED` ở Lần kiểm tra 2; nếu hết phiên thì cho login lại và chỉ tiếp tục khi đúng cùng tài khoản + khách sạn + cam kết |
| **C. Chống gửi trùng & Kết quả** | Phân biệt `granted` vs `clicked`, theo dõi `RECEIVED` / đang xét duyệt / `UNKNOWN` | **ĐÃ CÓ** | Giữ và bổ sung test cho ca hết phiên giữa chừng, đăng xuất, đổi tài khoản và callback trễ |

## 2. Nguồn tham chiếu Fragma UI

- Website: `https://fragmaui.io.vn/`
- Repository: `https://github.com/minh-kendo25/Fragma-UI` (commit `f13d59fa2b97dec2d01085c5b13b59404b5c4be0`)
- 4 component đối chiếu:
  1. `src/pieces/LucentHeader.tsx` (+ `src/fx/Optic.tsx`)
  2. `src/pieces/LiquidDock.tsx`
  3. `src/pieces/StudioShell.tsx`
  4. `src/pieces/BareArc.tsx`
