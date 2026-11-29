/**
 * Bộ lọc bài đăng Facebook/Web & Smart Cap Advisor theo QĐ 1714/QĐ-ĐHYD.
 * Tái sử dụng trực tiếp parseAnnouncementText, calculateScores, normalizeVi từ ../js/scoring.js.
 */

import {
  MUC_META,
  normalizeVi,
  calculateScores,
  parseAnnouncementText
} from '../js/scoring.js';

const ACTIONABLE_KEYWORDS = [
  'dang ky', 'link dang ky', 'forms.gle', 'docs.google.com/forms',
  'forms.office', 'forms.cloud.microsoft', 'diem ren luyen', 'drl',
  'tuyen ctv', 'tuyen cong tac vien', 'tuyen thanh vien', 'tuyen ban to chuc',
  'mo don', 'han chot', 'deadline', 'workshop', 'talkshow', 'hoi thao',
  'hien mau', 'tinh nguyen', 'chu nhat xanh', 'cuoc thi', 'ngay hoi',
  'ho tro hau can', 'sinh vien 5 tot', 'sv5t', 'e-portfolio', 'hop cvht'
];

const URGENCY_KEYWORDS = [
  'gioi han', 'so luong co han', 'dong don khi du', 'dong form khi du',
  'ban dau tien', 'slot co han', 'con it slot', 'han chot hom nay', 'gap'
];

/**
 * Kiểm tra bài đăng có khả năng là thông báo hoạt động cộng ĐRL hay không.
 */
export function isDrlRelevantPost(text) {
  const raw = String(text || '').trim();
  if (raw.length < 35) return false;
  const norm = normalizeVi(raw);
  return ACTIONABLE_KEYWORDS.some((kw) => norm.includes(kw));
}

/**
 * Phát hiện mức độ gấp (hạn ĐK <= 2 ngày hoặc có từ khóa giới hạn số lượng).
 */
export function detectUrgency(text, parsed = {}, nowDate = new Date()) {
  const norm = normalizeVi(text);
  const hasSlotLimit = URGENCY_KEYWORDS.some((kw) => norm.includes(kw));

  let daysLeft = null;
  if (parsed.deadline && /^\d{4}-\d{2}-\d{2}$/.test(parsed.deadline)) {
    const dl = new Date(`${parsed.deadline}T23:59:59`);
    const diffMs = dl.getTime() - nowDate.getTime();
    daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }

  if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 2) {
    return {
      isUrgent: true,
      reason: daysLeft === 0 ? 'Hết hạn hôm nay!' : `Còn ${daysLeft} ngày hết hạn ĐK`
    };
  }
  if (hasSlotLimit) {
    return { isUrgent: true, reason: 'Có giới hạn số lượng / đóng đơn sớm' };
  }
  return { isUrgent: false, reason: '' };
}

/**
 * Đánh giá ưu tiên dựa trên trần điểm QĐ 1714 hiện tại của sinh viên.
 */
export function evaluateCapAdvice(muc, points, scores) {
  const meta = MUC_META[muc] || { part: 3 };
  const partNum = meta.part;
  const partKey = `p${partNum}`;
  const partObj = scores.parts[partKey] || { score: 0, cap: 20 };
  const rem = Math.max(0, partObj.cap - partObj.score);

  if ((muc === '1.2.1' || muc === '1.2.2') && scores.hints.need12ForBonus > 0) {
    return {
      priorityRank: 1,
      tag: '🔥 ƯU TIÊN CAO',
      advice: `Mục 1.2 còn thiếu ${scores.hints.need12ForBonus}đ để mở khóa thưởng +2đ ở Mục 1.5 (Phần 1 hiện ${partObj.score}/${partObj.cap}đ).`
    };
  }

  if (rem <= 0) {
    return {
      priorityRank: 3,
      tag: `ℹ️ Đã full Phần ${partNum}`,
      advice: `Phần ${partNum} đã chạm trần ${partObj.score}/${partObj.cap}đ — có thể bỏ qua nếu không cần dự phòng.`
    };
  }

  return {
    priorityRank: 2,
    tag: `✅ Nên tham gia (+${points}đ)`,
    advice: `Phần ${partNum} hiện ${partObj.score}/${partObj.cap}đ (còn dư ${rem}đ trước khi chạm trần).`
  };
}

/**
 * Xử lý toàn bộ bài đăng thô -> lọc trùng, lọc ĐRL, tách thông tin, chấm ưu tiên & sắp xếp.
 */
export function processPostsForDigest(rawPosts, currentActivities = [], seenIds = [], options = {}) {
  const nowDate = options.nowDate || new Date();
  const semester = options.semester || '26-27.HK2';
  const seenSet = new Set((seenIds || []).map(String));
  const scores = calculateScores(currentActivities, options.defaults, { includePlanned: false });

  const matchedItems = [];
  const newSeenIds = [];

  for (const post of rawPosts || []) {
    const postId = String(post.postId || post.url || '').trim();
    if (!postId || seenSet.has(postId)) continue;
    seenSet.add(postId);
    newSeenIds.push(postId);

    const text = String(post.text || '').trim();
    if (!isDrlRelevantPost(text)) continue;

    const parsed = parseAnnouncementText(text);
    const urgency = detectUrgency(text, parsed, nowDate);
    const muc = parsed.muc || '3.1.1';
    const points = Number(parsed.points) || 2;
    const capEval = evaluateCapAdvice(muc, points, scores);

    const priorityTag = urgency.isUrgent ? `🚨 GẤP • ${capEval.tag}` : capEval.tag;
    const sortRank = urgency.isUrgent ? 0 : capEval.priorityRank;

    matchedItems.push({
      id: `inbox_${Date.now()}_${matchedItems.length + 1}`,
      postId,
      semester,
      sourceName: post.sourceName || parsed.organizer || 'Fanpage UMP',
      postUrl: post.url || '',
      publishedAt: post.publishedAt || nowDate.toISOString(),
      muc,
      points,
      program: parsed.program || text.slice(0, 90),
      organizer: parsed.organizer || post.sourceName || '',
      role: parsed.role || 'Người tham gia',
      date: parsed.date || '',
      time: parsed.time || '',
      deadline: parsed.deadline || '',
      location: parsed.location || '',
      regUrl: parsed.regUrl || post.url || '',
      priorityTag,
      urgencyReason: urgency.reason,
      capAdvice: capEval.advice,
      sortRank,
      status: 'new'
    });
  }

  matchedItems.sort((a, b) => a.sortRank - b.sortRank);

  return { matchedItems, newSeenIds, scores };
}
