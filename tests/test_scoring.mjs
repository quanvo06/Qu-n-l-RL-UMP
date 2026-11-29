import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  normalizeVi,
  calculateScores,
  parseAnnouncementText,
  sortByMucOrder,
  generateFormCopyBlocks,
  toSkillMatchesJson
} from '../js/scoring.js';
import { buildIcsContent, buildGoogleCalendarUrl } from '../js/calendar.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedPath = path.resolve(__dirname, '../data/seed_26_27_hk1.json');
const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

// 1. Seed count & exact HK1 2026-2027 QĐ 1714 score
assert.equal(seed.length, 29, 'Seed HK1 phải đủ 29 hoạt động');
const hk1Score = calculateScores(seed);
assert.equal(hk1Score.parts.p1.score, 14, 'Phần 1 phải bằng 14');
assert.equal(hk1Score.parts.p2.score, 25, 'Phần 2 phải bằng 25');
assert.equal(hk1Score.parts.p3.score, 20, 'Phần 3 phải bằng 20');
assert.equal(hk1Score.parts.p4.score, 25, 'Phần 4 phải bằng 25');
assert.equal(hk1Score.parts.p5.score, 10, 'Phần 5 phải bằng 10');
assert.equal(hk1Score.grandTotal, 94, 'Tổng tự chấm HK1 phải đúng 94/100');
assert.equal(hk1Score.breakdown.raw12, 11, 'Tổng thô 1.2 phải là 11đ');
assert.equal(hk1Score.breakdown.bonus12To15, 2, 'Đạt >=10đ mục 1.2 phải thưởng +2đ ở 1.5');

// 2. Vietnamese normalization
assert.equal(normalizeVi('Hiến máu nhân đạo — Trường Dược'), 'hien mau nhan dao — truong duoc');
assert.equal(normalizeVi('ĐOÀN HỘI PIRC ĐHYD'), 'doan hoi pirc dhyd');

// 3. Status filtering & caps (planned vs verified, blood cap max 2 times)
const sampleActs = [
  { id: '1', muc: '1.2.1', program: 'Hội thảo A', points: 3, status: 'verified' },
  { id: '2', muc: '4.3', program: 'Hiến máu lần 1', points: 5, status: 'verified' },
  { id: '3', muc: '4.3', program: 'Hiến máu lần 2', points: 5, status: 'verified' },
  { id: '4', muc: '4.3', program: 'Hiến máu lần 3', points: 5, status: 'verified' }, // bị chặn bởi trần 10đ/HK
  { id: '5', muc: '3.1.2', program: 'Chạy bộ gây quỹ', points: 3, status: 'planned' }
];
const earnedOnly = calculateScores(sampleActs, undefined, { includePlanned: false });
assert.equal(earnedOnly.breakdown.bonus12To15, 0, 'Mục 1.2 = 3đ < 10đ nên chưa được thưởng 1.5');
assert.equal(earnedOnly.breakdown.m43, 10, 'Hiến máu tối đa 2 lần = 10đ');
assert.equal(earnedOnly.parts.p3.score, 0, 'Hoạt động planned không tính vào điểm thực đạt');

const withPlanned = calculateScores(sampleActs, undefined, { includePlanned: true });
assert.equal(withPlanned.parts.p3.score, 3, 'Hoạt động planned phải cộng vào điểm dự kiến');

// 4. Announcement text parser
const fbPost = `
🔥 [PIRC] WORKSHOP HỌC THUẬT: KỸ NĂNG NGHIÊN CỨU KHOA HỌC 2027
⏰ Thời gian: 18h00 ngày 15/03/2027
📍 Địa điểm: Giảng đường 3B - Trường Dược
📌 Hạn chót đăng ký: 12/03/2027
👉 Link đăng ký: https://forms.gle/test12345
Đơn vị tổ chức: CLB Quan hệ Quốc tế Trường Dược (PIRC)
`;
const parsed = parseAnnouncementText(fbPost);
assert.ok(parsed.program.includes('WORKSHOP HỌC THUẬT'), 'Phải tách được tên chương trình');
assert.equal(parsed.date, '2027-03-15', 'Phải tách được ngày tổ chức YYYY-MM-DD');
assert.equal(parsed.time, '18:00', 'Phải tách được giờ HH:MM');
assert.equal(parsed.deadline, '2027-03-12', 'Phải tách được hạn chót');
assert.equal(parsed.location, 'Giảng đường 3B - Trường Dược', 'Phải tách được địa điểm');
assert.equal(parsed.regUrl, 'https://forms.gle/test12345', 'Phải tách được link đăng ký');
assert.equal(parsed.muc, '1.2.1', 'Workshop học thuật gợi ý mục 1.2.1');

// 5. Sort order & Forms copy & Skill JSON export
const shuffled = [
  { id: 'z', muc: '5.3', program: 'SV5T', points: 3, status: 'verified' },
  { id: 'a', muc: '1.2.1', program: 'Workshop', points: 1, status: 'verified' },
  { id: 'm', muc: '3.1.1', program: 'Văn nghệ', points: 2, status: 'verified' }
];
const sorted = sortByMucOrder(shuffled);
assert.deepEqual(sorted.map((x) => x.muc), ['1.2.1', '3.1.1', '5.3']);

const copyData = generateFormCopyBlocks(seed, hk1Score);
assert.ok(copyData.blocks.some((b) => b.muc === '3.1.2' && b.copyText.includes('ÂM VANG NGÀY ĐỘC LẬP')));
assert.ok(copyData.summaryText.includes('94/100đ'));

const skillJson = toSkillMatchesJson(seed, '/tmp/shots/');
assert.equal(skillJson.length, 29);
assert.ok(['muc', 'program', 'role', 'points', 'url', 'stt', 'screenshot'].every((k) => k in skillJson[0]));

// 6. Calendar .ics & Google Calendar link
const ics = buildIcsContent({
  id: 'ev1',
  muc: '4.3',
  program: 'Hiến máu nhân đạo',
  date: '2027-04-10',
  time: '07:30',
  location: 'Sảnh A ĐHYD',
  points: 5
});
assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('DTSTART:20270410T073000') && ics.includes('TRIGGER:-P1D'));
const gcalUrl = buildGoogleCalendarUrl({ muc: '4.3', program: 'Hiến máu', date: '2027-04-10', time: '07:30' });
assert.ok(gcalUrl.startsWith('https://calendar.google.com/calendar/render?'));

console.log('✅ All scoring, parser, export, and calendar unit tests passed (HK1 = 94/100).');
