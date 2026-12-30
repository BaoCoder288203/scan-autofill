# Báo cáo QA — Hotel Assistant V2 · Fragma UI

## 1. Môi trường kiểm thử

| Hạng mục | Giá trị |
| --- | --- |
| OS | macOS (`darwin` arm64) |
| Node.js | `v22.23.5` |
| npm | `10.9.9` |
| Playwright | `@playwright/test 1.66.1` |
| Trình duyệt E2E | Google Chrome (`channel: 'chrome'`, `159.0.8154.113`) |
| WebKit | **Không khả dụng** (`webkit-2413` chưa cài trong môi trường) |
| Thiết bị vật lý | **Chưa xác minh** (chỉ kiểm thử viewport giả lập + mock camera/file QR; không ghi nhận là đã test iPhone/Android thật) |
| Origin Scanner (preview) | `http://127.0.0.1:4173` |
| Origin Local Lab (static server) | `http://127.0.0.1:4174` |

## 2. Tổng hợp lệnh kiểm tra & mã thoát

| Lệnh | Kết quả | Exit Code |
| --- | --- | --- |
| `npm run build:scanner` | `dist/` built in `2.28s` (`index.html`, CSS `38.62 kB`, JS `626.23 kB`, font `Be Vietnam Pro` local) | `0` |
| `npm run build:lab` | `dist/` built in `1.99s` (`index.html`, CSS `50.12 kB`, JS `696.75 kB`, font `Be Vietnam Pro` local) | `0` |
| `npm run check:isolation` | `Bundle isolation check PASSED (3 scanner dist files checked).` | `0` |
| `npm run lint` | 0 errors, 0 warnings | `0` |
| `npm run typecheck` | `tsc --noEmit` (strict), 0 errors | `0` |
| `npm test` | Vitest: **8/8 test files, 54/54 unit tests PASSED** (`2.09s`) | `0` |
| `npm run test:e2e` (Lab + Scanner) | Lượt re-verify sau fix: **9/9 Lab tests PASSED** (gồm L04 batch 300/300 trong `6.5s`); **6/6 Scanner tests PASSED** (`12.6s`) — tổng **15/15 PASSED** | `0` |

> **Phân biệt số lượng test:**
> - **Unit test (Vitest):** `54` tests (parser, camera, decoder, fixture, generator, schema, state machine, session).
> - **E2E test (Playwright):** `15` test cases trên Chromium/Chrome.
> - **Lượt submit giả lập thực tế qua UI (Batch L04):** `300/300` lượt (`pass: 300`, `fail: 0`, `cancelled: false`), tách biệt với unit test.

## 3. Kiểm tra cô lập & CSP

- **Bundle Scanner (`apps/scanner/dist`):** Không chứa token của Lab (`review-form.fixture`, `tripadvisor-review-form.raw`, `MÔ PHỎNG LOCAL`, `Chạy batch`, `mockSubmit`, `termsAccepted`, `trip-type-BUSINESS`, `photo-upload-trigger`).
- **Raw HTML (`tripadvisor-review-form.raw.html`):** Không xuất hiện trong bất kỳ thư mục `public/` hay `dist/` nào.
- **Route `/lab` trên Scanner build:** Không render giao diện Lab, vẫn hiển thị Scanner bình thường.
- **CSP header trên `http://127.0.0.1:4174`:** Đã xác minh tự động trong L01:
  - `connect-src 'none'`
  - `form-action 'none'`
  - `frame-ancestors 'none'`
  - `object-src 'none'`
  - `base-uri 'none'`
- **Network & Console guard suốt toàn bộ E2E:**
  - External requests: **`0`**
  - Popups: **`0`**
  - Failed requests: **`0`**
  - CSP violations: **`0`**
  - Console errors: **`0`**
  - Page errors: **`0`**

## 4. Kết quả từng kịch bản bắt buộc (S01–S05, L01–L08, E01)

