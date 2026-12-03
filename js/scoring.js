/**
 * Quy chế chấm Điểm Rèn Luyện ĐHYD TP.HCM (QĐ 1714/QĐ-ĐHYD)
 * Hỗ trợ tính điểm, chuẩn hóa tìm kiếm tiếng Việt, phân tích thông báo & xuất Forms/Skill JSON.
 */

export const MUC_ORDER = [
  '1.2.1', '1.2.2', '1.5',
  '3.1.1', '3.1.2', '3.1.3', '3.2', '3.3',
  '4.2.1', '4.2.2', '4.2.3', '4.2.4', '4.3',
  '5.1', '5.2', '5.3'
];

export const MUC_META = {
  '1.2.1': { part: 1, label: 'Học thuật, NCKH cấp Trường/Khoa', hint: 'Nhóm 1.2 tối đa 6đ; nếu tổng thô ≥ 10đ được thưởng +2đ vào mục 1.5' },
  '1.2.2': { part: 1, label: 'Học thuật, NCKH cấp ĐHYD/Ngoài trường', hint: 'Cộng chung vào 1.2 (tối đa 6đ, mốc thưởng 10đ -> +2đ ở 1.5)' },
  '1.5':   { part: 1, label: 'Điểm thưởng học tập (Monitor, thưởng ≥10đ 1.2)', hint: 'Tối đa Phần 1 = 20đ (gồm 1.1=2đ, 1.3=2đ, 1.4 GPA Phòng ĐTĐH)' },
  '3.1.1': { part: 3, label: 'Hoạt động CT-VH-VN-TDTT cấp Trường/Khoa', hint: '3.1.1 + 3.1.2 + min(3.1.3, 3) tối đa 20đ' },
  '3.1.2': { part: 3, label: 'Hoạt động cấp ĐHYD / Khoa mở rộng', hint: 'Cấp ĐH thường 3đ (offline) hoặc 1đ (online); Thanh niên khỏe cấp ĐH 2đ' },
  '3.1.3': { part: 3, label: 'Minigame / Check-in / Tương tác online', hint: 'Mục 3.1.3 tối đa 3đ/HK' },
  '3.2':   { part: 3, label: 'Đạt giải / Thành tích CT-VH-VN-TDTT', hint: 'Cộng vào Phần 3 (tổng Phần 3 tối đa 20đ)' },
  '3.3':   { part: 3, label: 'Danh hiệu cấp Trường / Học bổng khuyến khích', hint: 'VD: Sinh viên khỏe cấp Trường (+1đ)' },
  '4.2.1': { part: 4, label: 'Tình nguyện, công tác XH cấp Trường/Khoa', hint: '4.2.1 + 4.2.2 + 4.2.3 + min(4.2.4, 3) + 4.1(15đ) tối đa Phần 4 = 25đ' },
  '4.2.2': { part: 4, label: 'Tình nguyện, công tác XH cấp ĐHYD', hint: 'Hậu cần, chiến dịch cấp Đại học' },
  '4.2.3': { part: 4, label: 'Tình nguyện ngoài trường / Địa phương', hint: 'Cần giấy xác nhận / danh sách tham gia' },
  '4.2.4': { part: 4, label: 'Đóng góp hiện vật / Quỹ xã hội', hint: 'Mục 4.2.4 tối đa 3đ/HK' },
  '4.3':   { part: 4, label: 'Hiến máu nhân đạo (5đ/lần, tối đa 2 lần = 10đ)', hint: 'Mỗi lần hiến máu +5đ, cộng tối đa 10đ/HK' },
  '5.1':   { part: 5, label: 'Ban Cán sự / BCH Đoàn-Hội / Thành viên CLB', hint: 'Mục 5.1 tối đa 10đ; tổng Phần 5 tối đa 10đ' },
  '5.2':   { part: 5, label: 'Họp lớp CVHT & Điền E-portfolio đúng hạn', hint: 'Đủ cả Họp CVHT + E-portfolio = 6đ (theo bảng QĐ 1714)' },
  '5.3':   { part: 5, label: 'Danh hiệu Sinh viên 5 Tốt / Gương điển hình', hint: 'SV5T cấp Trường = +3đ' }
};

