import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  classifyDrlPost,
  isDrlRelevantPost,
  detectUrgency,
  processPostsForDigest
} from '../hunter/filter_and_score.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/seed_26_27_hk1.json'), 'utf8'));

// =========================================================================
// 1. REAL TRAPS FROM TUỔI TRẺ Y DƯỢC & TRƯỜNG DƯỢC (MUST ALL BE REJECTED)
// =========================================================================
const trapRecapBlouse = `🌷[RECAP LỄ TRAO GIẢI CUỘC THI VIẾT "NGƯỜI ĐƯA ĐÒ MẶC ÁO BLOUSE"]🌷
Nhân dịp kỷ niệm Ngày Nhà giáo Việt Nam 20/11, cuộc thi viết đã khép lại thành công.
Nếu có bất kỳ thắc mắc nào, vui lòng liên hệ qua Fanpage Tuổi trẻ Trường Dược.`;
assert.equal(isDrlRelevantPost(trapRecapBlouse), false, 'Bài [RECAP...] phải bị loại');

const trapRecapSpeaking = `[THE CULTURAL AMBASSADOR PUBLIC SPEAKING CONTEST 2026] – RECAP CUỘC THI
Hãy cùng chờ đón CLB Ngoại Ngữ Khoa YHCT chúng mình ở các chương trình thú vị tiếp theo nhé!`;
assert.equal(isDrlRelevantPost(trapRecapSpeaking), false, 'Bài – RECAP CUỘC THI phải bị loại');

const trapPostEventList = `⚓ LAFES 2026 | CÔNG BỐ DANH SÁCH THAM GIA MINIGAME "UNITED BY LANGUAGE" 🌊
Chương trình đã chính thức khép lại! Ban Tổ chức xin gửi đến các bạn danh sách sinh viên tham gia Minigame.
Quyền lợi: Tham gia và trả lời đúng câu hỏi sẽ được công nhận điểm rèn luyện mục Văn hóa cấp Đại học.
Danh sách tham gia: https://tinyurl.vn/WdPr`;
assert.equal(isDrlRelevantPost(trapPostEventList), false, 'Bài CÔNG BỐ DANH SÁCH hậu sự kiện kèm tinyurl + ĐRL phải bị loại');

const trapVinhDanh = `[VINH DANH SINH VIÊN 5 TỐT CẤP THÀNH PHỐ NĂM HỌC 2025 - 2026]
Đây là kết quả của một hành trình rèn luyện toàn diện đầy tự hào của sinh viên Đại học Y Dược TP.HCM.`;
assert.equal(isDrlRelevantPost(trapVinhDanh), false, 'Bài Vinh danh SV5T phải bị loại');

const trapPinnedPortal = `📢 RA MẮT HỆ THỐNG QUẢN LÝ HOẠT ĐỘNG ĐOÀN - HỘI
🌐 TRẢI NGHIỆM HỆ THỐNG NGAY: 🔗 https://quanlyhoatdong-ump.vercel.app/`;
assert.equal(isDrlRelevantPost(trapPinnedPortal), false, 'Bài giới thiệu cổng quanlyhoatdong-ump không phải mở đơn đăng ký');

const trapTeaser = `🔥 COMING SOON: HỘI THẢO KHOA HỌC TRƯỜNG DƯỢC 2027 🔥
Cùng đón chờ những thông tin thú vị sắp được hé lộ trong thời gian tới nhé!`;
assert.equal(isDrlRelevantPost(trapTeaser), false, 'Bài teaser chưa mở đơn phải bị loại');

const trapAd = `🎉 FLASH SALE GIẢM GIÁ 50% VOUCHER CÀ PHÊ CHO SINH VIÊN DƯỢC! Ghé quán ngay hôm nay.`;
assert.equal(isDrlRelevantPost(trapAd), false, 'Bài quảng cáo phải bị loại');

