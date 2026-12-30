# Hotel Assistant V2 · Fragma UI · Quét QR và kiểm thử form trên localhost

**Chỉ dẫn cho Antigravity — Đọc toàn bộ từ đầu đến hết phụ lục trước khi sửa code.** Tự triển khai đủ 12 phase, chạy kiểm thử, sửa lỗi rồi chạy lại. Không dừng sau phần lập kế hoạch, scaffold, UI hoặc happy path. Nếu thiếu thiết bị thật, hoàn thành tất cả phần có thể kiểm tra bằng trình duyệt và ghi rõ phần chưa xác minh. Không ghi PASS khi chưa chạy.

## Đầu ra và phạm vi

Xây một web app tiếng Việt dùng được trên điện thoại, tablet, laptop và PC có webcam. Không bắt đăng nhập để quét. Tạo hai bản chạy tách biệt trong cùng repo, tái sử dụng scanner và parser.

| Bản | Hành trình | Giới hạn |
|---|---|---|
| Scanner | Landing → camera → xác nhận khách sạn → tùy chọn mở liên kết đã xác minh | Có thể build để phục vụ qua HTTPS. Không đóng gói lab |
| Local lab | Landing → quét thật hoặc nạp QR test → xác nhận → form giả lập → random → autofill → submit → biên nhận | Chỉ loopback. Mọi thao tác và dữ liệu test ở local |

Không yêu cầu extension, backend cloud, OAuth, API key hay tài khoản Tripadvisor. Không sao chép cookie, điều khiển website ngoài, dùng iframe ngoài, gọi API đánh giá hay gửi bài thật. Không cung cấp cấu hình chuyển đích submit sang URL thật. URL trong QR chỉ là dữ liệu đầu vào. Không tự deploy hay push.

## Phase 01 — Khảo sát và khởi tạo

- Đọc hướng dẫn repo, git status, package manager, lockfile, scripts, router và design system. Giữ thay đổi đang có của người dùng. Nếu trống, khởi tạo React + TypeScript strict + Vite, Tailwind, Lucide, Vitest, Testing Library và Playwright. Dùng package manager sẵn có hoặc npm. Pin bằng lockfile.
- Dùng html5-qrcode ở mức API thấp hoặc thư viện tương đương có hỗ trợ decode ảnh/frame. Chỉ một thành phần sở hữu stream. Dùng qrcode.react hoặc tương đương để sinh QR chuyển thiết bị offline. Đóng gói mọi dependency, font và icon tại chỗ.
- Gợi ý cấu trúc apps/scanner, apps/lab, packages/scan-core, fixtures/raw, fixtures/safe, tests/e2e, docs. Nếu repo hiện tại có cấu trúc khác, giữ conventions. Bản production chỉ có entry scanner, không import lab kể cả lazy route.
- Tạo checklist 12 phase trong docs/implementation.md. Cập nhật khi hoàn thành từng phase, kèm lệnh kiểm tra và bằng chứng.

## Phase 02 — Thiết kế theo Fragma UI cho cả hai module

### 02.1 · Đọc mẫu và mã React trước khi dựng UI

