# Hướng dẫn kết nối Google Sheets + Google Drive (5 phút)

Mục đích: Lưu toàn bộ hoạt động ĐRL vào **Google Sheets** cá nhân của bạn và lưu ảnh minh chứng vào thư mục **Google Drive** `DRL_UMP_MinhChung`, để bạn có thể mở trên **iPhone, Android, iPad, Mac** mà dữ liệu luôn đồng bộ.

---

## Bước 1: Tạo Google Sheet & dán mã Apps Script
1. Mở [Google Sheets](https://sheets.new) bằng tài khoản Google của bạn, đặt tên file là `Quản lý ĐRL UMP - 511246405`.
2. Trên thanh menu, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa code mặc định trong file `Code.gs`, copy toàn bộ nội dung file [Code.gs](./Code.gs) dán vào.
4. *(Tùy chọn)* Ở dòng `const PIN_SECRET = '511246405';`, bạn có thể giữ nguyên MSSV hoặc đổi sang mã PIN riêng của bạn.
5. Bấm **Lưu (Ctrl/Cmd + S)**.

## Bước 2: Triển khai thành Web App
1. Bấm nút **Triển khai (Deploy)** màu xanh ở góc trên bên phải → **Tạo bản triển khai mới (New deployment)**.
2. Ở biểu tượng bánh răng (**Chọn loại**), chọn **Ứng dụng web (Web app)**.
3. Điền thông tin:
   - **Mô tả**: `DRL UMP Sync v1`
   - **Thực thi với tư cách (Execute as)**: `Tôi (Me)`
   - **Ai có quyền truy cập (Who has access)**: `Bất kỳ ai (Anyone)` *(yên tâm vì mọi request đều bị chặn bởi `PIN_SECRET` của bạn)*
4. Bấm **Triển khai (Deploy)** → **Ủy quyền truy cập (Authorize access)** → Chọn tài khoản Google → bấm **Nâng cao (Advanced)** → **Đi tới ... (không an toàn)** → **Cho phép (Allow)**.
5. Copy đường dẫn **Ứng dụng web (URL)** kết thúc bằng `/exec`.

## Bước 3: Dán URL vào ứng dụng ĐRL trên điện thoại
1. Mở app **Săn & Quản lý ĐRL UMP**, chọn tab **☁️ Xuất & Sync**.
2. Dán URL `/exec` vào ô **URL Web App**, nhập mã PIN (mặc định `511246405`), bấm **💾 Lưu cấu hình**.
3. Lần đầu trên máy tính/điện thoại chính đang có sẵn 29 hoạt động HK1: bấm **⬆️ Đẩy lên Sheet** để đẩy toàn bộ dữ liệu lên Google Sheets.
4. Trên thiết bị mới (VD: điện thoại khác): nhập URL + PIN tương tự rồi bấm **⬇️ Kéo từ Sheet** là toàn bộ hoạt động hiện ra ngay!
