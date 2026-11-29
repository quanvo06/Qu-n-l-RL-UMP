import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  isDrlRelevantPost,
  detectUrgency,
  processPostsForDigest
} from '../hunter/filter_and_score.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seed = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../data/seed_26_27_hk1.json'), 'utf8'));

// 1. Relevance filter
assert.equal(isDrlRelevantPost('Chúc mừng năm mới các bạn sinh viên Dược!'), false, 'Bài chúc mừng không có đăng ký phải bị loại');
assert.equal(
  isDrlRelevantPost('🔥 WORKSHOP HỌC THUẬT 2027 - Link đăng ký: https://forms.gle/abc123 - Hạn chót 15/03/2027'),
  true,
  'Bài workshop có link đăng ký phải được giữ lại'
);

// 2. Urgency detection (deadline <= 2 days or slot limit)
const urg1 = detectUrgency('Giới hạn 100 bạn đầu tiên, đóng đơn khi đủ SL', {}, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg1.isUrgent, true);

const urg2 = detectUrgency('Mở đơn bình thường', { deadline: '2027-03-18' }, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg2.isUrgent, true);

const urg3 = detectUrgency('Mở đơn bình thường', { deadline: '2027-04-01' }, new Date('2027-03-17T00:00:00Z'));
assert.equal(urg3.isUrgent, false);

// 3. Full digest processing with deduplication + Smart Cap Advisor
const rawPosts = [
  {
    postId: 'p_seen',
    url: 'https://www.facebook.com/TuoiTreTruongDuoc/posts/1',
    sourceName: 'Đoàn - Hội Trường Dược',
    text: 'Workshop cũ đã báo trước đó, link đăng ký https://forms.gle/old'
  },
  {
    postId: 'p_full_p3',
    url: 'https://www.facebook.com/TuoitreYDuoc/posts/2',
    sourceName: 'Đoàn - Hội ĐHYD',
    text: 'Đêm văn nghệ cấp Đại học 2027 — Mở link đăng ký tại https://forms.gle/vannghe2027'
  },
  {
    postId: 'p_need_12',
    url: 'https://www.facebook.com/PIRC.uphcm/posts/3',
    sourceName: 'PIRC',
    text: '🔥 [PIRC] WORKSHOP HỌC THUẬT: ĐỌC BÀI BÁO KHOA HỌC\nHạn chót đăng ký: 18/03/2027\nLink: https://forms.gle/pirc2027'
  }
];

// Trường hợp HK mới chưa có điểm (mục 1.2 đang thiếu 10đ -> bài PIRC phải lên đầu và gắn ƯU TIÊN CAO + GẤP)
const freshSem = processPostsForDigest(rawPosts, [], ['p_seen'], {
  semester: '26-27.HK2',
  nowDate: new Date('2027-03-17T00:00:00Z')
});
assert.equal(freshSem.matchedItems.length, 2, 'Phải bỏ qua bài p_seen và giữ 2 bài mới');
assert.ok(freshSem.matchedItems[0].priorityTag.includes('GẤP'), 'Bài hạn 18/03 phải xếp đầu với nhãn GẤP');
assert.ok(freshSem.matchedItems[0].priorityTag.includes('ƯU TIÊN CAO'), 'Bài học thuật khi 1.2 chưa đủ 10đ phải gắn ƯU TIÊN CAO');

// Trường hợp HK1 đã full Phần 3 (20/20đ) -> bài văn nghệ cấp ĐH phải báo Đã full Phần 3
const fullP3 = processPostsForDigest([rawPosts[1]], seed, [], {
  semester: '26-27.HK1',
  nowDate: new Date('2027-03-17T00:00:00Z')
});
assert.equal(fullP3.matchedItems.length, 1);
assert.ok(fullP3.matchedItems[0].priorityTag.includes('Đã full Phần 3'), 'Phần 3 đã 20/20đ phải cảnh báo Đã full Phần 3');

console.log('✅ All Smart DRL Hunter unit tests passed.');