export const ROLE_PRESETS = [
  { label: 'Người tham gia (Trường/Khoa)', points: 2, mucHint: '3.1.1' },
  { label: 'Người tham gia (Cấp ĐHYD)', points: 3, mucHint: '3.1.2' },
  { label: 'Người tham gia (Học thuật / 1 phiên)', points: 1, mucHint: '1.2.1' },
  { label: 'Cuộc thi online / Minigame', points: 1, mucHint: '3.1.2' },
  { label: 'Ban tổ chức (BTC)', points: 5, mucHint: '3.1.1' },
  { label: 'Hỗ trợ hậu cần / Tình nguyện', points: 2, mucHint: '4.2.1' },
  { label: 'Tình nguyện viên hiến máu', points: 5, mucHint: '4.3' },
  { label: 'Tổ trưởng / Ban Cán sự lớp', points: 4, mucHint: '5.1' },
  { label: 'Thành viên CLB', points: 2, mucHint: '5.1' },
  { label: 'Nghiệm chế viên (Monitor)', points: 2, mucHint: '1.5' }
];

export const STATUS_META = {
  planned:    { label: 'Chờ đăng ký', short: 'Sắp mở', badgeClass: 'badge-planned' },
  registered: { label: 'Đã đăng ký',  short: 'Đã ĐK',  badgeClass: 'badge-registered' },
  attended:   { label: 'Chờ minh chứng', short: 'Chờ MC', badgeClass: 'badge-attended' },
  verified:   { label: 'Đủ minh chứng',  short: 'Đủ MC',  badgeClass: 'badge-verified' }
};

/**
 * Chuẩn hóa chuỗi tiếng Việt: bỏ dấu, chuyển đ->d, chữ thường, gom khoảng trắng.
 */