// =========================================================================
// 2. ALL 6 REAL REGISTRATION POSTS FROM TUỔI TRẺ Y DƯỢC (MUST ALL PASS!)
// =========================================================================
const realHoiNghiTongKet = `📢 HỘI NGHỊ TỔNG KẾT CÔNG TÁC ĐOÀN VÀ PHONG TRÀO THANH NIÊN ĐẠI HỌC Y DƯỢC TP. HỒ CHÍ MINH NĂM HỌC 2025 – 2026
Một năm học với nhiều hoạt động đã khép lại. Đây là thời điểm để cùng nhìn lại chặng đường đã qua.
Đoàn Đại học Y Dược TP. Hồ Chí Minh trân trọng thông báo mở đơn đăng ký tham dự Hội nghị Tổng kết.
✅ Được công nhận điểm rèn luyện mục Huy động lực lượng.
👉 ĐĂNG KÝ THAM DỰ NGAY TẠI: https://dangkyhoatdongump.vercel.app/?event=HNTongketDoan`;
const clsTongKet = classifyDrlPost(realHoiNghiTongKet);
assert.equal(clsTongKet.isActionable, true, 'Hội nghị Tổng kết có mở đơn + dangkyhoatdongump phải ĐƯỢC GIỮ');
assert.equal(clsTongKet.detectedRegUrl, 'https://dangkyhoatdongump.vercel.app/?event=HNTongketDoan');

const realLeTonVinh = `🌟 LỄ TÔN VINH THANH NIÊN LÀM SÁNG TẠO NỘI DUNG SỐ NĂM 2026 VÀ RA MẮT MẠNG LƯỚI
Được ghi nhận điểm rèn luyện tại mục Huy động lực lượng cấp Đại học.
Đăng ký tham gia: https://dangkyhoatdongump.vercel.app/?event=Letonvinhsangtaonoidungso`;
assert.equal(isDrlRelevantPost(realLeTonVinh), true, 'Lễ Tôn vinh có link đăng ký phải ĐƯỢC GIỮ');

const realTapHuan = `🚫 TẬP HUẤN HƯỚNG DẪN XÂY DỰNG MÔI TRƯỜNG KHÔNG KHÓI THUỐC
Quyền lợi khi tham gia: Sinh viên tham gia được công nhận Điểm kỹ năng cấp Đại học.
ĐĂNG KÝ THAM DỰ NGAY TẠI: https://dangkyhoatdongump.vercel.app/?event=Taphuankhoithuoc`;
assert.equal(isDrlRelevantPost(realTapHuan), true, 'Tập huấn Điểm kỹ năng phải ĐƯỢC GIỮ');

const realHoiThaoCapCuu = `🚑 HỘI THẢO “NÂNG CAO NĂNG LỰC NHẬN DIỆN VÀ XỬ TRÍ CÁC TÌNH HUỐNG CẤP CỨU TẠI HIỆN TRƯỜNG”
Quyền lợi: Sinh viên tham gia được công nhận tham gia hoạt động Kỹ năng cấp Đại học.
ĐƯỜNG LINK ĐĂNG KÝ: https://dangkyhoatdongump.vercel.app/?event=Socapcuu2026`;
assert.equal(isDrlRelevantPost(realHoiThaoCapCuu), true, 'Hội thảo cấp cứu phải ĐƯỢC GIỮ');

const realPhatDong1000 = `📢 PHÁT ĐỘNG CUỘC THI “1.000 Ý TƯỞNG CHĂM SÓC SỨC KHỎE VIỆT” NĂM 2026
Truy cập website https://suckhoeviet.hoisinhvien.com.vn và NỘP MINH CHỨNG QUA GOOGLE FORMS.`;
assert.equal(isDrlRelevantPost(realPhatDong1000), true, 'Phát động cuộc thi hoisinhvien.com.vn phải ĐƯỢC GIỮ');

const realPickleball = `🏓[UMP PICKLEBALL CHAMPIONSHIP 2026] - ĐĂNG KÝ CỔ VŨ GIẢI THỂ THAO PICKLEBALL
Hòa chung không khí chào mừng 20/11 — BUỔI 3: ĐÊM CHUNG KẾT VÀ TRAO GIẢI
🔗 Link đăng ký: https://forms.gle/b3SLZVj5WqeoT4zG6
✨ Được ghi nhận ĐIỂM RÈN LUYỆN MỤC VĂN HÓA CẤP ĐẠI HỌC.`;
assert.equal(isDrlRelevantPost(realPickleball), true, 'Pickleball cổ vũ có chữ chào mừng/trao giải nhưng có forms.gle phải ĐƯỢC GIỮ');

