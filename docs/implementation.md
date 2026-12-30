# Hotel Assistant V2 · Fragma UI — Implementation Checklist

Tài liệu theo dõi tiến độ 12 phase cho dự án **Hotel Assistant V2 · Fragma UI · Quét QR và kiểm thử form trên localhost**.

> **Quy tắc:** Không đánh dấu `PASS` khi chưa chạy thực tế. Mọi trạng thái hoàn thành đều kèm lệnh kiểm tra và kết quả đầu ra.

---

## Môi trường

- **Node:** `v22.23.5`
- **npm:** `10.9.9`
- **OS:** macOS (`darwin` arm64)
- **Lockfile:** `package-lock.json` (pinned)
- **Trình duyệt E2E:** Google Chrome `159.0.8154.113` (Playwright `1.66.1`)

---

## Checklist 12 Phase

- [x] **Phase 01 — Khảo sát và khởi tạo** — Hoàn tất scaffold monorepo, `tsconfig.json` strict, ESLint, Vitest, Playwright, Vite config tách biệt.
- [x] **Phase 02 — Thiết kế theo Fragma UI** — Hoàn tất `docs/ui-references.md` và gói dùng chung `packages/ui-fragma/` (`LucentHeader`, `LiquidTabs`, `CameraDock`, `StudioShell`, `BareArc`, tokens Soft Glass).
- [x] **Phase 03 — Nhận diện camera và xin quyền** — Hoàn tất `packages/scan-core/src/camera.ts` (không tự prompt, xử lý đủ lỗi camera kể cả lỗi chuỗi hóa từ `html5-qrcode`, 13/13 unit tests).
- [x] **Phase 04 — Quét và chuyển thiết bị** — Hoàn tất `packages/scan-core/src/decoder.ts` và `apps/scanner/` (nạp ảnh QR, xác nhận trước khi mở, handoff HTTPS công khai, không render QR localhost).
- [x] **Phase 05 — Parser và xác nhận khách sạn** — Hoàn tất `packages/scan-core/src/parser.ts` (whitelist host, chặn userinfo/`javascript:`/http/port, 10/10 unit tests).
- [x] **Phase 06 — Cô lập lab và trích xuất HTML** — `extract-raw-form.mjs` verified SHA-256 (`0e8e46e1...`), `build-safe-fixture.mjs` sanitize bằng `parse5`, `static-server.mjs` loopback `127.0.0.1:4174` với CSP chặt, `check-bundle-isolation.mjs` PASSED (`3 scanner dist files checked`).
- [x] **Phase 07 — Form giả lập** — Hoàn tất `apps/lab/src/components/ReviewFormView.tsx` (5 radio rating, 12 tháng đi + nút xóa, 5 chip loại chuyến đi, body `minLength=25`, title `data-maxlength=120`, upload ảnh preview cục bộ, terms checkbox).
- [x] **Phase 08 — Random dữ liệu có thể tái hiện** — Hoàn tất `apps/lab/src/core/generator.ts` (PRNG theo seed + index + tháng tham chiếu, 300 mẫu phân biệt, cả 4 & 5 sao, preset lỗi đơn biến).
- [x] **Phase 09 — Autofill và submit trong bộ nhớ** — Hoàn tất `apps/lab/src/core/stateMachine.ts`, `mockSubmit`, biên nhận `SIMULATED` (giới hạn 20 biên nhận RAM, batch stats độc lập 300/300).
- [x] **Phase 10 — Phiên thử và quyền riêng tư** — Hoàn tất `apps/lab/src/core/session.ts` (mặc định không lưu, toggle ghi nhớ, hết hạn giả, đăng xuất, xóa phiên, fallback RAM).
- [x] **Phase 11 — Kiểm thử bắt buộc (S01–S05, L01–L08, E01)** — Đã chạy đầy đủ Vitest (**54/54**) và Playwright E2E (**15/15**, gồm batch **300/300** lượt qua UI trong `6.5s`, `0` request ngoài, `0` CSP violation). Chi tiết trong [qa-report.md](file:///Users/nguyentrongbao/Documents/Code/Projects/AI/tools/scan-autofill/docs/qa-report.md).
- [x] **Phase 12 — Build, bàn giao và nghiệm thu** — Hoàn tất `build:scanner`, `build:lab`, `check:isolation`, `lint`, `typecheck`, `test`, `test:e2e`, `README.md`, `docs/qa-report.md` và ảnh chụp trong `docs/screenshots/`.

---

## Bằng chứng kiểm tra cuối cùng

| Lệnh | Kết quả | Exit Code |
| --- | --- | --- |
| `npm run extract:fixture && npm run generate:qr` | SHA-256 matched (`11315` B), sinh `review-form.fixture.json`, `sample-hotel-qr.png/.svg` | `0` |
| `npm run build:scanner` | `apps/scanner/dist` built in `2.28s` | `0` |
| `npm run build:lab` | `apps/lab/dist` built in `1.99s` | `0` |
| `npm run check:isolation` | `Bundle isolation check PASSED (3 scanner dist files checked).` | `0` |
| `npm run lint` | 0 errors, 0 warnings | `0` |
| `npm run typecheck` | `tsc --noEmit` (strict), 0 errors | `0` |
| `npm test` | Vitest: `8 passed (8)`, `54 passed (54)` | `0` |
| `npm run test:e2e` | Lab `9/9 PASSED` (gồm L04 batch `300/300` trong `6.5s`), Scanner `6/6 PASSED` (`12.6s`) | `0` |

## Hạng mục chưa xác minh (ghi nhận trung thực)

- WebKit / Safari (chưa cài `webkit-2413` trong môi trường).
- Thiết bị vật lý (iPhone/Android thật, camera sau, torch, handoff HTTPS public URL).
- Polish nhỏ: dải `MÔ PHỎNG LOCAL` sticky chồng nhẹ lên `LucentHeader` khi cuộn trang giữa chừng trên Lab desktop (xem `docs/qa-report.md` mục 6).