export function normalizeVi(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sắp xếp mảng hoạt động theo đúng thứ tự Mục của biểu mẫu QĐ 1714.
 */
export function sortByMucOrder(activities) {
  const rank = new Map(MUC_ORDER.map((m, i) => [m, i]));
  return [...activities].sort((a, b) => {
    const ra = rank.has(a.muc) ? rank.get(a.muc) : 999;
    const rb = rank.has(b.muc) ? rank.get(b.muc) : 999;
    if (ra !== rb) return ra - rb;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

function num(val) {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Tính điểm chi tiết từng mục, từng phần (1..5) và tổng điểm tự chấm (max 100, chưa tính 1.4 GPA).
 */
export function calculateScores(
  activities,
  defaults = { m11: 2, m13: 2, m21: 25, m41: 15 },
  options = { includePlanned: false }
) {
  const validStatuses = options.includePlanned
    ? new Set(['planned', 'registered', 'attended', 'verified'])
    : new Set(['attended', 'verified']);

  const filtered = (activities || []).filter((a) => !a.status || validStatuses.has(a.status));

  const sums = {};
  for (const m of MUC_ORDER) sums[m] = 0;

  let bloodSum = 0;
  let other43Sum = 0;
  let hasCvht = false;
  let hasEportfolio = false;

  for (const item of filtered) {
    const m = String(item.muc || '').trim();
    const pts = num(item.points);
    if (Object.prototype.hasOwnProperty.call(sums, m)) {
      sums[m] += pts;
    }
    const normProg = normalizeVi(item.program);
    if (m === '4.3') {
      if (normProg.includes('hien mau')) {
        bloodSum += pts;
      } else {
        other43Sum += pts;
      }
    }
    if (m === '5.2') {
      if (normProg.includes('cvht') || normProg.includes('co van')) hasCvht = true;
      if (normProg.includes('e-portfolio') || normProg.includes('eportfolio')) hasEportfolio = true;
    }
  }

  // Phần 1 (tối đa 20, chưa tính 1.4 GPA)
  const m11 = num(defaults.m11 ?? 2);
  const raw12 = sums['1.2.1'] + sums['1.2.2'];
  const m12 = Math.min(raw12, 6);
  const m13 = num(defaults.m13 ?? 2);
  const bonus12To15 = raw12 >= 10 ? 2 : 0;
  const m15 = sums['1.5'] + bonus12To15;
  const p1 = Math.min(m11 + m12 + m13 + m15, 20);

  // Phần 2 (tối đa 25)
  const m21 = num(defaults.m21 ?? 25);
  const p2 = Math.min(m21, 25);

  // Phần 3 (tối đa 20)
  const m313Capped = Math.min(sums['3.1.3'], 3);
  const m31 = Math.min(sums['3.1.1'] + sums['3.1.2'] + m313Capped, 20);
  const m32 = sums['3.2'];
  const m33 = sums['3.3'];
  const p3 = Math.min(m31 + m32 + m33, 20);

  // Phần 4 (tối đa 25)
  const m41 = num(defaults.m41 ?? 15);
  const m424Capped = Math.min(sums['4.2.4'], 3);
  const m42 = Math.min(sums['4.2.1'] + sums['4.2.2'] + sums['4.2.3'] + m424Capped, 25);
  const m43 = Math.min(bloodSum, 10) + other43Sum;
  const p4 = Math.min(m41 + m42 + m43, 25);

  // Phần 5 (tối đa 10)
  const m51 = Math.min(sums['5.1'], 10);
  const m52 = (hasCvht && hasEportfolio) ? 6 : Math.min(sums['5.2'], 6);
  const m53 = sums['5.3'];
  const p5 = Math.min(m51 + m52 + m53, 10);

  const grandTotal = Math.min(p1 + p2 + p3 + p4 + p5, 100);

  return {
    count: filtered.length,
    sums,
    breakdown: {
      m11, raw12, m12, m13, bonus12To15, m15,
      m21,
      m31, m313Capped, m32, m33,
      m41, m42, m424Capped, m43,
      m51, m52, m53, hasCvht, hasEportfolio
    },
    parts: {
      p1: { score: p1, cap: 20, label: 'Phần 1 • Học tập (chưa +1.4 GPA)' },
      p2: { score: p2, cap: 25, label: 'Phần 2 • Nội quy - Quy chế' },
      p3: { score: p3, cap: 20, label: 'Phần 3 • CT - VH - VN - TDTT' },
      p4: { score: p4, cap: 25, label: 'Phần 4 • Cộng đồng - Tình nguyện' },
      p5: { score: p5, cap: 10, label: 'Phần 5 • BCS - CLB - SV5T' }
    },
    grandTotal,
    hints: {
      need12ForBonus: Math.max(0, 10 - raw12),
      remP1: Math.max(0, 20 - p1),
      remP3: Math.max(0, 20 - p3),
      remP4: Math.max(0, 25 - p4),
      remP5: Math.max(0, 10 - p5)
    }
  };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function normalizeYear(y) {
  if (!y) return new Date().getFullYear();
  return y < 100 ? 2000 + y : y;
}

function extractDateFromText(text) {
  const m = text.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
  if (!m) return '';
  const day = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const year = normalizeYear(m[3] ? Number(m[3]) : null);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/**
 * Phân tích văn bản thông báo Facebook/Zalo thành thông tin hoạt động để điền nhanh.
 */
export function parseAnnouncementText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return {};

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // URL đăng ký
  const urlMatches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
  const regUrl =
    urlMatches.find((u) => /dangkyhoatdongump\.vercel\.app|forms\.gle|docs\.google\.com\/forms|forms\.office|forms\.cloud\.microsoft|hoisinhvien\.com\.vn|bit\.ly|tinyurl/i.test(u)) ||
    urlMatches[0] ||
    '';

  // Thời gian (18h00, 7g30, 08:30)
  let time = '';
  const timeMatch = text.match(/\b([01]?\d|2[0-3])\s*[:hg]\s*([0-5]\d)?\b/i);
  if (timeMatch && (text.match(/\b\d{1,2}\s*[:hg]\s*\d{0,2}/i))) {
    const h = Number(timeMatch[1]);
    const min = timeMatch[2] ? Number(timeMatch[2]) : 0;
    if (h >= 0 && h <= 23) {
      time = `${pad2(h)}:${pad2(min)}`;
    }
  }

  // Deadline vs Ngày tổ chức
  let deadline = '';
  let date = '';
  for (const line of lines) {
    const norm = normalizeVi(line);
    const d = extractDateFromText(line);
    if (!d) continue;
    if (/han chot|han dk|han dang ky|deadline|dong don|truoc ngay|den het/.test(norm)) {
      if (!deadline) deadline = d;
    } else if (/thoi gian|ngay to chuc|dien ra|thu |chu nhat/.test(norm)) {
      if (!date) date = d;
    } else if (!date) {
      date = d;
    }
  }
  if (!date && deadline) date = deadline;

  // Địa điểm
  let location = '';
  for (const line of lines) {
    const locMatch = line.match(/(?:Địa điểm|Nơi tổ chức|Tại|Phòng|Giảng đường|Hội trường)\s*[:\-]\s*(.+)$/i);
    if (locMatch) {
      location = locMatch[1].trim();
      break;
    }
  }
  if (!location) {
    const fallbackLoc = lines.find((l) => /(?:giảng đường|hội trường|sân trường|cơ sở|zoom|google meet|online)/i.test(l));
    if (fallbackLoc && fallbackLoc.length < 100) location = fallbackLoc;
  }

  // Đơn vị tổ chức
  let organizer = '';
  for (const line of lines) {
    const orgMatch = line.match(/(?:Đơn vị tổ chức|Ban tổ chức|Đơn vị|BTC)\s*[:\-]\s*(.+)$/i);
    if (orgMatch) {
      organizer = orgMatch[1].trim();
      break;
    }
  }
  if (!organizer) {
    const normAll = normalizeVi(text);
    if (normAll.includes('pirc') || normAll.includes('quan he quoc te')) organizer = 'CLB Quan hệ Quốc tế (PIRC)';
    else if (normAll.includes('hoi sinh vien dhyd') || normAll.includes('doan thanh nien dhyd')) organizer = 'Đoàn - Hội ĐHYD TP.HCM';
    else if (normAll.includes('truong duoc') || normAll.includes('doan hoi duoc')) organizer = 'Đoàn - Hội Trường Dược';
  }

  // Tên chương trình: chọn dòng tiêu đề đầu tiên sạch ký tự trang trí
  let program = '';
  for (const line of lines) {
    const cleaned = line
      .replace(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}\u200d\ufe0f🔥📢🎯📌✨🎉💥🌟👉➡️✅•\-\s]+/gu, '')
      .replace(/^(?:THÔNG BÁO|MỜI THAM GIA|TUYỂN CTV|ĐĂNG KÝ THAM GIA)\s*[:\-–]?\s*/i, '')
      .trim();
    if (cleaned.length >= 6 && !/^https?:\/\//i.test(cleaned)) {
      program = cleaned;
      break;
    }
  }

  // Gợi ý Mục & Điểm theo từ khóa QĐ 1714
  const normAll = normalizeVi(text);
  let muc = '3.1.1';
  let role = 'Người tham gia';
  let points = 2;

  if (/hien mau/.test(normAll)) {
    muc = '4.3'; role = 'Tình nguyện viên hiến máu'; points = 5;
  } else if (/chu nhat xanh|tinh nguyen|hau can|thien nguyen|mua he xanh|xuan tinh nguyen/.test(normAll)) {
    muc = /dhyd|dai hoc|ump/.test(normAll) ? '4.2.2' : '4.2.1';
    role = 'Người tham gia';
    points = 2;
  } else if (/hoc thuat|hoi thao|talkshow|workshop|tap huan|nckh|khoa hoc|chuyen de|olp|olympic|ky nang cap dai hoc/.test(normAll)) {
    muc = /ngoai truong|toan quoc|cap dai hoc|dhyd|dai hoc y duoc/.test(normAll) ? '1.2.2' : '1.2.1';
    role = 'Người tham gia';
    points = muc === '1.2.2' ? 2 : 1;
  } else if (/ban to chuc|btc|cong tac vien|ctv/.test(normAll)) {
    muc = /cap dai hoc|dhyd|dai hoc y duoc/.test(normAll) ? '3.1.2' : '3.1.1';
    role = 'Ban tổ chức / CTV';
    points = 3;
  } else if (/minigame|check-in|checkin/.test(normAll)) {
    muc = '3.1.3'; role = 'Tham gia minigame'; points = 1;
  } else if (/huy dong luc luong|van hoa cap dai hoc|cap dai hoc|cap dhyd|dai hoc y duoc|lien hoan clb|guinness|toan truong dhyd/.test(normAll)) {
    muc = '3.1.2'; role = 'Người tham gia'; points = 3;
  }

  return { program, date, time, deadline, location, regUrl, organizer, muc, role, points };
}

/**
 * Tạo nội dung câu trả lời từng mục để copy dán trực tiếp vào Microsoft Forms.
 */
export function generateFormCopyBlocks(activities, scores) {
  const verified = sortByMucOrder(
    (activities || []).filter((a) => !a.status || a.status === 'verified' || a.status === 'attended')
  );

  const byMuc = new Map();
  for (const m of MUC_ORDER) byMuc.set(m, []);
  for (const item of verified) {
    if (!byMuc.has(item.muc)) byMuc.set(item.muc, []);
    byMuc.get(item.muc).push(item);
  }

  const linesFor = (mucKey) => {
    const list = byMuc.get(mucKey) || [];
    if (list.length === 0) return '0';
    return list
      .map((a) => {
        const org = a.organizer ? ` - ${a.organizer}` : '';
        return `- ${a.program}${org} - ${a.role || 'Người tham gia'}: ${a.points}đ`;
      })
      .join('\n');
  };

  const blocks = MUC_ORDER.map((m) => ({
    muc: m,
    title: MUC_META[m]?.label || m,
    subtotal: scores.sums[m] ?? 0,
    copyText: linesFor(m)
  }));

  return {
    blocks,
    summaryText: [
      `Phần 1 (chưa 1.4 GPA): ${scores.parts.p1.score}/20đ (1.2 thô=${scores.breakdown.raw12}đ -> nhận 6đ + thưởng 1.5=${scores.breakdown.bonus12To15}đ)`,
      `Phần 2: ${scores.parts.p2.score}/25đ`,
      `Phần 3: ${scores.parts.p3.score}/20đ`,
      `Phần 4: ${scores.parts.p4.score}/25đ`,
      `Phần 5: ${scores.parts.p5.score}/10đ`,
      `TỔNG TỰ CHẤM: ${scores.grandTotal}/100đ`
    ].join('\n')
  };
}

/**
 * Xuất mảng JSON đúng schema đầu vào cho script skill `build_evidence_docx.py`.
 */
export function toSkillMatchesJson(activities, screenshotPrefix = '') {
  const clean = sortByMucOrder(
    (activities || []).filter((a) => !a.status || a.status === 'verified' || a.status === 'attended')
  );
  return clean.map((a, idx) => ({
    match_num: idx + 1,
    muc: a.muc,
    program: a.program,
    organizer: a.organizer || '',
    role: a.role || '',
    points: Number(a.points) || 0,
    sheet_title: a.listTitle || '',
    url: a.listUrl || '',
    stt: a.stt || '',
    screenshot: a.imageUrl || (a.localEvidence ? `${screenshotPrefix}${a.localEvidence}` : '')
  }));
}
