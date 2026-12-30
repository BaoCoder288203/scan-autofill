# Tham chiếu Fragma UI cho Hotel Assistant V2

Tài liệu này ghi nhận kết quả khảo sát Phase 02.1 trực tiếp từ mã nguồn repository tham chiếu [Fragma-UI](https://github.com/minh-kendo25/Fragma-UI) và metadata trang [fragmaui.io.vn](https://fragmaui.io.vn/). Toàn bộ thông số dưới đây dùng làm bản thiết kế kỹ thuật cho gói dùng chung `packages/ui-fragma/`.

## 1. Thông tin tham chiếu và bản quyền

| Mục | Giá trị |
| --- | --- |
| Repository URL | `https://github.com/minh-kendo25/Fragma-UI` |
| Commit SHA tham chiếu | `f13d59fa2b97dec2d01085c5b13b59404b5c4be0` |
| Phiên bản `package.json` | `1.0.0` (private monorepo gallery) |
| Giấy phép mã nguồn | **MIT License** — `Copyright (c) 2026 Fragma UI contributors` |
| Thư viện bên thứ ba (`THIRD_PARTY.md`) | React / React DOM / Scheduler (MIT), Lucide React (ISC & MIT), biến thể font Fraunces / Inter / JetBrains Mono (SIL OFL 1.1), ảnh mẫu Unsplash (Unsplash License — **không sử dụng**) |
| Mức độ đối chiếu web trực tiếp | Đã kiểm tra khả năng truy cập HTTP bằng `curl`: cả 5 URL đều trả `HTTP 200` (`text/html; charset=utf-8`), đã đọc thẻ `<title>` và `<meta name="description">`. **Chưa mở trình duyệt để xem preview trực quan** — mọi phân tích chi tiết đều xuất phát từ việc đọc mã nguồn TSX/TS/CSS tại commit trên. |

### Thông báo ghi nhận bản quyền (Attribution)

Khi sao chép hoặc thích nghi ý tưởng/mã CSS từ Fragma UI trong `packages/ui-fragma/`, giữ lại ghi chú nguồn và giấy phép MIT:

```text
Adapted from Fragma UI (https://github.com/minh-kendo25/Fragma-UI)
Commit: f13d59fa2b97dec2d01085c5b13b59404b5c4be0
License: MIT License — Copyright (c) 2026 Fragma UI contributors
```

### Trạng thái truy cập URL tham chiếu (`curl`)

| URL | HTTP | Kích thước HTML | Tiêu đề trang |
| --- | --- | --- | --- |
| `https://fragmaui.io.vn/` | 200 | 24,287 B | `Fragma UI — Interactive React Components & AI Prompts` |
| `https://fragmaui.io.vn/components/lucent-header/` | 200 | 6,656 B | `Lucent Header — React Site header \| Fragma UI` |
| `https://fragmaui.io.vn/components/liquid-dock/` | 200 | 6,745 B | `Liquid Dock — React Dock & bottom bar \| Fragma UI` |
| `https://fragmaui.io.vn/components/studio-shell/` | 200 | 6,542 B | `Studio Shell — React App shells \| Fragma UI` |
| `https://fragmaui.io.vn/components/bare-arc/` | 200 | 6,389 B | `Bare Arc — React Loaders \| Fragma UI` |

> **Lưu ý trung thực:** Kết quả `curl` chỉ xác nhận máy chủ trả HTML shell thành công và đọc được metadata tĩnh. Không khẳng định đã quan sát hiệu ứng thị giác trên trình duyệt từ trang live.

---

## 2. Danh sách file mã nguồn đã đọc

### 4 component chính được chỉ định

- `src/pieces/LucentHeader.tsx` (117 dòng) — import `Optic` từ `../fx/Optic`
- `src/pieces/LiquidDock.tsx` (104 dòng) — không import helper nội bộ
- `src/pieces/StudioShell.tsx` (176 dòng) — không import helper nội bộ
- `src/pieces/BareArc.tsx` (62 dòng) — không import helper nội bộ

### Helper, cấu hình và tài liệu liên quan đã đọc

- `src/fx/Optic.tsx` (187 dòng) — helper kính quang học SDF + `feDisplacementMap` + glint + caustic ripple
- `src/tuning.ts` (71 dòng) — biến CSS `--fg-frost`, `--fg-rate`, `--fg-curve`, `--fg-accent` và hàm mô phỏng lò xo `springCurve()`
- `src/design.ts` (148 dòng) — quy ước trích xuất palette, timing, dimensions
- `src/demoMotion.ts` (59 dòng) — helper hiệu ứng demo của gallery (không dùng cho app)
- `src/style.css` (740 dòng) — CSS khung gallery toàn cục (không dùng cho app)
- `src/fx/Surface.tsx` (251 dòng) — WebGL surface helper (4 component mục tiêu không dùng tới)
- `src/registry.json` — metadata gốc (`size`, `devices`, `palette`, `behavior`, `vi`) cho 4 component
- `LICENSE`, `THIRD_PARTY.md`, `package.json`

---

## 3. Phân tích kỹ thuật chi tiết từng component & helper

### 3.0 Helper quang học dùng chung: `src/fx/Optic.tsx`

`LucentHeader` dùng `<Optic power={bend} tint="..." blur={...} />` đặt trong phần tử cha có `position: relative/absolute`, `isolation: isolate` và `border-radius` cụ thể.

- **Bản đồ khúc xạ SDF (`lensMap(w, h, r)`):**
  - Vẽ ảnh displacement map trên `<canvas>` ngoài DOM theo khoảng cách có dấu (signed distance) tới hình chữ nhật bo góc.
  - Vùng vát cạnh `bevel = Math.min(15, r * 0.72, w / 3, h / 3)`.
  - Ở phẳng giữa (`f = 1`), vector dịch chuyển bằng 0 (`R = G = 128`); ở mép bo góc, cường độ `gain = (124 * (1 - f)^2) / Math.max(0.01, d)`.
  - Kết quả được lưu cache tối đa 12 khóa `w/h/r` dưới dạng `canvas.toDataURL()`.
- **Áp dụng SVG Filter:**
  - Dùng `<svg width="0" height="0">` nội tuyến chứa `<filter id={id} colorInterpolationFilters="sRGB">` với `<feImage href={map} />` và `<feDisplacementMap scale={power} xChannelSelector="R" yChannelSelector="G" />`.
  - **Chỉ bật SVG filter trên Chromium** (`typeof window !== "undefined" && "chrome" in window`). Trên trình duyệt khác fallback về `blur(${blur}px) saturate(155%)`.
- **Specular highlight & viền trong (Layered Glass Borders):**
  - Lớp nền: `radial-gradient(ellipse 48% 50% at var(--glint, 28%) -15%, #ffffff8a, transparent)` kết hợp `linear-gradient(152deg, #ffffff35, transparent 44%, #ffffff0c)` và `tint`.
  - Khi rê chuột (`pointermove`), cập nhật biến `--glint` theo `%` ngang nếu không bật `prefers-reduced-motion`.
  - Hệ thống 6 lớp `box-shadow` tạo chiều dày kính:
    - `inset 1px 1.3px 1px #fffffff0` (mép sáng trên-trái)
    - `inset -1px -1px 1px #ffffffa6` (mép sáng dưới-phải)
    - `inset 2px -2px 3px #fff5`, `inset -3px 3px 6px #fff2` (phản xạ mềm bên trong)
    - `0 2px 4px #1323481c`, `0 12px 23px -6px #101d4142` (bóng đổ nổi)
- **Liquid Ripple (`liquid` prop):**
  - Khi click vào `button`/`input` con, chạy một vòng sáng caustic bằng Web Animations API (`scale(.08)` → `scale(1.25)`, `opacity 0.84` → `0`, `530ms / --fg-rate`, `cubic-bezier(.16,.67,.32,1)`).
- **Hiệu năng & quan sát:**
  - Kết hợp `IntersectionObserver` + `ResizeObserver` có debounce `65ms`, bỏ qua nếu diện tích `w * h > 400000`.
  - Bỏ qua glint/ripple khi `prefers-reduced-motion: reduce`.

### 3.1 `LucentHeader` (`src/pieces/LucentHeader.tsx`)

- **Metadata gốc:** `size: 350 × 54`, `themes: ["glass", "editorial", "nature"]`, `features: ["title", "menu", "collapse"]`.
- **Cấu trúc DOM & lớp:**
  - Wrapper `.fg-lucentheader` có `container-type: size`, `isolation: isolate`.
  - Vùng cuộn `.pages` với `scroll-snap-type: y mandatory` chứa 3 `<section>` ảnh Unsplash (`/images/*.webp`).
  - `<header data-compact={small}>`: nổi ở `top: 15%`, `height: 55px`, `width: min(73%, 520px)`, `border-radius: 50px`, chứa `<Optic tint="#2616037a" blur={5} />`, icon `Aperture` (23px), tiêu đề `<b>`, chỉ số `tabular-nums`, nút toggle menu (`Menu`/`X`).
  - Khi `scrollTop > 32`, `data-compact="true"` thu gọn header về `width: 162px; height: 48px` và ẩn `<b>` (transition `width 0.45s`, `height 0.4s`).
  - `<nav>` mở ngay dưới header (`top: calc(15% + 62px)`), chứa `<Optic tint="#231609ab" blur={8} />`, animation `@keyframes lucentOpen` từ `translate: 0 -18px; scale: .6; opacity: 0` trong `0.33s ease-out`.
- **Tương tác, A11y & hạn chế trong bản gốc:**
  - Có `aria-expanded={show}`, `aria-label`, `outline: 2px solid #3885ff; outline-offset: 2px` khi `:focus-visible`.
  - Nút `42 × 42px` (cần nâng lên `>= 44 × 44px` cho chuẩn chạm Hotel Assistant).
  - **Thiếu trong bản gốc:** Chưa bắt phím `Escape` để đóng menu và chưa trả focus về nút mở menu sau khi đóng.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` tắt toàn bộ `animation`, `transition`, `scroll-behavior`.

### 3.2 `LiquidDock` (`src/pieces/LiquidDock.tsx`)

- **Metadata gốc:** `size: 320 × 72 · Liquid glass`, `themes: ["glass", "minimal"]`, `features: ["bottom"]`.
- **Kỹ thuật Liquid Glass thuần CSS (không cần canvas hay SVG filter):**
  - Container `.fg-liquiddock` dùng `container-type: size`, nền gradient `--silk` mặc định (có thể ghi đè qua `--wall`).
  - Thanh `<nav>` (`border-radius: 999px`, `touch-action: pan-y`, `user-select: none`):
    - Nền: `linear-gradient(130deg, #ffffff54, #7eceff24 53%, #ffffff31)`
    - `backdrop-filter: blur(var(--fg-frost, 16px)) saturate(130%)`
    - 6 lớp `box-shadow` (2 outer + 4 inset specular/bevel)
  - **Viên kính di chuyển (`<i aria-hidden="true" />`):**
    - Vị trí theo biến CSS `--slot` (`0..3`), `left: calc(var(--slot) * 25% - 3%)`, `width: 31%`, `height: 118%`, `top: -9%` (tràn nhẹ khỏi mép thanh để tạo cảm giác thấu kính nổi).
    - **Chromatic + Specular Rim Lighting:**
      - `inset 1px 2px 2px white`, `inset -1px -2px 1px #e1feff`
      - Tán sắc lạnh/ấm tinh tế: `inset -4px 2px 6px #14daffb0`, `inset 3px -2px 6px #ffcbffbd`
      - Vầng sáng nội tại: `inset 0 0 11px 1px #ffffffad`
    - **Lớp khúc xạ giả lập (`i::before`):** counter-translate theo `calc(-50% + (1.5 - var(--slot)) * var(--u))`, `scale: 1.38`, `filter: saturate(135%) blur(2px)`, `opacity: .77` để phóng đại nền ngay bên dưới viên kính.
    - **Lớp bóng gương chéo (`i::after`):** `inset: 3px`, `linear-gradient(155deg, #fffd, transparent 26%, transparent 68%, #e6ffff99)`.
- **Toán học spring & kéo thả:**
  - Đường cong mặc định: `--fg-curve: cubic-bezier(.25, 1.45, .32, 1)` (overshoot nhẹ, `duration: 0.55s / --fg-rate`).
  - Trong `src/tuning.ts`, Fragma còn có hàm `springCurve({ stiffness: 210, damping: 20 })` tích phân dao động điều hòa tắt dần (50 điểm `linear()` CSS).
  - Hỗ trợ kéo con trỏ mượt qua `setPointerCapture` / `onPointerMove` / `onPointerUp` / `onLostPointerCapture`.
  - Khi đang kéo (`data-drag="true"`): viên kính rút ngắn transition `left .06s` và phóng to `scale: 1.09 1.13`.
  - Icon đang active (`data-lit="true"`): `transform: scale(1.32)`, `fill: #ffffff42`, `transition: transform 0.34s`.
- **Bàn phím & ARIA:**
  - Hỗ trợ `ArrowRight`, `ArrowLeft` (wrap vòng), `Home`, `End`, tự chuyển focus tới nút mục tiêu.
  - Dùng `aria-pressed={current === i}` (nút `onClick` chỉ chạy khi `!e.detail` để tránh kích hoạt kép sau `pointerup`).
  - `button:focus-visible` có `outline: 2px solid white; outline-offset: -5px`.
- **Reduced motion:** Tắt toàn bộ `transition` trên `.fg-liquiddock *` và `i::before`.

### 3.3 `StudioShell` (`src/pieces/StudioShell.tsx`)

- **Metadata gốc:** `size: 600 × 400`, `themes: ["editorial", "retro"]`, `features: ["workspace", "editor"]`.
- **Cấu trúc bố cục:**
  - `.window` (flex column, bo góc, bóng mềm) gồm `.topline` (`height: 3.35em`, nút toggle bảng công cụ `aria-pressed={open}`) và `.workspace` (flex row):
    - `.rail` (bên trái trong bản gốc, ẩn/hiện theo `open`)
    - `.paper` (vùng trung tâm co giãn `flex: 1`, nền lưới chấm tròn)
    - `.inspector` (bên phải cố định `9em`, chứa danh sách artboard và swatches màu)
- **Tương tác & transition:**
  - Nút có `active: scale(.96)` và `transition: background 0.22s, transform 0.22s`.
  - SVG poster đổi animation `@keyframes formaIn` (`scale(.74) rotate(-22deg); opacity: .21`, `0.62s`).
  - Focus ring: `outline: 2px solid #669dff; outline-offset: 2px`.
- **Hạn chế đối với ứng dụng thật:**
  - Dùng đơn vị `em` tỉ lệ theo container demo (`min(3.1cqw, 4.6cqh, 24px)`) — không phù hợp cho form thật có `input >= 16px`.
  - Không có responsive mobile/bottom sheet.
  - Nhiều phần trang trí demo (poster xoay `-6deg`, bảng màu, công cụ vẽ vector).

### 3.4 `BareArc` (`src/pieces/BareArc.tsx`)

- **Metadata gốc:** `size: 600 × 400`, `themes: ["minimal"]`, `features: ["spinner"]`.
- **Kỹ thuật hiển thị:**
  - Container `.loader` có `role="status"` và `data-still={paused || stopped}`.
  - Vòng cung: phần tử `<i>` hình tròn (`border-radius: 50%`), `border: .55em solid #e2e4ea` (rãnh nhạt) và `border-top-color: #111319` (cung 1/4).
  - Animation `@keyframes fgBare { to { transform: rotate(1turn) } }` chạy `0.86s / --rate linear infinite`.
  - Nút Pause/Play demo ở góc trên phải (`controls` prop).
  - Văn bản trạng thái có `text-wrap: balance`, `line-height: 1.32`.
- **Hạn chế đối với ứng dụng thật:**
  - Chỉ có trạng thái indeterminate; chưa hỗ trợ progress thực (phần trăm / `đã xử lý / tổng`) cho batch run.
  - Khi `prefers-reduced-motion: reduce`, animation dừng lại nhưng không có nhãn/chỉ báo tĩnh bổ sung rõ ràng nếu nhãn quá chung chung.

---

## 4. Ma trận GIỮ / THÍCH NGHI / LOẠI BỎ cho Hotel Assistant V2

| Hạng mục | GIỮ (Keep) | THÍCH NGHI (Adapt) | LOẠI BỎ (Remove) |
| --- | --- | --- | --- |
| **LucentHeader** | Dáng header nổi pill `height ~54px`, `border-radius: 999px`, hành vi thu gọn tiêu đề khi cuộn (`data-compact`), menu mở ngay dưới header, `tabular-nums`, `aria-expanded` | Đổi sang Soft Glass sáng: nền trắng `rgba(255,255,255,0.78)`, viền trắng `1px`, `backdrop-filter: blur(16px)` kèm fallback đặc `#FFFFFF`; thêm xử lý **Escape đóng menu + trả focus**; logo nét QR + `Hotel Assistant` + nút trợ giúp quyền camera; vùng chạm tối thiểu `44×44px`; bảo đảm không cắt dấu tiếng Việt khi thu gọn | Ảnh Unsplash du lịch, `.pages` scroll-snap demo, `Optic` SVG `feDisplacementMap` (tùy chọn tắt mặc định để giữ CSP sạch và tránh lag khi overlay camera), menu địa danh, `text-shadow` đậm trên nền tối |
| **LiquidDock** | Viên kính nổi di chuyển bằng biến `--slot`, specular highlight 2 lớp, phản xạ viền trong (`inset box-shadow`), kéo thả con trỏ (`setPointerCapture`), `ArrowLeft`/`ArrowRight`/`Home`/`End`, `data-lit` nhấn icon, `cubic-bezier` spring ngắn | Tách 2 biến thể: (1) **`LiquidTabs`** cho tab duy trì trạng thái trong Lab (`Tạo mẫu / Batch / Lịch sử`) với viên kính di chuyển và `role="tablist"`/`role="tab"`; (2) **`CameraDock`** nền tối tương phản trên cảnh camera (torch thể hiện `aria-pressed`, còn Đổi camera / Đóng chỉ phản hồi tức thì khi nhấn, **không** giả trạng thái tab). Giảm `scale` icon nhẹ hơn (`1.12` thay vì `1.32`), đảm bảo chạm `>= 44×44px` | Nền gradient `--silk` xanh tím neon, lớp `i::before` dùng `filter: blur(2px)` (tránh áp filter nặng lên vùng video), nhãn demo `Home/Explore/Favorites/Profile` |
| **StudioShell** | Tư duy bố cục 2 vùng (workspace trung tâm + inspector thu gọn được), trạng thái `aria-pressed` cho nút mở/đóng panel, phản hồi nhấn `active: scale(.96)` | Desktop `>= 1024px`: form làm trung tâm (`flex: 1`), **inspector chuyển sang bên phải** (`320–360px`), thu gọn mượt. Mobile/tablet `< 1024px`: form 1 cột + nút `Công cụ` mở **bottom sheet** trượt lên có nút đóng, focus trap và `Escape`. Giữ nguyên dữ liệu khi đổi tab, resize, xoay ngang | Đơn vị container-query `em` co nhỏ chữ dưới `16px`, rail vẽ vector bên trái, poster xoay `-6deg`, bảng màu mực, lưới chấm tròn nặng tính trang trí |
| **BareArc** | Hình học vòng cung 1/4 trên rãnh nhạt, `role="status"`, hỗ trợ `data-still` tạm dừng chuyển động | Chuyển sang token màu Hotel Assistant (rãnh `#D7EAE4`, cung `#08634F`). Bổ sung **chế độ xác định (determinate)** bằng SVG arc hoặc progress bar đi kèm số `tabular-nums` (`đã xử lý / tổng`, `pass`, `fail`) cho batch. Khi `prefers-reduced-motion: reduce`, tắt xoay và giữ nhãn trạng thái rõ | Nút Pause/Play demo góc trên phải, nền `#fafafb` chiếm full viewport |
| **Optic / Soft Glass CSS** | Hệ thống bóng đổ đa lớp (`inset` specular highlight + outer ambient shadow), glint tinh tế theo CSS token, kiểm tra `prefers-reduced-motion` | Triển khai bằng stylesheet tĩnh cục bộ (`packages/ui-fragma/src/styles/fragma.css`) với `@supports (backdrop-filter: blur(16px))` và fallback nền đặc khi thiếu hỗ trợ | `<style>` chèn inline runtime trong JSX, `canvas.toDataURL()` displacement map mặc định, `window.chrome` sniffing, WebGL `Surface.tsx`, `style.css` global của gallery |

### Tuân thủ CSP và ràng buộc bảo mật

- **Không nhúng gallery**, không import toàn bộ repo Fragma, không tải font/ảnh/analytics từ Internet khi chạy.
- **Không dùng `<style>` inline trong JSX**: toàn bộ CSS nằm trong file `.css` local import qua Vite để tương thích CSP chặt (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'none'` ở lab).
- **Không áp `filter`/`backdrop-filter` lên thẻ `<video>`**; chỉ áp Soft Glass trên thanh header/dock tách biệt và dùng fallback nền đặc khi thiết bị không hỗ trợ `backdrop-filter`.
- **Chỉ animate `opacity` và `transform`** (và `scale`/`translate`), tuyệt đối không animate `backdrop-filter`/`blur`.

---

## 5. Bản thiết kế triển khai cho `packages/ui-fragma/`

Định hướng cấu trúc thư mục dùng chung cho cả `apps/scanner` và `apps/lab` (scanner không bao giờ import lab):

```text
packages/ui-fragma/
├── package.json
└── src/
    ├── index.ts                  # Export components + types
    ├── styles/
    │   ├── tokens.css            # Palette, spacing (4/8/12/16/24/32/48), radius, typography, shadows
    │   └── fragma.css            # Soft Glass, Liquid Lens, Header, Dock, Sheet, BareArc, Reduced Motion
    ├── LucentHeader.tsx          # Header nổi thu gọn khi cuộn + help popover (Escape + restore focus)
    ├── LiquidTabs.tsx            # Segmented tabs có viên kính trượt spring + pointer drag + arrow keys
    ├── CameraDock.tsx            # Thanh điều khiển camera nền tối (torch toggle, switch, close)
    ├── StudioShell.tsx           # Layout form + collapsible right inspector (desktop) / bottom sheet (mobile)
    ├── BareArc.tsx               # Indeterminate spinner + determinate batch progress ring (tabular-nums)
    └── StatusBanner.tsx          # Dải cảnh báo lab “MÔ PHỎNG LOCAL · KHÔNG ĐĂNG THẬT” (#FFF1D6 / #723A08)
```

### Quy chuẩn token CSS (`tokens.css`)

```css
:root {
  /* Màu nền & chữ */
  --ha-bg: #f6f8f6;
  --ha-glow: #d7f1e7;
  --ha-surface: #ffffff;
  --ha-ink: #102c2a;
  --ha-ink-muted: #48605b;
  --ha-cta: #08634f;
  --ha-cta-hover: #064e3e;
  --ha-cta-ink: #ffffff;
  --ha-danger: #b42318;
  --ha-danger-bg: #fef3f2;
  --ha-lab-bg: #fff1d6;
  --ha-lab-ink: #723a08;

  /* Soft Glass & Liquid Glass */
  --ha-glass-bg: rgba(255, 255, 255, 0.78);
  --ha-glass-fallback: #ffffff;
  --ha-glass-border: rgba(255, 255, 255, 0.92);
  --ha-glass-line: rgba(16, 44, 42, 0.08);
  --ha-glass-blur: 16px;
  --ha-glass-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(16, 44, 42, 0.04),
    0 8px 24px -6px rgba(16, 44, 42, 0.12),
    0 2px 6px rgba(16, 44, 42, 0.06);

  /* Dock tối trên camera */
  --ha-cam-dock-bg: rgba(12, 24, 22, 0.78);
  --ha-cam-dock-fallback: #102c2a;
  --ha-cam-dock-border: rgba(255, 255, 255, 0.18);

  /* Bo góc */
  --ha-radius-frame: 24px;
  --ha-radius-input: 14px;
  --ha-radius-pill: 999px;

  /* Khoảng cách */
  --ha-space-1: 4px;
  --ha-space-2: 8px;
  --ha-space-3: 12px;
  --ha-space-4: 16px;
  --ha-space-6: 24px;
  --ha-space-8: 32px;
  --ha-space-12: 48px;

  /* Chuyển động */
  --ha-dur-press: 120ms;
  --ha-dur-panel: 220ms;
  --ha-dur-lens: 320ms;
  --ha-ease-spring: cubic-bezier(0.25, 1.32, 0.35, 1);
  --ha-ease-out: cubic-bezier(0.16, 1, 0.3, 1);

  /* Typography */
  --ha-font: "Be Vietnam Pro", system-ui, -apple-system, "Segoe UI", sans-serif;
}
```

### Quy ước props & hành vi bắt buộc cho builder

1. **`LucentHeader`**
   - Props: `title`, `compact?: boolean`, `onHelpToggle?: () => void`, `helpOpen?: boolean`, `helpContent?: ReactNode`, `brandIcon?: ReactNode`, `rightSlot?: ReactNode`.
   - `height: 54px` (thu gọn còn `48px` khi `compact`), `min-width/height >= 44px` cho mọi nút.
   - Bắt `Escape` để đóng help menu và gọi `triggerRef.current?.focus()`.
   - Không cắt dấu tiếng Việt: `line-height >= 1.25`, không `overflow: hidden` quá sát chữ.

2. **`LiquidTabs`**
   - Props: `items: Array<{ id: string; label: string; icon?: ReactNode }>`, `value: string`, `onChange: (id: string) => void`, `ariaLabel: string`.
   - Viên kính nổi dùng `transform: translateX(calc(var(--slot) * 100%))` (tốt hơn animating `left` để giữ 60fps trên mobile!), specular `inset` box-shadow + lớp bóng chéo `::after`.
   - Hỗ trợ pointer drag (`setPointerCapture`) và phím `ArrowLeft` / `ArrowRight` / `Home` / `End`.
   - Fallback khi `prefers-reduced-motion: reduce`: bỏ spring overshoot, cập nhật tức thì vị trí viên kính.

3. **`CameraDock`**
   - Props: `hasTorch: boolean`, `torchOn: boolean`, `onToggleTorch?: () => void`, `canSwitchCamera: boolean`, `onSwitchCamera?: () => void`, `onClose: () => void`, `disabled?: boolean`.
   - Ẩn nút flash khi `!hasTorch` và ẩn nút đổi camera khi `!canSwitchCamera` (dock tự thu gọn mượt).
   - Chỉ nút torch mang `aria-pressed={torchOn}`; nút đổi camera và đóng là action button thuần.
   - Nền tối tương phản AA trên mọi khung hình sáng/tối, chừa `env(safe-area-inset-bottom)`.

4. **`StudioShell`**
   - Props: `inspectorTitle: string`, `inspectorOpen: boolean`, `onInspectorOpenChange: (open: boolean) => void`, `inspector: ReactNode`, `children: ReactNode`, `mobileTriggerLabel?: string`.
   - Breakpoint `@media (min-width: 1024px)`: lưới 2 cột `minmax(0, 1fr) 340px` (hoặc thu gọn `inspector` khi đóng).
   - Dưới `1024px`: hiển thị bottom sheet có backdrop mờ, nút đóng rõ ràng, focus trap khi mở, đóng bằng `Escape` và trả focus về nút `Công cụ`.
   - Không bao giờ unmount `children` (form) khi đóng/mở sheet để giữ nguyên state người dùng.

5. **`BareArc`**
   - Props: `label: string`, `value?: number`, `max?: number`, `size?: "sm" | "md" | "lg"`, `tone?: "default" | "danger"`.
   - Khi có `value` và `max > 0`: vẽ vòng SVG xác định (`stroke-dasharray` / `stroke-dashoffset`) kèm chữ số `tabular-nums`.
   - Khi không có `value`: vòng cung CSS 1/4 xoay `0.86s linear infinite`.
   - Khi `prefers-reduced-motion: reduce`: không xoay, giữ rãnh tĩnh + nhãn chữ rõ nghĩa.

6. **Kiểm tra Fallback & Reduced Motion**
   - Bọc `backdrop-filter` trong `@supports (backdrop-filter: blur(1px))` (hoặc `-webkit-backdrop-filter`), mặc định là nền đặc `--ha-glass-fallback` / `--ha-cam-dock-fallback`.
   - Ở `@media (prefers-reduced-motion: reduce)`, vô hiệu hóa toàn bộ animation/transition xoay, spring và quét động nhưng giữ nguyên phản hồi bằng nhãn/trạng thái trực quan.
