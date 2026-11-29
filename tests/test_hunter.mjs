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

// 1. Relevance & Recap/Intro/Ad rejection filter
assert.equal(isDrlRelevantPost('Chúc mừng năm mới các bạn sinh viên Dược!'), false, 'Bài chúc mừng phải bị loại');

const realRecapPost = `🌷[RECAP LỄ TRAO GIẢI CUỘC THI VIẾT "NGƯỜI ĐƯA ĐÒ MẶC ÁO BLOUSE"]🌷
Nhân dịp kỷ niệm Ngày Nhà giáo Việt Nam 20/11, cuộc thi viết "Người đưa đò mặc áo blouse" đã trở thành dịp để các bạn sinh viên gửi gắm tình cảm.
Buổi lễ đã khép lại thành công, nhưng những chuyến đò vẫn chưa dừng lại.
Nếu có bất kỳ thắc mắc nào, vui lòng liên hệ qua Fanpage Tuổi trẻ Trường Dược.`;
assert.equal(isDrlRelevantPost(realRecapPost), false, 'Bài RECAP lễ trao giải cuộc thi phải bị loại');

const teaserPost = `🔥 COMING SOON: HỘI THẢO KHOA HỌC TRƯỜNG DƯỢC 2027 🔥
Cùng đón chờ những thông tin thú vị sắp được hé lộ trong thời gian tới nhé các bạn sinh viên ơi!`;
assert.equal(isDrlRelevantPost(teaserPost), false, 'Bài teaser chưa mở đơn phải bị loại');

const adPost = `🎉 FLASH SALE GIẢM GIÁ 50% VOUCHER CÀ PHÊ CHO SINH VIÊN DƯỢC! Ghé quán ngay hôm nay để nhận ưu đãi cực khủng.`;
assert.equal(isDrlRelevantPost(adPost), false, 'Bài quảng cáo giảm giá phải bị loại');

assert.equal(
  isDrlRelevantPost('🔥 WORKSHOP HỌC THUẬT 2027 - Link đăng ký: https://forms.gle/abc123 - Hạn chót 15/03/2027'),
  true,
  'Bài workshop có link Google Forms phải được giữ lại'
);

const commentLinkCls = classifyDrlPost(
  '📢 [TUYỂN CTV] ĐOÀN - HỘI TRƯỜNG DƯỢC MỞ ĐƠN TUYỂN CỘNG TÁC VIÊN KỲ 2\nHạn chót: 20/03/2027. Link đăng ký chúng mình để ở dưới phần bình luận nhé!'
);
assert.equal(commentLinkCls.isActionable, true, 'Bài tuyển CTV có link dưới bình luận phải được giữ lại');
assert.equal(commentLinkCls.hasCommentLinkHint, true, 'Phải gắn cờ link ở phần bình luận');

// 2. Urgency detection (deadline <= 2 days or slot limit)
const urg1 = detectUrgency('Giới hạn 100 bạn đầu tiên, đóng đơn khi đủ SL', {}, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg1.isUrgent, true);

const urg2 = detectUrgency('Mở đơn bình thường', { deadline: '2027-03-18' }, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg2.isUrgent, true);

const urg3 = detectUrgency('Mở đơn bình thường', { deadline: '2027-04-01' }, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg3.isUrgent, false);

// 3. Full digest processing with deduplication + Smart Cap Advisor + clean regUrl
const rawPosts = [
  {
    postId: 'p_seen',
    url: 'https://www.facebook.com/TuoiTreTruongDuoc/posts/1',
    sourceName: 'Đoàn - Hội Trường Dược',
    text: 'Workshop cũ đã báo trước đó, link đăng ký https://forms.gle/old'
  },
  {
    postId: 'p_recap',
    url: 'https://www.facebook.com/TuoiTreTruongDuoc/posts/99',
    sourceName: 'Đoàn - Hội Trường Dược',
    text: realRecapPost
  },
  {
    postId: 'p_full_p3',
    url: 'https://www.facebook.com/TuoitreYDuoc/posts/2',
    sourceName: 'Đoàn - Hội ĐHYD',
    text: 'Đêm văn nghệ cấp Đại học 2027 — Mở link đăng ký tại https://forms.gle/vannghe2027'
  },
  {
    postId: 'p_cmt_link',
    url: 'https://www.facebook.com/TuoiTreTruongDuoc/posts/4',
    sourceName: 'Đoàn - Hội Trường Dược',
    text: '📢 MỞ ĐƠN TUYỂN CTV HỖ TRỢ NGÀY HỘI 2027! Link đăng ký ở dưới bình luận nhé các bạn ơi.'
  },
  {
    postId: 'p_need_12',
    url: 'https://www.facebook.com/PIRC.uphcm/posts/3',
    sourceName: 'PIRC',
    text: '🔥 [PIRC] WORKSHOP HỌC THUẬT: ĐỌC BÀI BÁO KHOA HỌC\nHạn chót đăng ký: 18/03/2027\nLink: https://forms.gle/pirc2027'
  }
];

const freshSem = await processPostsForDigest(rawPosts, [], ['p_seen'], {
  semester: '26-27.HK2',
  nowDate: new Date('2027-03-17T00:00:00Z')
});
assert.equal(freshSem.matchedItems.length, 3, 'Phải loại p_seen và p_recap, giữ đúng 3 bài hợp lệ');
assert.ok(freshSem.matchedItems[0].priorityTag.includes('GẤP'), 'Bài hạn 18/03 phải xếp đầu với nhãn GẤP');
assert.ok(freshSem.matchedItems[0].priorityTag.includes('ƯU TIÊN CAO'), 'Bài học thuật khi 1.2 chưa đủ 10đ phải gắn ƯU TIÊN CAO');

const cmtItem = freshSem.matchedItems.find((x) => x.postId === 'p_cmt_link');
assert.equal(cmtItem.regUrl, '', 'Không gán nhầm postUrl làm regUrl khi link nằm ở bình luận');
assert.ok(cmtItem.urgencyReason.includes('bình luận FB'));

const fullP3 = await processPostsForDigest([rawPosts[2]], seed, [], {
  semester: '26-27.HK1',
  nowDate: new Date('2027-03-17T00:00:00Z')
});
assert.equal(fullP3.matchedItems.length, 1);
assert.ok(fullP3.matchedItems[0].priorityTag.includes('Đã full Phần 3'), 'Phần 3 đã 20/20đ phải cảnh báo Đã full Phần 3');

console.log('✅ All Smart DRL Hunter v2 unit tests passed (Recap/Teaser/Ad blocked cleanly).');