const commentLinkCls = classifyDrlPost(
  '📢 [TUYỂN CTV] ĐOÀN - HỘI TRƯỜNG DƯỢC MỞ ĐƠN TUYỂN CỘNG TÁC VIÊN KỲ 2\nHạn chót: 20/03/2027. Link đăng ký chúng mình để ở dưới phần bình luận nhé!'
);
assert.equal(commentLinkCls.isActionable, true, 'Bài tuyển CTV có link dưới bình luận phải ĐƯỢC GIỮ');
assert.equal(commentLinkCls.hasCommentLinkHint, true);

// =========================================================================
// 3. URGENCY + FULL DIGEST + SMART CAP ADVISOR
// =========================================================================
assert.equal(detectUrgency('Giới hạn 100 bạn đầu tiên, đóng đơn khi đủ SL', {}, new Date('2027-03-17T00:00:00Z')).isUrgent, true);
assert.equal(detectUrgency('Mở đơn bình thường', { deadline: '2027-03-18' }, new Date('2027-03-17T00:00:00Z')).isUrgent, true);
assert.equal(detectUrgency('Mở đơn bình thường', { deadline: '2027-04-01' }, new Date('2027-03-17T00:00:00Z')).isUrgent, false);

const rawPosts = [
  { postId: 'p_seen', url: 'https://fb.com/1', sourceName: 'Tuổi trẻ Y Dược', text: realPickleball },
  { postId: 'p_recap', url: 'https://fb.com/2', sourceName: 'Tuổi trẻ Trường Dược', text: trapRecapBlouse },
  { postId: 'p_list', url: 'https://fb.com/3', sourceName: 'Tuổi trẻ Y Dược', text: trapPostEventList },
  { postId: 'p_tongket', url: 'https://fb.com/4', sourceName: 'Tuổi trẻ Y Dược', text: realHoiNghiTongKet },
  { postId: 'p_taphuan', url: 'https://fb.com/5', sourceName: 'Tuổi trẻ Y Dược', text: realTapHuan },
  {
    postId: 'p_cmt',
    url: 'https://fb.com/6',
    sourceName: 'Tuổi trẻ Trường Dược',
    text: '📢 MỞ ĐƠN TUYỂN CTV HỖ TRỢ NGÀY HỘI 2027! Link đăng ký ở dưới bình luận nhé các bạn ơi.'
  }
];

const freshSem = await processPostsForDigest(rawPosts, [], ['p_seen'], {
  semester: '26-27.HK2',
  nowDate: new Date('2026-12-01T13:00:00Z')
});
assert.equal(freshSem.matchedItems.length, 3, 'Phải loại p_seen, p_recap, p_list và giữ đúng 3 bài hợp lệ');

const tkItem = freshSem.matchedItems.find((x) => x.postId === 'p_tongket');
assert.equal(tkItem.muc, '3.1.2', 'Hội nghị Tổng kết (Huy động lực lượng) phải gợi ý mục 3.1.2');
assert.equal(tkItem.regUrl, 'https://dangkyhoatdongump.vercel.app/?event=HNTongketDoan');

const thItem = freshSem.matchedItems.find((x) => x.postId === 'p_taphuan');
assert.equal(thItem.muc, '1.2.2', 'Tập huấn Điểm kỹ năng cấp ĐH phải gợi ý mục 1.2.2');
assert.ok(thItem.priorityTag.includes('ƯU TIÊN CAO'), 'Mục 1.2 chưa đủ 10đ phải gắn ƯU TIÊN CAO');

const cmtItem = freshSem.matchedItems.find((x) => x.postId === 'p_cmt');
assert.equal(cmtItem.regUrl, '', 'Không gán nhầm postUrl làm regUrl khi link ở bình luận');
assert.ok(cmtItem.urgencyReason.includes('bình luận FB'));

// HK1 đã full Phần 3 (20/20đ)
const fullP3 = await processPostsForDigest([rawPosts[3]], seed, [], {
  semester: '26-27.HK1',
  nowDate: new Date('2026-12-01T13:00:00Z')
});
assert.equal(fullP3.matchedItems.length, 1);
assert.ok(fullP3.matchedItems[0].priorityTag.includes('Đã full Phần 3'));

console.log('✅ All Smart DRL Hunter v3 unit tests passed (6/6 real UMP registration posts caught, 7/7 real traps blocked).');