| ID | Kịch bản | Kết quả | Ghi chú đo thực tế |
| --- | --- | --- | --- |
| S01 | Viewport desktop `1440`, tablet `768`, mobile `390`, `360`, `1024`, `1366`, landscape `844×390` | **PASS** | `scrollWidth <= clientWidth` trên cả 7 viewport, `Be Vietnam Pro` đã tải, mọi nút `height >= 44px`, phím `Escape` đóng popover trợ giúp và trả focus. |
| S02 | Thiếu camera (`NotFoundError`), từ chối (`NotAllowedError`), bận (`NotReadableError`), danh sách rỗng | **PASS** | `getUserMedia` gọi `0` lần khi mới tải trang; đã sửa `classifyCameraError()` bắt cả lỗi chuỗi hóa từ `html5-qrcode`. |
| S03 | Giải mã QR mẫu `sample-hotel-qr.png` qua decoder thật | **PASS** | Hiển thị `Eden Star Saigon Hotel`, `g293925`, `d3673303`, không tự mở tab, bấm `Quét lại` quay về landing. |
| S04 | QR chuyển thiết bị khi thiếu `VITE_SCANNER_PUBLIC_URL` | **PASS** | Hiển thị hướng dẫn cấu hình HTTPS công khai, **không** render mã QR localhost. |
| S05 | QR giả mạo (spoof host, userinfo, `javascript:`, `http:`) | **PASS** | Tất cả bị từ chối bằng cảnh báo, không vào màn xác nhận. |
| L01 | CSP header & fixture an toàn | **PASS** | 5 radio rating, 5 checkbox trip type, 1 checkbox xác nhận, `minlength=25`, `data-maxlength=120`, 0 external link/asset, `action` null. |
| L02 | Tạo mẫu → điền thử → sửa tay → xác nhận → gửi | **PASS** | Biên nhận `SIMULATED` khớp chính xác tiêu đề/nội dung sau khi sửa tay (kể cả tiếng Việt + emoji). |
| L03 | Nút `Chạy toàn bộ (1 lượt)` qua UI | **PASS** | Đúng `1` biên nhận `SIMULATED` trong lịch sử (`1/20`), khớp seed `single-run-qa`. |
| L04 | Batch **300 lượt** qua UI (`delayMs=0`, seed `hotel-lab-v2`) | **PASS** | Hoàn tất trong `6.5s`: **300/300** đã xử lý, **Pass = 300**, **Fail = 0**, lịch sử biên nhận giới hạn **`20/20`**, thống kê batch độc lập giữ nguyên **`300/300`**. Phím `ArrowRight` trên `LiquidTabs` hoạt động đúng. |
| L05 | Biên validation (body 24/25, title 120/121, thiếu date/rating/terms, emoji) | **PASS** | Lỗi đúng từng trường khi thiếu/sai biên, không sinh biên nhận khi lỗi; pass khi nhập tiếng Việt + emoji hợp lệ. |
| L06 | Ảnh sai định dạng, reset khi pending submit, hủy batch giữa chừng | **PASS** | Từ chối `note.txt`; reset trong khi submit đang chờ (`delayMs=400`) không sinh biên nhận; bấm `Dừng` chuyển đúng sang `Đã dừng batch`. |
| L07 | Phiên mô phỏng (tắt/bật ghi nhớ + reload, hết hạn, đăng xuất, xóa phiên) | **PASS** | Giữ `activeTab=history` khi bật ghi nhớ và reload; `Giả lập hết hạn`, `Đăng xuất`, `Xóa phiên` hoạt động đúng. |
| L08 | Kiểm tra mạng & cô lập route `/lab` trên bản Scanner | **PASS** | `0` request ngoài origin lab; `/lab` trên bản Scanner không hiển thị UI lab. |
| E01 | End-to-end: Landing lab → giải mã QR mẫu → xác nhận → random → fill → submit | **PASS** | Xác nhận đúng `Eden Star Saigon Hotel` (`g293925`, `d3673303`, **không** còn lỗi `gg293925`), 0 thẻ `<a href="https://...">`, biên nhận `SIMULATED`. |

### Thông số Batch tái hiện (L04)

- **Seed:** `hotel-lab-v2`
- **Tháng tham chiếu:** `2026-12` (mặc định của `DEFAULT_REFERENCE_DATE`)
- **Delay giả lập:** `0 ms`
- **Tổng lượt chạy:** `300` (`Pass: 300`, `Fail: 0`)
- **Giới hạn lịch sử biên nhận (RAM):** `20/20`

