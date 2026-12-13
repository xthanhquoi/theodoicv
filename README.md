# Theo dõi công việc · Ban Xây dựng Đảng xã Thạnh Quới (v16)

Ứng dụng web nội bộ: tiếp nhận, phân công, báo tiến độ, ghi kết quả và báo cáo công việc. Chạy trên GitHub Pages, dữ liệu và tài khoản trên Firebase (dự án `theodoicv-thanhquoi`, tài khoản quản lý riêng, không dùng chung với trang theo dõi chỉ tiêu nghị quyết). Chỉ tài khoản nội bộ đang hoạt động mới xem được dữ liệu.

**Nơi lưu dữ liệu duy nhất là Firebase.** Bản offline (máy chủ Node, SQLite) chỉ giữ để tra cứu dữ liệu cũ; không nhập song song hai nơi.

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
| `firebase-config.mjs` | Cấu hình web của dự án Firebase (mã định danh công khai, không phải mật khẩu) |
| `catalog.json` | Danh mục 108 sản phẩm (mã, phút định mức, căn cứ) và 25 nội dung giờ bổ sung |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | Cài lên màn hình điện thoại |
| `anh-chia-se.jpg` | Ảnh xem trước khi gửi liên kết qua Zalo, Facebook |
| `bo-cong-viec.svg` | Tranh màn đăng nhập và "Góc điều hành" |
| `anh-viec-cua-toi.webp`, `anh-lich.webp`, `anh-bao-cao.webp`, `anh-bao-mat.webp`, `anh-ra-soat.webp`, `anh-trong.webp` | Tranh minh họa đầu trang Việc của tôi, Lịch, Báo cáo, Hồ sơ, Quản trị và khung "không có mục nào" (WebP 480 px, nền trong suốt) |

## Bảo mật

An toàn của dữ liệu nằm ở **quy tắc Firestore** (đăng trong Firebase Console), không nằm ở mã trang. Bản 16.0 dùng nguyên quy tắc v15.7 (không phải đăng lại quy tắc).

Không đưa lên kho: phiếu mật khẩu, tệp JSON sao lưu dữ liệu, tệp thử nghiệm (`thu-nghiem.html`), khóa dịch vụ Firebase.

Không nhập nội dung văn bản có độ mật lên hệ thống (Luật Bảo vệ bí mật nhà nước 2025): chọn độ mật khi tiếp nhận.
