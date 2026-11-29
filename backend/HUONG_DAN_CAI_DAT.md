# Hướng dẫn cài đặt Google Sheets + Drive & Bản tin Săn ĐRL 20h00 hằng ngày

---

## Phần 1: Kết nối Google Sheets + Google Drive (5 phút)

1. Mở [Google Sheets](https://sheets.new) bằng tài khoản Google của bạn, đặt tên file là `Quản lý ĐRL UMP - 511246405`.
2. Trên thanh menu, chọn **Tiện ích mở rộng (Extensions)** → **Apps Script**.
3. Xóa code mặc định trong file `Code.gs`, copy toàn bộ nội dung file [Code.gs](./Code.gs) dán vào.
4. *(Tùy chọn)* Sửa `PIN_SECRET` nếu muốn đổi mã PIN (mặc định `511246405`).
5. Bấm **Lưu (Cmd/Ctrl + S)** → **Triển khai (Deploy)** → **Tạo bản triển khai mới (New deployment)** → chọn loại **Ứng dụng web (Web app)**:
   - **Thực thi với tư cách**: `Tôi (Me)`
   - **Ai có quyền truy cập**: `Bất kỳ ai (Anyone)`
6. Bấm **Triển khai** → **Ủy quyền truy cập** (cho phép quyền Sheets, Drive và gửi Email Gmail cho chính bạn) → copy đường dẫn **URL Web App** (kết thúc bằng `/exec`).
7. Mở ứng dụng web **Săn & QL ĐRL UMP** → tab **☁️ Xuất & Sync** → dán URL `/exec` + PIN `511246405` → bấm **💾 Lưu cấu hình** → bấm **⬆️ Đẩy lên Sheet**.

---

## Phần 2: Bật chế độ tự động săn bài Facebook & gửi 1 Email tổng hợp lúc 20h00 (3 phút)

Hệ thống dùng **GitHub Actions** (miễn phí 100%) + **Apify Free Tier** ($5 miễn phí mỗi tháng, đủ quét ~10–15 Fanpage mỗi tối mà **không cần đăng nhập nick Facebook cá nhân**).

1. **Lấy `APIFY_TOKEN` miễn phí:**
   - Đăng ký/đăng nhập miễn phí tại [console.apify.com](https://console.apify.com/) (bằng tài khoản Google hoặc GitHub).
   - Vào **Settings → API & Integrations** → copy **Personal API token**.
2. **Thêm 3 Secrets vào repo GitHub của bạn:**
   - Mở https://github.com/quanvo06/Qu-n-l-RL-UMP/settings/secrets/actions
   - Bấm **New repository secret** tạo lần lượt 3 biến:
     - `APPS_SCRIPT_URL`: dán URL `/exec` ở Phần 1
     - `APPS_SCRIPT_PIN`: `511246405` (hoặc PIN bạn đã đặt)
     - `APIFY_TOKEN`: dán token Apify vừa copy
3. **Chạy thử ngay lần đầu:**
   - Mở tab **Actions** trên GitHub → chọn **Daily UMP DRL Digest (20:00 VN)** → bấm **Run workflow**.
   - Từ đó trở đi, đúng **20h00 mỗi tối** hệ thống tự quét các Fanpage mới, lọc bài ĐRL theo trần điểm QĐ 1714, lưu vào tab **`Inbox`** và gửi **1 Email tổng hợp** duy nhất kèm nút bấm **➕ Lưu vào App ĐRL**.

---

## Phần 3: Thêm/bớt Fanpage Facebook bất cứ lúc nào (không cần sửa code!)

- Lần đầu chạy, script tự tạo sẵn tab **`Sources`** trong Google Sheet với 3 Fanpage mặc định:
  1. `https://www.facebook.com/TuoiTreTruongDuoc`
  2. `https://www.facebook.com/TuoitreYDuoc`
  3. `https://www.facebook.com/PIRC.uphcm`
- Khi bạn nhớ ra thêm Fanpage CLB/Khoa/Đội nhóm nào mới, chỉ cần **thêm 1 dòng vào tab `Sources`** trong Google Sheet (`name`, `url`, `facebook`, `TRUE`) là 20h00 tối hôm đó hệ thống tự quét luôn!
