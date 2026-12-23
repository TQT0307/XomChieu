# Phát hành Vovinam Xóm Chiếu

Nguồn đang duy trì là nhánh [main](https://github.com/TQT0307/XomChieu/tree/main). Dự án [vvnxomchieu](https://vercel.com/tqt0307s-projects/vvnxomchieu) dùng thư mục gốc. Các thư mục release, stage và backup chứa phiên bản cũ. Không dùng chúng làm nguồn phát hành.

## Trước khi cập nhật

1. Kiểm tra `git status` và `git fetch origin`. Nếu nhánh hiện tại thiếu thay đổi từ `origin/main`, đối chiếu và hợp nhất trước khi phát hành. Không ép ghi đè lịch sử.
2. Kiểm tra danh sách tệp thay đổi. Giữ dữ liệu, mật khẩu, khóa tài khoản dịch vụ, thư mục .vercel và các tệp .env thật ngoài Git.
3. Dùng Node.js 24 và chạy `npm run verify`. Kiểm tra cả máy tính và điện thoại, gồm cờ VI/EN, menu, đóng form tên, điều hướng, nội dung và các thao tác bị ảnh hưởng. Tránh tạo dữ liệu thử trên hệ thống thật.

## Đưa bản đã kiểm tra lên tên miền

1. Đẩy thay đổi lên GitHub. Vercel tạo bản chờ từ main. Giữ tắt **Auto-assign Custom Production Domains**. Bản có trạng thái Ready chưa chắc đang phục vụ tên miền thật.
2. Kiểm tra mã commit của bản chờ khớp đầu nhánh main, kết quả kiểm thử, giao diện và API. Bản chờ Production dùng dữ liệu thật. Lưu mã bản phát hành đang phục vụ tên miền để có thể quay lại.
3. Chỉ chọn **Promote** cho đúng bản đã kiểm tra. Kiểm tra lại vovinamxomchieu.com, chuyển hướng www, giao diện và dữ liệu. Nếu gặp lỗi, dùng **Instant Rollback** về bản chạy tốt rồi sửa trên main.

Lệnh `npm run deploy:production` dành cho trường hợp cần tạo bản chờ thủ công. Lệnh dùng `--skip-domain` và không thay thế bước đưa mã lên GitHub. Không dùng lệnh phát hành trực tiếp để bỏ qua bước kiểm tra.

Mốc lưu mã GitHub trước lần đồng bộ này là `archive/pre-live-sync-b84b771`. Các khác biệt về trình phát video, tải clip và giao diện quản trị của bản đó vẫn có thể tra cứu tại mốc này. Mốc Git không thay thế bản sao lưu dữ liệu Firebase.