Mở [Fragma UI](https://fragmaui.io.vn/) và [repo Fragma-UI](https://github.com/minh-kendo25/Fragma-UI). Xem preview, thao tác bằng chuột và bàn phím, thử chiều rộng mobile và desktop. Đọc bốn file TSX dưới đây, cả helper mà chúng import. Ghi commit tham chiếu, đường dẫn, hành vi giữ lại và thay đổi vào docs/ui-references.md. Nếu thiếu mạng, dùng bản repo local hoặc thông số bên dưới, ghi rõ phần chưa đối chiếu và tiếp tục. Không tự nhận đã xem preview khi chỉ đọc được source.

| Preview và mã gốc | Chi tiết áp dụng | Điều chỉnh cho Hotel Assistant |
|---|---|---|
| [Lucent Header](https://fragmaui.io.vn/components/lucent-header/) · [LucentHeader.tsx](https://github.com/minh-kendo25/Fragma-UI/blob/main/src/pieces/LucentHeader.tsx) | Header nổi, tiêu đề thu gọn khi cuộn, menu mở ngay dưới header | Logo nét QR, Hotel Assistant, nút trợ giúp mở hướng dẫn quyền camera. Đóng bằng Escape và trả focus. Xem helper Optic. Bỏ ảnh du lịch và menu địa danh |
| [Liquid Dock](https://fragmaui.io.vn/components/liquid-dock/) · [LiquidDock.tsx](https://github.com/minh-kendo25/Fragma-UI/blob/main/src/pieces/LiquidDock.tsx) | Viên kính di chuyển theo mục đang chọn, icon nhấn nhẹ, hỗ trợ phím mũi tên | Dùng cho lựa chọn duy trì trạng thái. Thanh công cụ camera dùng cùng dáng kính, flash thể hiện bật/tắt. Đổi camera và đóng chỉ phản hồi khi nhấn, không giả trạng thái tab |
| [Studio Shell](https://fragmaui.io.vn/components/studio-shell/) · [StudioShell.tsx](https://github.com/minh-kendo25/Fragma-UI/blob/main/src/pieces/StudioShell.tsx) | Vùng làm việc chính và bảng công cụ có thể thu gọn | Giữ form làm trung tâm, chuyển công cụ tạo dữ liệu sang inspector bên phải. Trên mobile dùng panel trượt. Bỏ công cụ vẽ, bảng màu và đồ họa demo |
| [Bare Arc](https://fragmaui.io.vn/components/bare-arc/) · [BareArc.tsx](https://github.com/minh-kendo25/Fragma-UI/blob/main/src/pieces/BareArc.tsx) | Vòng cung một phần tư trên rãnh nhạt | Tắt controls demo. Dùng khi đợi quyền, khởi động camera, gửi thử. Batch biết tổng phải hiện tiến độ thực |

Tách component thích nghi trong ui/fragma, dùng chung giữa scanner và lab nhưng truyền dữ liệu qua props. Giữ nguyên hướng phụ thuộc để scanner không import lab. Ưu tiên phần tử HTML có ngữ nghĩa và CSS cục bộ. Nếu dùng mã nguồn Fragma, giữ thông báo bản quyền, giấy phép MIT và kiểm tra THIRD_PARTY.md. Không nhúng gallery, không tải tài nguyên mạng lúc chạy, không import toàn repo. Loại bỏ CSS global, fixed canvas của demo và tất cả thao tác mẫu không phục vụ ứng dụng. Chuyển phần style cần thiết sang stylesheet local tương thích CSP, không hạ CSP để chạy hiệu ứng.

### 02.2 · Quy chuẩn thị giác chung

Đây là lựa chọn thiết kế riêng cho Hotel Assistant dựa trên các mẫu trên. Giữ cảm giác kính nhẹ và khoảng trắng rộng của header xuyên suốt hai module.

- Nền trắng ngà #F6F8F6, quầng xanh bạc hà #D7F1E7 rất nhẹ sau vùng tiêu điểm, chữ #102C2A, chữ phụ #48605B, CTA #08634F chữ trắng. Trạng thái lỗi #B42318 trên nền sáng. Lab dùng dải #FFF1D6 chữ #723A08 cùng nhãn “MÔ PHỎNG LOCAL · KHÔNG ĐĂNG THẬT” trên tất cả view, kể cả receipt.
- Dùng font có dấu tiếng Việt, ưu tiên Be Vietnam Pro tự lưu local nếu đã có quyền sử dụng, fallback system-ui. H1 clamp 30–48 px, line-height 1.2, body và input tối thiểu 16 px, nhãn 14 px. Không cắt dấu khi thu gọn tiêu đề. Khoảng cách theo nhịp 4/8/12/16/24/32/48 px.
- Header và dock nền trắng 78%, viền trắng 1 px, bóng mềm, backdrop blur 16 px. Fallback nền đặc khi thiếu hỗ trợ. Camera dùng dock tối tương phản với cảnh sáng lẫn tối. Form, dữ liệu và mã QR nằm trên bề mặt đặc. Bo 24 px cho khung chính, 14 px cho input, pill cho CTA và dock. Icon Lucide 20–24 px đồng nhất. Không rải card cho từng dòng hoặc đặt logo trang trí giả.
- Nhấn nút 100–140 ms, chuyển panel 180–240 ms, viên chọn chuyển bằng spring ngắn hoặc easing tương đương. Chỉ animate opacity/transform, không animate blur, không áp filter lên video. Khi reduced motion, bỏ lens phóng to, quét động, spring và spinner xoay, giữ phản hồi bằng nhãn. Không tạo thời gian chờ giả.

### 02.3 · Bố cục theo trạng thái

1. **Landing có camera hoặc chưa xác định.** Header nổi cao khoảng 54 px. Mobile một cột, lề 20 px. Tiêu đề “Quét mã QR khách sạn”, dòng giải thích quyền riêng tư, khung minh họa bốn góc lấy nét và CTA “Bắt đầu quét”. Desktop từ 1024 px, container tối đa 1120 px, chia 5/7 cho nội dung và vùng quét. Khi bắt đầu, thay minh họa bằng preview trong chính khung đó. Không dựng QR giả ở landing này.
2. **Máy không có camera.** Giữ bố cục, chuyển trọng tâm sang “Tiếp tục trên điện thoại”. Hiển thị QR thật 224–288 px, nền trắng, vùng trống tối thiểu 4 module mỗi cạnh. Không gradient, logo, animation hay kính đè QR. Có “Sao chép liên kết” và “Kiểm tra lại camera”. Khi chưa có URL làm theo phase 04.
3. **Đang quét.** Ưu tiên video và khung vuông, dim bên ngoài, bốn góc tương phản, đường quét mảnh chỉ trong overlay. Dừng ngay khi decode xong. Thanh camera dưới vùng ngắm, chừa safe area. Không để dock, header, toast hay banner che mã. Thiếu torch thì thu gọn dock. Nếu chỉ có một camera, bỏ nút đổi. Khi lỗi, giữ vị trí khung, nêu nguyên nhân và một hành động sửa.
4. **Đã nhận diện.** Thay video bằng tên khách sạn, thành phố, host, mã ID nhỏ và hai hành động rõ ràng. CTA lab “Mở form mô phỏng”, bản scanner “Mở Tripadvisor”, nút phụ “Quét lại”. Không tự điều hướng. Dùng chung kiểu chữ và layout với landing.
5. **Lab desktop.** Từ 1024 px dùng vùng form co giãn và panel 320–360 px. Form sắp thứ tự theo HTML, label đặt trên input. Rating 5 bong bóng dễ chọn có nhãn đọc được, loại chuyến đi dạng chip, bộ đếm nằm dưới textarea. Thanh công cụ “Tạo mẫu / Batch / Lịch sử” dùng lens của Liquid Dock. Chỉ chuyển panel khi chọn tab. Cho thu gọn panel để xem form. Nút “Chạy toàn bộ” ghi rõ một lượt, tách khỏi “Chạy batch” để tránh bấm nhầm.
6. **Lab mobile và tablet hẹp.** Form một cột. Nút “Công cụ” mở bottom sheet chứa ba tab, có nút đóng, focus trap và Escape. Sau khi điền thử, đóng sheet và đưa trường vừa cập nhật vào tầm nhìn. Không làm mất dữ liệu khi đổi tab, resize hoặc xoay ngang. Chừa chỗ cho bàn phím ảo, banner và safe area, không che nút gửi. Không lồng nhiều vùng cuộn.
7. **Kết quả.** Hiển thị biên nhận trên nền đặc, phân biệt lượt mô phỏng và batch. Progress hiển thị số đã xử lý/tổng, pass, fail, nút dừng và seed lỗi. Dùng chữ số tabular để số thay đổi không làm dịch layout. Trạng thái thành công chỉ xuất hiện sau khi mockSubmit trả về.

### 02.4 · Điều kiện nghiệm thu UI trong phase 11–12

- Bắt buộc so sánh ảnh triển khai với từng mẫu tham chiếu và ghi khác biệt có chủ đích. Chụp landing, không camera, scanner đang hoạt động, xác nhận, form, panel và receipt ở 390 và 1440 px. Thử thêm 360, 768, 1024, 1366 px và landscape ngắn. Không tràn ngang, không có hai CTA chính cạnh tranh. Kiểm tra zoom 200%, focus, aria-live, vùng chạm ít nhất 44 px và tương phản AA.
- Test keyboard cho tabs và menu, pointer/touch cho dock, trạng thái thiếu webcam/flash, bàn phím ảo, reduced motion và fallback không blur. Kiểm tra hiệu ứng không kích hoạt submit, không làm dừng stream khi đổi UI. Dùng ảnh chụp QR chuyển thiết bị để decode lại ở hai kích thước.
- Kiểm tra console, CSP, request, layout shift và lỗi dấu tiếng Việt. Chụp lại sau mỗi lần sửa. Bàn giao ảnh và bảng mapping Fragma cùng QA report. Không đánh dấu hoàn thành UI nếu chỉ thêm gradient và bo góc mà thiếu các hành vi đã mô tả.

## Phase 03 — Nhận diện camera và xin quyền

1. Kiểm tra secure context và mediaDevices. Nếu thiếu, hướng dẫn dùng HTTPS hoặc localhost và mở bằng trình duyệt hỗ trợ. Không đồng nhất với thiếu phần cứng.
2. enumerateDevices chỉ là gợi ý. Khi chưa có quyền, danh sách rỗng vẫn hiển thị “Kiểm tra camera” cùng lựa chọn dùng điện thoại. Không bật camera ngay khi mở trang.
3. Sau click, xin video với facingMode ideal environment, audio false. Cho chọn webcam sau khi có quyền. Nếu constraint quá chặt, thử video mặc định một lần. Không lặp popup khi bị từ chối.
4. Phân loại lỗi theo bảng. Nếu người dùng bỏ ngỏ popup, cho hủy giao diện chờ và dừng stream trả về muộn. Không ghi nhận là từ chối khi chưa có kết quả.

| Trạng thái | Hành động |
|---|---|
| NotFoundError khi yêu cầu video mặc định | Landing chuyển điện thoại, cắm webcam và thử lại |
| NotAllowedError | Hướng dẫn mở quyền theo trình duyệt, kiểm tra chính sách máy, nút thử lại |
| NotReadableError | Đóng app đang dùng camera, chọn thiết bị khác hoặc thử lại |
| OverconstrainedError | Bỏ ràng buộc và dùng thiết bị mặc định |
| Mất webcam hoặc track ended | Dọn stream, hiển thị kết nối lại, lắng nghe devicechange nếu có |

## Phase 04 — Quét và chuyển thiết bị

- Camera preview playsInline, không âm thanh. Đổi camera bằng cách dừng stream cũ trước. Chỉ hiện flash khi track hỗ trợ torch. Hủy lịch decode và stop tất cả tracks khi thành công, hủy, unmount, pagehide hoặc trang chuyển nền. Cho tiếp tục bằng tương tác của người dùng. Không lưu frame.
- Khóa ngay khi nhận kết quả hợp lệ đầu tiên. 30 frame cùng một QR chỉ tạo một lần điều hướng. Bỏ callback cũ sau khi reset. Nếu QR không hợp lệ, báo lỗi có debounce rồi cho quét tiếp.
- QR chuyển điện thoại trỏ tới URL HTTPS cố định của scanner do chủ web cấu hình, không chứa cookie, dữ liệu khách, query hiện tại hay link đánh giá. Có nút sao chép và fallback chọn text. Không tạo QR trỏ localhost, IP loopback hoặc 0.0.0.0 cho điện thoại. Khi chưa có URL hợp lệ, nói rõ cần cấu hình, vẫn cho thử lại webcam.
- Lab chỉ có màn hình xem trước chuyển thiết bị bằng dữ liệu giả, không có đường dẫn truy cập lab từ LAN. Test camera mobile thật trên bản scanner HTTPS riêng. Không mở lab ra mạng để test mobile.

## Phase 05 — Parser và xác nhận khách sạn

Chuỗi đã giải mã từ ảnh QR gốc, giữ nguyên để test parser và tạo QR mẫu offline.

```text
https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html
```

- Parse bằng URL API. MVP chỉ nhận https, host chính xác www.tripadvisor.com.vn hoặc www.tripadvisor.com, không thông tin đăng nhập, không port lạ, path đúng mẫu UserReviewEdit-g<số>-d<số>-<slug>.html. Giới hạn độ dài 2048, bỏ query/hash khi dựng URL chuẩn, từ chối encoded slash, control characters, domain giả, shortlink và URL tùy ý. Không fetch để parse. Không render chuỗi QR bằng innerHTML.
- Test kỳ vọng g293925, d3673303, Eden Star Saigon Hotel, Ho Chi Minh City. Có thể dùng mapping mẫu theo ID. Nếu slug không rõ ranh giới, hiện tên gợi ý hoặc ID, cho xác nhận. QR không chứa tháng lưu trú, nhân viên hay số sao. Không tự thêm tên nhân viên.
- Bản scanner chỉ mở URL đã xác minh sau thao tác chủ động, dùng noopener/noreferrer nếu mở tab. Lab chỉ chuyển dữ liệu đã chuẩn hóa sang view nội bộ, không render anchor ra ngoài. Có nút “Quét lại”.
- Lab có thêm “Dùng QR mẫu” để tạo ảnh QR rồi chạy qua chính decoder và parser. Không hardcode kết quả thành công. Cho nạp ảnh QR test cục bộ để QA khi không có webcam.

## Phase 06 — Cô lập lab và trích xuất HTML

- Chạy lab bằng server tĩnh riêng chỉ bind 127.0.0.1, ví dụ port 4174 strictPort. Kiểm tra Host phía server, không wildcard, không proxy, không phục vụ thư mục cha. Không chỉ dựa vào kiểm tra URL phía client. Không có API gửi HTTP, service worker hoặc analytics. Chạy test tích hợp trên build lab tĩnh, không cần HMR.
- Dùng script Node đọc chính file Markdown này bằng đường dẫn tham số, lấy đúng nội dung code fence HTML giữa hai marker ở phụ lục A, bỏ duy nhất newline phân cách trước fence đóng. So SHA-256 trước khi ghi bản raw ngoài public. Nếu editor đổi line endings, chuẩn hóa LF rồi xác minh. Không đưa raw trực tiếp vào DOM hoặc bundle production.
- Parse offline khi build bằng parse5 hoặc tương đương. Sinh fixture an toàn, giữ thứ tự, nhãn, loại control và giới hạn. Loại data-dashlane-*, tài nguyên từ xa, mọi URL có thể điều hướng hoặc tải, event handler nội tuyến, script, frame, object, style nguy hiểm và thuộc tính action/formaction. Thay ảnh huy hiệu bằng icon local, link trợ giúp bằng hộp thoại local. Không tải CSS/JS từ Tripadvisor.
- Từ fixture sạch, dựng component React có state do lab quản lý. Giữ các trường theo bảng phase 07, không dựa vào tên class ngẫu nhiên. Tạo test đối chiếu fixture và component, fail nếu mất trường. Trang gốc chỉ là snapshot HTML, không chứa đầy đủ CSS, JavaScript, lựa chọn tháng và logic server. Mô phỏng hành vi và bố cục theo dữ liệu có thật, ghi rõ các quy ước riêng.
- Đặt CSP qua HTTP cho lab tĩnh với default-src 'self', script-src 'self', connect-src 'none', form-action 'none', frame-src 'none', frame-ancestors 'none', object-src 'none', base-uri 'none', img-src 'self' blob: data:. Khi cần worker cho decoder, bundle local và giới hạn worker-src tương ứng. Dùng CSS local. Kiểm tra mọi tài nguyên đều local, không có request tới URL trong QR hoặc ảnh gốc.

## Phase 07 — Form giả lập

| Thành phần gốc | Hành vi lab |
|---|---|
| traveler-rating, 5 radio | 1–5, chỉ chọn một, hiển thị số và nhãn tương ứng. Không suy ra đã chọn từ chữ “Tuyệt vời” trong snapshot |
| travel-date-trigger | Tháng/năm, mặc định gợi ý tháng hiện tại. Tạo danh sách 12 tháng gần nhất theo đồng hồ test, không cho chọn tương lai. Cho xóa để test lỗi |
| trip-type-* | BUSINESS, COUPLES, FAMILY, FRIENDS, SOLO. Giữ checkbox như HTML, lab quy ước chỉ chọn một, chọn lại để bỏ |
| review-text | Bắt buộc, tối thiểu 25 ký tự sau trim, đếm trực tiếp, lỗi ở 24 và hợp lệ ở 25 |
| review-title | Bắt buộc theo quy ước lab, tối đa 120 theo HTML. Kiểm tra cả model khi vượt maxlength |
| file multiple | Tùy chọn JPG/JPEG/GIF/PNG, preview local, xóa được. Lab giới hạn 5 ảnh, mỗi ảnh 5 MiB. Revoke object URL khi xóa/reset |
| termsAccepted | Thay văn bản xác nhận thực tế bằng “Tôi xác nhận đây là dữ liệu kiểm thử trên máy này”. Mặc định bỏ chọn, bắt buộc để submit giả lập |
| submit | Nút “Gửi đánh giá · Mô phỏng”, onSubmit preventDefault ngay đầu, validate trước khi tạo biên nhận |

Lỗi cạnh từng trường, liên kết aria-describedby và focus lỗi đầu tiên. Dùng cùng schema cho nhập tay, autofill và submit. Đếm theo UTF-16 như thuộc tính HTML, kiểm thử Unicode. Không tự coi các quy ước lab là yêu cầu backend thật.

## Phase 08 — Random dữ liệu có thể tái hiện

- Viết generator TypeScript thuần cục bộ, dữ liệu tổng hợp có nhãn rõ “[TEST]” ở đầu tiêu đề và nội dung. Dùng từ vựng kiểm thử giao diện, ví dụ “[TEST] Kiểm tra bộ đếm ký tự ở giao diện tiếng Việt – mẫu 017”. Không viết nhận xét như khách thật. Không dùng tên người, AI hoặc dữ liệu cá nhân.
- Tạo ít nhất 300 nội dung khác nhau thực chất bằng tổ hợp 12 chủ đề UI × 10 thao tác × 5 điều kiện. Có thể tạo sẵn 600 tổ hợp và shuffle không hoàn lại. Test uniqueness sau khi bỏ mã chạy và số thứ tự. Không dùng sort với comparator ngẫu nhiên.
- PRNG có seed, index, tháng tham chiếu và phiên bản generator. Cùng bộ tham số tạo cùng payload trên mọi lần chạy. Random mặc định chọn 4 hoặc 5 cho bộ test này, có preset toàn dải 1–5 và preset invalid. Kiểm tra cả hai giá trị 4 và 5 xuất hiện với seed regression cố định. Tách test biên khỏi bộ valid.
- Hiển thị seed, index, payload xem trước và nút “Tạo mẫu khác”, “Dùng lại seed”, “Điền thử”, “Gửi thử”, “Chạy toàn bộ”, “Reset”. Random chỉ thay preview. Autofill mới cập nhật form. Không ghi đè dữ liệu sửa tay nếu chưa xác nhận, trừ phiên chạy test độc lập đã được mở chủ động.
- Có bộ invalid gồm thiếu rating, bỏ tháng, tháng tương lai, chưa chọn loại chuyến đi, title rỗng hoặc 121, body 24 hoặc toàn khoảng trắng, chưa xác nhận, ảnh không hợp lệ. Mỗi case chỉ thay một biến để khoanh vùng lỗi.

## Phase 09 — Autofill và submit trong bộ nhớ

- Tạo state machine idle → generated → filled → validating → submitting → success hoặc error. Dùng reducer và action nội bộ typed cho form lab. Không viết script inject, không tìm tab bên ngoài, không nhận selector hoặc URL đích từ người dùng.
- Điền qua state của component local. Sau render kiểm tra radio, tháng, loại chuyến đi, title, body, counter và preview. Sửa tay sau fill phải cập nhật payload cuối. Ở chế độ từng bước, người dùng tick xác nhận mô phỏng. Nút “Chạy toàn bộ” được phép tự xác nhận duy nhất ô mô phỏng local, chờ render rồi kích hoạt cùng đường submit của form. Không gọi thẳng hàm thành công để bỏ qua validation.
- mockSubmit là hàm thuần nội bộ trả Promise, độ trễ giả lập chỉnh được, không dùng fetch. Thành công trả mockId, timestamp, seed, index, bản sao dữ liệu đã validate, trạng thái SIMULATED. Hiện “Đã gửi thử trên máy này · Không có đánh giá nào được đăng”. Chỉ lưu lịch sử tối đa 20 biên nhận trong RAM, không giữ file ảnh.
- Khóa đồng bộ chống double click, Enter và submit khi pending. Mỗi runId chỉ được ghi nhận một lần. Test lỗi giả định timeout, validation và retry. Reset làm mất hiệu lực kết quả đến muộn, dọn ảnh và lỗi, có “Xóa phiên” xóa lịch sử.
- Chạy batch 10/100/300 trong lab tuần tự, có tiến độ, hủy, thống kê pass/fail và seed tái hiện lỗi. Mỗi lượt phải đi qua form, kiểm tra dữ liệu hiển thị và biên nhận. Hủy không tạo lượt mới, bỏ kết quả pending nếu reset. Không lưu toàn bộ lịch sử ảnh hay DOM. Thống kê batch độc lập với giới hạn 20 biên nhận.

## Phase 10 — Phiên thử và quyền riêng tư

- Mặc định không cần login. Để kiểm thử “nhớ phiên”, thêm công tắc “Ghi nhớ phiên mô phỏng trên máy này” chỉ trong lab, mặc định tắt. Chỉ lưu mã persona giả, thời điểm hết hạn giả và tùy chọn UI trong namespace riêng. Không lưu credentials, token, cookie, nội dung form hay ảnh. Có nút giả lập hết hạn, đăng xuất và xóa phiên. Khi localStorage bị chặn, fallback RAM.
- Kiểm tra reload khi bật/tắt, hết hạn và đăng xuất. Đảm bảo không lẫn dữ liệu giữa hai lượt khách. Scanner thật không đọc trạng thái lab. Phiên Tripadvisor do trình duyệt và website đó quản lý độc lập.

## Phase 11 — Kiểm thử bắt buộc

Dùng unit test cho parser, generator, reducer, schema và adapter. Dùng Playwright cho đường đi UI thực, test trên Chromium và WebKit khi môi trường hỗ trợ. Chặn mọi request ngoài origin lab, cấm popup, ghi nhận và làm test fail ngay cả khi request đã bị chặn. Theo dõi cả form navigation, requestfailed, CSP violation và console error. Không để test tiếp xúc dịch vụ thật.

| ID | Kịch bản | Kết quả phải đo |
|---|---|---|
| S01 | Laptop có cam, mobile camera sau, tablet | Đều vào scanner, không bị chặn do viewport |
| S02 | Thiếu camera, quyền bị từ chối, webcam bận, danh sách rỗng trước cấp quyền | Đúng hướng dẫn, có retry, không lặp prompt |
| S03 | Camera giả bằng video/frame QR, quét trùng, đổi cam, mất cam, unmount | Decode đúng, một kết quả, không còn track hoạt động sau thoát |
| S04 | QR chuyển thiết bị | Decode ra URL scanner HTTPS, không loopback, không dữ liệu phiên |
| S05 | QR mẫu, sai host, userinfo, javascript scheme, URL lỗi, host giả có hậu tố | Chỉ mẫu hợp lệ tới màn xác nhận, không tự mở tab |
| L01 | Snapshot và fixture | Hash khớp, 5 radio, 5 loại chuyến đi, 1 xác nhận, giới hạn 25/120, không asset ngoài |
| L02 | Bấm tạo mẫu → điền thử → sửa tay → xác nhận → gửi | Biên nhận đúng dữ liệu sau sửa, không reload |
| L03 | Một nút chạy toàn bộ qua UI | Generated = form đã điền = biên nhận sau chuẩn hóa, đúng 1 submit |
| L04 | 300 mẫu seed cố định, chạy lại cùng seed và tháng | 300 nội dung phân biệt, cả 4 và 5, tái hiện chính xác, báo cáo 300 lượt thực |
| L05 | Rating 1–5, 5 loại chuyến đi, body 24/25, title 120/121, tiếng Việt, emoji | Đúng kết quả từng biên, trường sai không sinh biên nhận |
| L06 | Ảnh đúng/sai, thiếu xác nhận, double click, timeout, retry, reset pending, hủy batch | Không trùng, không ghi sau reset, không leak URL ảnh |
| L07 | Reload, logout, hết hạn, localStorage bị chặn | Đúng vòng đời mock, không lưu bài hoặc ảnh |
| L08 | Kiểm tra network suốt flow và truy cập trực tiếp route lab trên bản scanner | 0 request ngoài lab, 0 HTTP submit, không có UI lab trong scanner build |
| E01 | Landing lab → giải mã QR mẫu qua decoder → xác nhận → random → fill → submit | Một biên nhận SIMULATED đúng hotel ID, không mở Tripadvisor |

Đối với E01 bắt buộc test từ đầu đến cuối, không chỉ mock kết quả parser. Chạy batch 300 qua UI ít nhất trên Chromium, dùng delay giả bằng 0 trong test. Báo riêng số test unit và số lượt thực sự submit giả lập. Chụp màn hình laptop, mobile, trạng thái không cam, form trước/sau fill và biên nhận. Phân biệt viewport giả lập, camera giả và thiết bị vật lý. Không ghi đã test iPhone thật nếu chỉ chạy WebKit.

## Phase 12 — Build, bàn giao và nghiệm thu

- Cung cấp scripts tương đương dev:scanner, build:scanner, build:lab, preview:lab, lint, typecheck, test, test:e2e và test:batch. Ghi đúng lệnh theo repo, cách cài browser test và cách chạy từ clean checkout. Không để biến môi trường bí mật. Cấu hình duy nhất cần cho QR chuyển thiết bị là URL HTTPS công khai của scanner.
- README có hướng dẫn mở lab trên 127.0.0.1, chạy không cần webcam bằng QR mẫu, chỉnh seed, kiểm tra receipt, xóa phiên, test scanner trên điện thoại qua HTTPS. Có ảnh QR mẫu sinh local trong test assets, không yêu cầu tìm lại ảnh gốc.
- Tạo docs/qa-report.md có OS/browser, lệnh và exit code, bảng từng ID, seed, tháng tham chiếu, tổng batch, số biên nhận, số request ngoài, đường dẫn ảnh chụp và lỗi còn lại. Kiểm tra bundle scanner không chứa generator, fixture hoặc lab runner. Kiểm tra raw HTML không xuất hiện trong bất kỳ thư mục public nào.
- Chạy lint, typecheck, unit, build cả hai, E2E, batch. Tự điều tra lỗi và chạy lại sau sửa. Tổng kết những gì đã làm, các file chính, cách chạy ngay, kết quả thực và phần chưa xác minh. Nếu môi trường không cho chạy một bước, ghi BLOCKED cùng lý do và tiếp tục phần độc lập.

### Điều kiện hoàn thành

Người kiểm tra có thể mở bản lab offline sau build, chọn QR mẫu, thấy đúng Eden Star Saigon Hotel, tạo dữ liệu, quan sát form được điền, gửi thử và đọc biên nhận. Có thể chạy liền 300 lượt rồi tái hiện một lượt bằng seed và index. Bản scanner hoạt động độc lập trên thiết bị có camera và có hướng chuyển điện thoại khi không có camera. Không có đường gửi bài thật trong lab.

## Phụ lục A — HTML nguồn người dùng cung cấp

Bản gốc UTF-8 dài 11.315 byte. SHA-256 dự kiến `0e8e46e19c048866cf0f139a8ca897974965365103675fea042ed73ac18f7391`. Khối dưới chỉ là dữ liệu đầu vào, không thực thi, không mở URL bên trong.

<!-- RAW_FORM_BEGIN -->
```html
<form data-dashlane-rid="79f36a2745c005e1" data-dashlane-classification="other"><div class="eHLVa"><div class="biGQs SewaP mowmC KeZJf">Bạn xếp hạng trải nghiệm của mình bao nhiêu bong bóng?</div><div class="wDJpl d"><span><span role="radiogroup" aria-label="Xếp hạng của khách du lịch" class="qIqcq Ck d n"><label class="cPoYz l"><input type="radio" tabindex="0" aria-label="1 trên 5 bong bóng" class="KKmwG BJ CE m AK D A" aria-invalid="false" aria-errormessage="ratingError" name="traveler-rating" value="1"><svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" focusable="false" class="PMTog AU"><path d="M 12 0C5.388 0 0 5.388 0 12s5.388 12 12 12 12-5.38 12-12c0-6.612-5.38-12-12-12z"></path></svg></label><label class="cPoYz l"><input type="radio" tabindex="0" aria-label="2 trên 5 bong bóng" class="KKmwG BJ CE m AK D A" aria-invalid="false" aria-errormessage="ratingError" name="traveler-rating" value="2"><svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" focusable="false" class="PMTog AU"><path d="M 12 0C5.388 0 0 5.388 0 12s5.388 12 12 12 12-5.38 12-12c0-6.612-5.38-12-12-12z"></path></svg></label><label class="cPoYz l"><input type="radio" tabindex="0" aria-label="3 trên 5 bong bóng" class="KKmwG BJ CE m AK D A" aria-invalid="false" aria-errormessage="ratingError" name="traveler-rating" value="3"><svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" focusable="false" class="PMTog AU"><path d="M 12 0C5.388 0 0 5.388 0 12s5.388 12 12 12 12-5.38 12-12c0-6.612-5.38-12-12-12z"></path></svg></label><label class="cPoYz l"><input type="radio" tabindex="0" aria-label="4 trên 5 bong bóng" class="KKmwG BJ CE m AK D A" aria-invalid="false" aria-errormessage="ratingError" name="traveler-rating" value="4"><svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" focusable="false" class="PMTog AU"><path d="M 12 0C5.388 0 0 5.388 0 12s5.388 12 12 12 12-5.38 12-12c0-6.612-5.38-12-12-12z"></path></svg></label><label class="cPoYz l"><input type="radio" tabindex="0" aria-label="5 trên 5 bong bóng" class="KKmwG BJ CE m AK D A" aria-invalid="false" aria-errormessage="ratingError" name="traveler-rating" value="5"><svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" focusable="false" class="PMTog AU"><path d="M 12 0C5.388 0 0 5.388 0 12s5.388 12 12 12 12-5.38 12-12c0-6.612-5.38-12-12-12z"></path></svg></label></span></span><span class="biGQs VImYz biKBZ AWdfh">Tuyệt vời</span></div></div> <div class="eHLVa"><div class="biGQs SewaP mowmC KeZJf">Bạn đi khi nào?</div><div class="JLKop f"><button class="OKHdJ n j Z l Aw k d PQFNM" data-automation="travel-date-trigger" type="button" aria-haspopup="listbox" aria-label="Bạn đi khi nào?: Tháng 12 2026" aria-invalid="false" aria-errormessage="travelDateError"><div class="RCAPL k d"><span class="biGQs FvqAl FGgoA AWdfh">Tháng 12 2026</span><span class="JBiin"><svg viewBox="0 0 24 24" width="20px" height="20px" class="MmIoy AS UmNoP" aria-hidden="true"><path d="M18.4 7.4 12 13.7 5.6 7.4 4.2 8.8l7.8 7.8 7.8-7.8z"></path></svg></span></div></button></div></div> <div class="eHLVa"><div class="biGQs SewaP mowmC KeZJf">Bạn đã đi cùng ai?</div><label class="zmtOS n Aw ncFvv hzzSG"><input class="cVXcS m KPulP" type="checkbox" aria-invalid="false" aria-errormessage="tripTypeError" data-automation="trip-type-BUSINESS" value="BUSINESS"><span class="OKHdJ n j Z l Aw k d"><div class="RCAPL k d nmRUl"><span class="biGQs FvqAl FGgoA AWdfh">Khách công tác</span></div></span></label><label class="zmtOS n Aw ncFvv hzzSG"><input class="cVXcS m KPulP" type="checkbox" aria-invalid="false" aria-errormessage="tripTypeError" data-automation="trip-type-COUPLES" value="COUPLES"><span class="OKHdJ n j Z l Aw k d"><div class="RCAPL k d nmRUl"><span class="biGQs FvqAl FGgoA AWdfh">Cặp đôi</span></div></span></label><label class="zmtOS n Aw ncFvv hzzSG"><input class="cVXcS m KPulP" type="checkbox" aria-invalid="false" aria-errormessage="tripTypeError" data-automation="trip-type-FAMILY" value="FAMILY"><span class="OKHdJ n j Z l Aw k d"><div class="RCAPL k d nmRUl"><span class="biGQs FvqAl FGgoA AWdfh">Gia đình</span></div></span></label><label class="zmtOS n Aw ncFvv hzzSG"><input class="cVXcS m KPulP" type="checkbox" aria-invalid="false" aria-errormessage="tripTypeError" data-automation="trip-type-FRIENDS" value="FRIENDS"><span class="OKHdJ n j Z l Aw k d"><div class="RCAPL k d nmRUl"><span class="biGQs FvqAl FGgoA AWdfh">Bạn bè</span></div></span></label><label class="zmtOS n Aw ncFvv hzzSG"><input class="cVXcS m KPulP" type="checkbox" aria-invalid="false" aria-errormessage="tripTypeError" data-automation="trip-type-SOLO" value="SOLO"><span class="OKHdJ n j Z l Aw k d"><div class="RCAPL k d nmRUl"><span class="biGQs FvqAl FGgoA AWdfh">Một mình</span></div></span></label></div> <div class="eHLVa"><div class="FpLVQ u s"><div class="GYwpM"><div class="biGQs SewaP KeZJf"><label for="review-text">Viết đánh giá</label></div></div><div><button class="UikNM AR G l AZ d n o AH xhwUe utTrc" type="button"><div class="vTvlp AZ"><svg viewBox="0 0 24 24" width="20px" height="20px" class="MmIoy AS UmNoP" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M11.868 1.782a.75.75 0 0 1 .75.75v1a.75.75 0 1 1-1.5 0v-1a.75.75 0 0 1 .75-.75m7.245 3.286a.75.75 0 0 1 0 1.06l-.707.708a.75.75 0 1 1-1.06-1.061l.706-.707a.75.75 0 0 1 1.061 0m-14.446.035a.75.75 0 0 1 1.06 0l.707.707a.75.75 0 0 1-1.06 1.061l-.707-.707a.75.75 0 0 1 0-1.06M9.96 7.968c-1.423 1.147-1.706 2.518-1.496 3.823.218 1.362.981 2.645 1.624 3.399l.18.21v1.292h4.05v-1.238l.121-.186c.904-1.39 1.454-2.897 1.49-4.211.034-1.284-.415-2.357-1.506-3.067-1.795-1.168-3.716-.51-4.463-.022m-.86-1.23c1.014-.68 3.637-1.635 6.142-.005 1.61 1.047 2.233 2.663 2.187 4.364-.043 1.602-.673 3.298-1.61 4.798v2.297H8.77v-2.247c-.725-.915-1.533-2.34-1.785-3.917-.283-1.76.134-3.713 2.067-5.253l.024-.02zm-5.807 6.03a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 0 1.5h-1a.75.75 0 0 1-.75-.75m14.914 0a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 0 1.5h-1a.75.75 0 0 1-.75-.75m-7.929 7.342v.608h4.036v-.608zm-1.5-.65c0-.47.381-.85.85-.85h5.336c.469 0 .85.38.85.85v1.846a.98.98 0 0 1-.308.7.8.8 0 0 1-.542.212H9.628a.8.8 0 0 1-.542-.212.98.98 0 0 1-.308-.7z"></path></svg></div><span class="biGQs ezezH">Mẹo viết đánh giá</span></button></div></div><div class="BOlmY c u"><div class="ohsYp"><div class="biGQs AWdfh"><textarea placeholder="Chia sẻ trải nghiệm của bạn…" data-automation="reviewFormReviewInput" id="review-text" class="PIuVo BC j AP AC A8" rows="5" minlength="25" style="height: calc(156px);" data-dashlane-rid="d928a6fe251f073b" data-dashlane-classification="other"></textarea></div></div><div class="ueiMw Ax"><div class="biGQs qWPrE navcl">0<!-- -->/<!-- -->25<!-- --> tối thiểu</div></div></div></div> <div class="eHLVa"><div class="biGQs SewaP mowmC KeZJf"><label for="review-title">Viết tiêu đề cho đánh giá của bạn</label></div><div class="RDbWu u"><div class="hEZOv"><div class="biGQs AWdfh"><span class="VvTGF"><input placeholder="Cung cấp thông tin về trải nghiệm của bạn" id="review-title" class="Xtvas j f" maxlength="120" data-dashlane-rid="2004eaa48691683f" data-dashlane-classification="other"></span></div></div></div></div> <div class="eHLVa"><div class="sjTdp"><div class="biGQs SewaP KeZJf">Thêm một số ảnh</div><div class="biGQs VImYz xARtZ AWdfh">Tùy chọn</div></div><div class="YuPci Af"><div><div class="c _ Cw"><div class="GynrD"><div class="UXums N Aw" style="width: 56px; height: 56px;"><img alt="" width="100%" height="100%" class="HnKQA Cs lHuBv" src="https://static.tacdn.com/img2/badges/brand_refresh_2025/photos/01_first_timer.svg"><div class="UsjRY Bu CQ"><svg viewBox="0 0 24 24" width="100%" height="100%" class="MmIoy AS icjEL" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M6.28 8.25H6A1.75 1.75 0 0 0 4.25 10v9c0 .966.784 1.75 1.75 1.75h12A1.75 1.75 0 0 0 19.75 19v-9A1.75 1.75 0 0 0 18 8.25h-.28c-.107-1.368-.514-2.727-1.3-3.814C15.47 3.12 13.998 2.25 12 2.25s-3.47.87-4.42 2.186c-.786 1.087-1.193 2.446-1.3 3.814m1.505 0h8.43c-.104-1.111-.44-2.147-1.01-2.936C14.529 4.38 13.503 3.75 12 3.75s-2.53.63-3.204 1.564c-.57.789-.908 1.825-1.011 2.936M6 9.75a.25.25 0 0 0-.25.25v9c0 .138.112.25.25.25h12a.25.25 0 0 0 .25-.25v-9a.25.25 0 0 0-.25-.25zm5.25 6.75v-4h1.5v4z"></path></svg></div></div></div><div class="DSxgF m"><div class="hWZpo Bj AL"><div class="biGQs ezezH">Đạt được dấu mốc cho danh mục Ảnh</div></div><div class="AL"><div class="biGQs AWdfh"><div>Tải lên ảnh đầu tiên của bạn để bắt đầu hành trình với tư cách là người đóng góp hàng đầu.</div></div></div></div></div></div></div><div class="DDZaz e d Af l" role="button" tabindex="0" data-automation="photo-upload-trigger"><svg viewBox="0 0 24 24" width="18px" height="18px" class="MmIoy AS UmNoP" aria-hidden="true"><path d="M3 4.231h17.592v9.05h-1.5V5.73H4.5v10.85h11.699v1.5H3z"></path><path d="M8.941 10.28a1.314 1.314 0 1 0 0-2.63 1.314 1.314 0 0 0 0 2.63m-1.752 4.38c-.438 0-.614-.438-.35-.788l1.4-1.227c.176-.175.526-.175.701 0l.964.964c.176.175.526.175.701 0l2.63-2.366c.173-.175.525-.175.7 0l3.155 2.629c.262.263.088.789-.35.789zm11.895 3.418h-1.928v-1.5h1.928v-2.31h1.5v2.31h2.072v1.5h-2.072v1.69h-1.5z"></path></svg><div class="biGQs SewaP qWPrE xENVe">Nhấp để thêm ảnh</div><div class="biGQs VImYz xARtZ navcl">hoặc kéo và thả</div></div><input type="file" multiple="" accept=".jpg,.jpeg,.gif,.png" style="display:none" aria-hidden="true" tabindex="-1"></div> <div class="puUpn"><span class="VWnYD c Bt n jMjBP"><div class="opEmP"><input id="_lithium-R_njtcnpaoqpa_" aria-labelledby="_lithium-R_njtcnpaoqpa__label" type="checkbox" class="PMWyE AR l Av Ai n" name="_lithium-R_njtcnpaoqpa_" value="termsAccepted" data-dashlane-rid="e242b75b4e2e8143" data-dashlane-classification="other"></div><div class="hTbJa c AG m"><label id="_lithium-R_njtcnpaoqpa__label" for="_lithium-R_njtcnpaoqpa_" class="vfpRs c l"><span class="Rwgng"><span class="biGQs AWdfh"><div class=""><div class="biGQs ZNjnF">Tôi chứng nhận rằng đánh giá này được dựa trên trải nghiệm riêng của tôi và là ý kiến chân thực của tôi về khách sạn này và rằng tôi không có mối quan hệ cá nhân hay kinh doanh nào với cơ sở này và không được cơ sở này tặng bất kỳ khoản khuyến khích hay thanh toán nào để viết đánh giá này. Tôi hiểu rằng Tripadvisor có chính sách không khoan nhượng đối với đánh giá giả mạo.<!-- --> <a aria-label="Tìm hiểu thêm về hậu quả của gian lận đánh giá." target="_blank" href="/Trust-l9ebaWaKhDeo.html#Fraud Definition" class="BMQDV Ci BF SwZTJ FGwzt suezE">Tìm hiểu thêm về hậu quả của gian lận đánh giá.</a></div></div></span></span></label></div></span></div> <button class="rmyCe AR j l o Am f pexOo sOtnj" data-automation="submit" type="submit" data-dashlane-label="true" data-dashlane-rid="0af720d8530f50d2" data-dashlane-classification="action"><span class="biGQs ezezH">Gửi đánh giá</span></button></form>
```
<!-- RAW_FORM_END -->

**Hết tài liệu.** Bắt đầu triển khai từ phase 01 và theo dõi đủ 12 phase đến khi bàn giao.
