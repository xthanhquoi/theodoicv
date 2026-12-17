# Theo dõi công việc · Ban Xây dựng Đảng xã Thạnh Quới (v16)

Ứng dụng web nội bộ: tiếp nhận, phân công, báo tiến độ, ghi kết quả và báo cáo công việc. Chạy trên GitHub Pages, dữ liệu và tài khoản trên Firebase (dự án `theodoicv-thanhquoi`, tài khoản quản lý riêng, không dùng chung với trang theo dõi chỉ tiêu nghị quyết). Chỉ tài khoản nội bộ đang hoạt động mới xem được dữ liệu.

**Nơi lưu dữ liệu duy nhất là Firebase.** Bản offline (máy chủ Node, SQLite) chỉ giữ để tra cứu dữ liệu cũ; không nhập song song hai nơi.

## Phiên bản 16.5 (17/12/2026)

- **Thời gian từng công đoạn tính riêng, không cộng dồn**, kèm tổng thời gian từ lúc giao việc trong ngoặc, ví dụ "6 giờ (tổng 1 ngày 7 giờ)". Người phối hợp tính từ lúc được giao đến khi hoàn thành phần phối hợp; người chủ trì tính từ lúc phần phối hợp cuối cùng hoàn thành (không có phối hợp thì từ lúc giao) đến khi báo hoàn thành; Văn thư tính từ lúc chủ trì báo hoàn thành đến khi duyệt, ghi văn bản. Bảng "Công đoạn và thời gian thực hiện" xếp theo trình tự giao việc → phối hợp → chủ trì → Văn thư, cột "Bắt đầu" ghi mốc bắt đầu của từng công đoạn.
- Cách tính mới áp dụng cho dòng "Chủ trì: …" ở danh sách và trang Báo cáo, bảng "Khối lượng theo người chủ trì", Việc của tôi, báo cáo Word (mục Thời gian thực hiện, Phụ lục), Excel (thêm cột "Tổng từ khi giao (giờ)" và số bình quân tổng) và CSV (thêm cột tổng).
- **Biểu tượng đúng mẫu búa liềm chuẩn**: biểu tượng tab là ô vuông đỏ, búa liềm vàng chính giữa, giữ đúng tỷ lệ (trước đây là ảnh cờ chữ nhật bị trình duyệt ép vào ô vuông nên búa liềm méo). Cờ Đảng ở thanh đầu trang và ảnh chia sẻ vẽ lại để tâm búa liềm trùng tâm cờ. Hình vẽ từ đường bao mẫu chuẩn của đơn vị, không vẽ tay.
- Quy tắc Firestore không đổi (vẫn v15.7).

## Phiên bản 16.4 (14/12/2026)

- **Bỏ bước "Nhận việc".** Được Trưởng ban giao là thực hiện: người chủ trì báo tiến độ, báo hoàn thành; người phối hợp bấm "Hoàn thành phần phối hợp" ngay, không phải nhận việc trước. Thời gian thực hiện tính từ lúc giao đến khi bấm hoàn thành (từ 16.5: tính riêng từng công đoạn). Việc mới giao có nhãn "Mới giao" và báo ở chuông tới khi người được giao mở xem. Báo cáo Word, Excel, CSV bỏ các cột, dòng "nhận việc sau … giờ". Lịch sử các lần đã bấm Nhận việc trước đây vẫn giữ.
- **Việc của tôi: bảng "Việc cần chú ý"** thay dải 6 thẻ hẹp. Bảng rộng, cuộn trong vùng khi nhiều việc; chân bảng có bộ lọc gọn theo nhóm (Quá hạn, Đến hạn hôm nay, Trả bổ sung, Phối hợp chờ duyệt, Sắp đến hạn, Mới giao, kèm số việc) và ô tìm theo tên, mã việc, người chủ trì (gõ không dấu được). Lọc ngay tại chỗ, không tải lại trang.
- Quy tắc Firestore không đổi (vẫn v15.7): quy tắc đã cho báo hoàn thành mà không cần nhận việc trước.

## Phiên bản 16.3 (14/12/2026)

- **Thanh đầu trang luôn hiện đủ các tab.** Tài khoản có nhiều tab (Trưởng ban, Văn thư 7 tab; Quản trị 8 tab) không còn bị khuất "Danh mục 342", "Quản trị". Trang đo chỗ trống thật và tự thu gọn từng bước; màn hẹp thì thanh tab xuống hàng riêng. Trên điện thoại thanh tab cuộn ngang, tab đang mở luôn nằm trong tầm nhìn.
- **Ô tài khoản gọn**: chỉ hiện 2 chữ cuối của tên và chức vụ ngắn (Trưởng ban, Phó Trưởng ban, Công chức). Họ tên, chức danh đầy đủ hiện khi rê chuột vào ô, ở trang Hồ sơ, danh sách tài khoản và báo cáo.

## Phiên bản 16.2 (14/12/2026)

- Tranh minh họa ở khung Góc điều hành (Bảng phân công) đứng yên một chỗ bên phải khi chuyển động, không còn hiện ở giữa rồi nhảy sang phải.
- Trang Lịch: cụm nút Tháng trước, Tháng này, Tháng sau nhỏ hơn 20% và nằm bên trái tranh, không đè lên tranh; trên điện thoại ba nút nằm gọn một hàng.

## Phiên bản 16.1 (14/12/2026)

