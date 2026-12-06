# Theo dõi công việc · Ban Xây dựng Đảng xã Thạnh Quới (v15)

Ứng dụng web nội bộ: tiếp nhận, phân công, báo tiến độ, ghi kết quả và báo cáo công việc. Chạy trên GitHub Pages, dữ liệu và tài khoản trên Firebase (dự án `theodoicv-thanhquoi`). Chỉ tài khoản nội bộ đang hoạt động mới xem được dữ liệu.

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

An toàn của dữ liệu nằm ở **quy tắc Firestore** (đăng trong Firebase Console), không nằm ở mã trang. Đăng quy tắc v15 trước khi đăng mã v15.

Không đưa lên kho: phiếu mật khẩu, tệp JSON sao lưu dữ liệu, tệp thử nghiệm (`thu-nghiem.html`), khóa dịch vụ Firebase.