## 5. Các lỗi đã phát hiện & đã sửa trong QA

| # | Mức độ | Mô tả | Trạng thái |
| --- | --- | --- | --- |
| 1 | High | `packages/scan-core/src/camera.ts`: `classifyCameraError()` bỏ sót lỗi camera dạng chuỗi từ `html5-qrcode` | **Đã sửa & xác minh** (S02 PASS, 13/13 unit tests) |
| 2 | Medium | `ConfirmedHotelView.tsx` & `ReviewFormView.tsx`: lặp tiền tố `gg293925` thay vì `g293925` | **Đã sửa & xác minh** (E01 PASS, ảnh chụp xác nhận `g293925 · d3673303`) |
| 3 | Medium | `apps/scanner/src/scanner.css`: tràn ngang ở `360×740` (`scrollWidth 393px > 360px`) | **Đã sửa & xác minh** (S01 PASS trên cả 7 viewport) |
| 4 | Medium | `packages/ui-fragma/src/StudioShell.tsx`: render `inspector` 2 lần trong DOM | **Đã sửa & xác minh** (Mobile 390 sheet PASS, không còn duplicate label) |
| 5 | Low | `LucentHeader.tsx`: header Lab mobile `390px` cắt `"Hotel Assistant"` thành `"Hotel ..."` | **Đã sửa & xác minh** (xem `lab-mobile-390-landing.png`) |
| 6 | Low | `InspectorPanel.tsx`: ô `Tháng tham chiếu` bị cắt chữ ở `xl:grid-cols-2` | **Đã sửa & xác minh** (chuyển sang `grid-cols-1`) |
| 7 | Polish | `LabLandingView.tsx`: chữ `"sạn"` rớt dòng lẻ trên `1440px` | **Đã sửa & xác minh** (`text-balance`, 2 dòng cân đối) |

## 6. Kiểm tra trực quan & ảnh chụp màn hình

Toàn bộ ảnh chụp được lưu trong `docs/screenshots/`:

- `docs/screenshots/scanner-desktop-1440-landing.png` — Scanner landing `1440×900`
- `docs/screenshots/scanner-mobile-390-landing.png` — Scanner landing `390×844` (không tràn ngang, reticle cân đối)
- `docs/screenshots/scanner-desktop-1440-confirmed.png` — Scanner xác nhận `Eden Star Saigon Hotel` (`g293925`, `d3673303`)
- `docs/screenshots/scanner-desktop-1440-handoff.png` — Scanner chuyển điện thoại khi chưa cấu hình HTTPS URL
- `docs/screenshots/lab-desktop-1440-landing.png` — Lab landing `1440×900` (tiêu đề cân đối, dải cảnh báo local rõ)
- `docs/screenshots/lab-mobile-390-landing.png` — Lab landing `390×844` (`Hotel Assistant` không còn bị cắt)
- `docs/screenshots/lab-desktop-1440-form-filled.png` — Lab form sau khi điền thử (`g293925 · d3673303`)
- `docs/screenshots/lab-mobile-390-sheet.png` — Lab mobile bottom sheet (`Công cụ kiểm thử`)
- `docs/screenshots/lab-desktop-1440-receipt.png` — Biên nhận `SIMULATED` trên desktop
- `docs/screenshots/lab-mobile-390-receipt.png` — Biên nhận `SIMULATED` trên mobile

### Nhận xét trung thực còn tồn tại (Low / Non-blocking)

1. **Banner sticky chồng lên header khi cuộn trang trên Lab desktop:** Trong ảnh chụp `fullPage: true` (`lab-desktop-1440-form-filled.png`, `lab-desktop-1440-receipt.png`), dải vàng `MÔ PHỎNG LOCAL` (`sticky top: 0`) cắt ngang phần trên của `LucentHeader` khi cuộn giữa trang. Nên chỉnh `top` offset của header hoặc đặt banner + header trong cùng một wrapper `sticky top: 0` ở đợt polish sau.
2. **Chưa kiểm thử WebKit & thiết bị vật lý:** Môi trường hiện chỉ có Chromium/Chrome; chưa kiểm tra Safari/iOS WebKit, camera sau vật lý trên iPhone/Android, đèn flash (torch) thật và chuyển thiết bị qua HTTPS public URL.