- **Đặt lại mật khẩu mặc định** (trang Quản trị, mở tên người dùng trong danh sách tài khoản): tài khoản được chọn về mật khẩu mặc định, bị đăng xuất ở mọi máy và phải đặt mật khẩu riêng ngay khi đăng nhập lại. Lần đặt lại ghi vào Nhật ký cập nhật. Không đặt lại được mật khẩu của chính mình (đổi ở trang Hồ sơ) và của tài khoản đang khóa.
- Việc đổi mật khẩu của người khác do một máy chủ nhỏ trên Google Apps Script của chủ dự án Firebase thực hiện (địa chỉ ở `firebase-config.mjs`). Máy chủ tự kiểm tra lại quyền Quản trị của người gọi trước khi làm.
- Biểu mẫu báo lỗi ngay tại chỗ vừa bấm; lý do bị đăng xuất luôn hiện đúng ở màn đăng nhập.

## Phiên bản 16.0 (13/12/2026)

- **Độ mật văn bản đến**: khi tiếp nhận, Văn thư chọn độ mật. Văn bản Mật, Tối mật, Tuyệt mật không nhập trích yếu, căn cứ; hệ thống chỉ lưu số đến trong sổ văn bản mật, người chủ trì, thời hạn, tiến độ. Việc mật không có ô ghi chú, tóm tắt, sản phẩm, liên kết; nội dung quản lý trên hồ sơ giấy tại Văn thư. Việc mật nhận biết qua tiêu đề bắt đầu bằng `[MẬT]`, quy tắc Firestore không đổi.
- **Kỳ Quý** trên Bảng phân công và trang **Nhiệm vụ quý** (`#/quy`): danh sách nhiệm vụ trong quý nhóm theo danh mục sản phẩm 342 (việc có hạn hoặc ngày giao trong quý, việc chuyển tiếp, hồ sơ chờ giao), giờ định mức, khối lượng theo người chủ trì; xuất Word (thể thức văn bản của Đảng, khổ ngang), Excel một trang tính, in. Lập và gửi trong tuần thứ hai của tháng đầu quý.
- **Nhắc sao lưu** ở trang Quản trị: ghi lần sao lưu gần nhất trên máy quản trị, nhắc khi quá 7 ngày.
- **Giao diện**: thanh đầu trang gọn, tiêu đề trang trên nền sáng, thẻ số liệu, bảng, nhãn trạng thái, nút thống nhất; điện thoại có menu cuộn ngang.
- Tệp Word, Excel xuất ra không còn mục thư mục trong tệp nén (mở được qua dịch vụ đồng soạn thảo trên mây).

## Tệp

| Tệp | Vai trò |
|---|---|
| `index.html` | Trang chính |
| `cloud-app.mjs` | Kết nối Firebase, phân quyền, xử lý thao tác |
| `view.mjs`, `personal.mjs` | Giao diện các trang, Việc của tôi, báo cáo cá nhân |
| `workflow.mjs`, `model.mjs` | Quy trình nghiệp vụ, tính trạng thái và hạn |
| `ra-soat.mjs` | Rà soát dữ liệu (trang Quản trị) |
| `office.mjs`, `zip.mjs` | Xuất Word, Excel, CSV (`zip.mjs` là JSZip 3.10.1, giấy phép ở `JSZIP-LICENSE.md`) |
| `style.css`, `icons.mjs`, `motion.mjs` | Giao diện, biểu tượng, chuyển động |
| `firebase-config.mjs` | Cấu hình web của dự án Firebase và địa chỉ máy chủ đặt lại mật khẩu (mã định danh công khai, không phải mật khẩu) |
| `catalog.json` | Danh mục 108 sản phẩm (mã, phút định mức, căn cứ) và 25 nội dung giờ bổ sung |
| `bieu-trung.svg`, `bieu-trung-32.png` | Biểu tượng tab trình duyệt (búa liềm vàng trên ô vuông đỏ, vẽ từ mẫu chuẩn) |
| `co-dang.png` | Cờ Đảng ở thanh đầu trang (900×600, tâm búa liềm trùng tâm cờ) |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | Cài lên màn hình điện thoại |
| `anh-chia-se.jpg` | Ảnh xem trước khi gửi liên kết qua Zalo, Facebook |
| `bo-cong-viec.svg` | Tranh màn đăng nhập và "Góc điều hành" |
| `anh-viec-cua-toi.webp`, `anh-lich.webp`, `anh-bao-cao.webp`, `anh-bao-mat.webp`, `anh-ra-soat.webp`, `anh-trong.webp` | Tranh minh họa đầu trang Việc của tôi, Lịch, Báo cáo, Hồ sơ, Quản trị và khung "không có mục nào" (WebP 480 px, nền trong suốt) |

## Bảo mật

An toàn của dữ liệu nằm ở **quy tắc Firestore** (đăng trong Firebase Console), không nằm ở mã trang. Các bản 16.0 đến 16.5 dùng nguyên quy tắc v15.7 (không phải đăng lại quy tắc).

Mật khẩu mặc định cài trong thuộc tính tập lệnh của máy chủ Apps Script, không ghi trong mã trang và kho này. Sau khi đặt lại, báo trực tiếp cho người dùng và nhắc đổi ngay: trước khi đổi, ai biết mật khẩu mặc định cũng vào được tài khoản đó.

Không đưa lên kho: mật khẩu mặc định, phiếu mật khẩu, tệp JSON sao lưu dữ liệu, tệp thử nghiệm (`thu-nghiem.html`), khóa dịch vụ Firebase.

Không nhập nội dung văn bản có độ mật lên hệ thống (Luật Bảo vệ bí mật nhà nước 2025): chọn độ mật khi tiếp nhận.
