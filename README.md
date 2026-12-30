# Hotel Assistant V3 · Fragma UI

**Dùng `npm run dev:mobile` trên Android/iOS để kiểm tra Tripadvisor.** Đọc [quy trình V3 và giới hạn kiểm thử](docs/v3.md) trước khi chạy. Báo cáo QA V2 chỉ mô tả các bản cũ.

Dự án gồm các thành phần:

1. **Mobile App (`apps/mobile` · Expo SDK 58 + React Native WebView + Camera):** Module chính chạy trọn luồng **Quét QR → Kiểm tra phiên Tripadvisor thật trong WebView → Đăng nhập nếu cần → Kiểm tra lần 1 → Form đánh giá Fragma + Cam kết → Kiểm tra lần 2 → Tự điền & Submit 1 lần duy nhất → Đọc kết quả (`RECEIVED` / `UNKNOWN`)**.
2. **Web Scanner (`apps/scanner`):** Quét mã QR khách sạn trên điện thoại/laptop qua HTTPS, giải mã và xác minh URL Tripadvisor cục bộ, chuyển sang điện thoại qua QR HTTPS nếu thiết bị không có camera.
3. **Local Lab (`apps/lab`):** Môi trường kiểm thử form offline cục bộ trên `127.0.0.1:4174` (CSP `connect-src 'none'`).

### Chạy trên điện thoại Android qua cáp USB (Expo Go SDK 58)

```bash
npm ci
npm ci --prefix apps/mobile
npm run dev:mobile
```

Nếu kết nối điện thoại Android qua cáp USB (đã bật **USB Debugging** và cài **Expo Go SDK 58**):

```bash
adb reverse tcp:8081 tcp:8081
adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" host.exp.exponent
```

- **Quyền camera:** Khai báo trong `apps/mobile/app.json` (`expo-camera` cho iOS `NSCameraUsageDescription` và Android `CAMERA`), chỉ xin quyền sau khi người dùng chủ động nhấn **Quét mã QR**.
- **Giới hạn theo nền tảng:** Web/PWA thuần (`apps/scanner` hoặc chạy `expo start --web`) chịu giới hạn Same-Origin Policy của trình duyệt nên không thể đọc/điều khiển DOM trang Tripadvisor khác nguồn; luồng kiểm tra phiên thật, tự điền và Submit 1 lần yêu cầu chạy trên runtime native iOS/Android (`apps/mobile` với `react-native-webview`).

## Yêu cầu môi trường

- Node.js `>= 20.0.0` (đã xác minh trên Node `v22.23.5`)
- npm `>= 10`
- Chromium (hoặc Google Chrome) để chạy E2E Playwright

## Cài đặt từ clean checkout

```bash
npm ci
npm ci --prefix apps/mobile
npm run build:qa
```

Cài trình duyệt kiểm thử Playwright (khi cần):

```bash
npx playwright install chromium
```

> Lưu ý: `playwright.config.ts` tự động dùng `channel: 'chrome'` nếu Chromium mặc định của Playwright chưa được tải và máy đã cài Google Chrome.

## Các lệnh chính

| Lệnh | Mô tả |
| --- | --- |
| `npm run dev:scanner` | Chạy dev server cho bản Scanner (port `5173`) |
| `npm run dev:lab` | Chạy dev server cho Local Lab (`127.0.0.1:4174`) |
| `npm run build:scanner` | Build production độc lập cho Scanner (`apps/scanner/dist`) |
| `npm run build:lab` | Build tĩnh cho Local Lab (`apps/lab/dist`) |
| `npm run build` | Build web scanner, loại Lab khỏi build thường |
| `npm run build:qa` | Build cả Scanner và Lab để chạy E2E |
| `npm run preview:lab` | Phục vụ bản build Lab qua server loopback có CSP (`http://127.0.0.1:4174`) |
| `npm run check:isolation` | Kiểm tra cô lập bundle Scanner và đảm bảo không có raw HTML trong `public/`/`dist/` |
| `npm run lint` | Chạy ESLint |
| `npm run typecheck` | Chạy `tsc --noEmit` (strict) |
| `npm test` | Chạy unit tests bằng Vitest |
| `npm run test:e2e` | Chạy Playwright E2E tests (Scanner, Lab và script WebView trên HTML cục bộ) |
| `npm run test:batch` | Chạy riêng Playwright batch test (`L04`) |

Tài liệu riêng cho [Lab cục bộ](docs/lab-only.md). Không phát hành thư mục Lab.

## Kiểm thử Scanner trên điện thoại qua HTTPS

Trình duyệt di động yêu cầu **HTTPS** để cấp quyền camera. Cấu hình duy nhất cần thiết cho tính năng **Dùng điện thoại** (QR chuyển thiết bị) là biến môi trường:

```bash
VITE_SCANNER_PUBLIC_URL=https://scanner.example.com npm run build:scanner
```

- Chỉ chấp nhận URL **HTTPS** công khai.
- Không chấp nhận `http://`, `localhost`, `127.0.0.1`, `0.0.0.0` hoặc IP private LAN.
- Khi chưa cấu hình biến môi trường này, màn hình chuyển điện thoại chỉ hiển thị hướng dẫn cấu hình và **không** sinh mã QR trỏ về localhost.
