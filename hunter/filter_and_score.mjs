/**
 * Bộ lọc bài đăng Facebook/Web v3 & Smart Cap Advisor theo QĐ 1714/QĐ-ĐHYD.
 * Thiết kế dựa trên phân tích thực tế các Fanpage UMP (Tuổi trẻ Y Dược, Tuổi trẻ Trường Dược, PIRC):
 * - Cửa 1: Chỉ chặn cứng tiêu đề RECAP, bài Công bố danh sách/Chứng nhận hậu sự kiện, hoặc Quảng cáo thuần.
 * - Cửa 2: Ưu tiên GIỮ bài có Link đăng ký chính thức (dangkyhoatdongump.vercel.app, forms.gle, ...)
 *          hoặc mẫu câu "Đăng ký ... : <link>" / "Mở đơn" / "Tuyển CTV" / "Link ở bình luận" —
 *          không còn chặn nhầm bài "Hội nghị Tổng kết", "Lễ Tôn vinh", "Trao giải" có mở đơn đăng ký!
 * - Cửa 3 (tùy chọn): Gemini Flash xác minh chéo nếu có GEMINI_API_KEY.
 */

import {
  MUC_META,
  normalizeVi,
  calculateScores,
  parseAnnouncementText
} from '../js/scoring.js';

// Các tên miền đăng ký hoạt động chính thức (loại trừ quanlyhoatdong-ump và tinyurl đứng đơn lẻ)
const FORM_URL_REGEX = /https?:\/\/(?:dangkyhoatdongump\.vercel\.app|forms\.gle|docs\.google\.com\/forms|forms\.office\.com|forms\.cloud\.microsoft|[^\s/]*hoisinhvien\.com\.vn)[^\s<>"')\]]*/i;

// Mẫu câu "Đăng ký / Mở đơn / Nộp minh chứng ... kèm bất kỳ URL nào" (kể cả link rút gọn bit.ly, tinyurl...)
const CTA_WITH_URL_REGEX = /(?:dang ky|link dang ky|duong link dang ky|mo don|nop minh chung)[\s\S]{0,80}?(https?:\/\/[^\s<>"')\]]+)/i;

const HEADER_RECAP_PATTERNS = [
  '[recap', 'recap ', 'recap|', 'recap:', '- recap', '– recap', 'recap cuoc thi', 'recap le '
];

const POST_EVENT_LIST_PATTERNS = [
  'cong bo danh sach', 'danh sach chung nhan', 'danh sach tham gia', 'danh sach sinh vien tham gia'
];

const AD_PATTERNS = [
  'flash sale', 'giam gia', 'voucher'
];

const REGISTRATION_SIGNAL_KEYWORDS = [
  'link dang ky', 'duong link dang ky', 'dang ky tham du', 'dang ky tham gia',
  'dang ky ngay', 'dang ky co vu', 'dang ky tai', 'dang ky o',
  'mo don', 'mo form', 'han chot dang ky', 'deadline dang ky', 'han dang ky',
  'tuyen ctv', 'tuyen cong tac vien', 'tuyen thanh vien', 'tuyen ban to chuc',
  'nop minh chung qua google forms', 'quet ma qr de dang ky',
  'duoi binh luan', 'duoi phan binh luan', 'duoi cmt', 'o phan binh luan'
];

const COMMENT_LINK_KEYWORDS = [
  'duoi binh luan', 'duoi phan binh luan', 'duoi cmt', 'o phan binh luan', 'link o cmt', 'cmt ben duoi'
];

const URGENCY_KEYWORDS = [
  'gioi han', 'so luong co han', 'dong don khi du', 'dong form khi du',
  'ban dau tien', 'slot co han', 'con it slot', 'han chot hom nay', 'gap'
];

function extractRegistrationUrl(rawText, normText) {
  const directMatch = rawText.match(FORM_URL_REGEX);
  if (directMatch) return directMatch[0];

  const ctaMatch = normText.match(CTA_WITH_URL_REGEX);
  if (ctaMatch && ctaMatch[1]) {
    // Lấy lại URL nguyên bản (giữ nguyên hoa/thường cho query param & shortlink)
    const rawUrls = rawText.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
    const found = rawUrls.find((u) => normalizeVi(u) === ctaMatch[1]);
    return found || ctaMatch[1];
  }
  return '';
}

/**
 * Phân loại bài đăng v3: giữ 100% bài mở đơn đăng ký thật, loại Recap / Công bố danh sách / Tin tức / Quảng cáo.
 */
export function classifyDrlPost(text) {
  const raw = String(text || '').trim();
  if (raw.length < 35) {
    return { isActionable: false, reason: 'Bài quá ngắn' };
  }

  const norm = normalizeVi(raw);
  const headerNorm = norm.slice(0, 180);

  // Cửa 1A: Chặn cứng nếu tiêu đề ghi rõ RECAP
  const headerRecap = HEADER_RECAP_PATTERNS.find((p) => headerNorm.includes(p));
  if (headerRecap) {
    return { isActionable: false, reason: `Loại bài Recap (${headerRecap.trim()})` };
  }

  const detectedRegUrl = extractRegistrationUrl(raw, norm);
  const hasDirectFormUrl = Boolean(detectedRegUrl);
  const hasRegSignal = REGISTRATION_SIGNAL_KEYWORDS.some((kw) => norm.includes(kw));

  // Cửa 1B: Chặn bài Công bố danh sách / Giấy chứng nhận hậu sự kiện nếu không có tín hiệu mở đơn mới
  const isPostEventList = POST_EVENT_LIST_PATTERNS.some((p) => norm.includes(p));
  if (isPostEventList && !hasRegSignal && !FORM_URL_REGEX.test(raw)) {
    return { isActionable: false, reason: 'Loại bài Công bố danh sách / Chứng nhận hậu sự kiện' };
  }

  // Cửa 1C: Chặn bài quảng cáo thuần không kèm link Form
  const matchedAd = AD_PATTERNS.find((p) => norm.includes(p));
  if (matchedAd && !hasDirectFormUrl) {
    return { isActionable: false, reason: `Loại bài quảng cáo (${matchedAd})` };
  }

  // Cửa 2: Ưu tiên GIỮ ngay nếu có link đăng ký thật hoặc tín hiệu mở đơn rõ ràng
  if (!hasDirectFormUrl && !hasRegSignal) {
    return { isActionable: false, reason: 'Không có link hoặc lời kêu gọi đăng ký tham gia' };
  }

  const hasCommentLinkHint = !hasDirectFormUrl && COMMENT_LINK_KEYWORDS.some((kw) => norm.includes(kw));
  return {
    isActionable: true,
    detectedRegUrl,
    hasDirectFormUrl,
    hasCommentLinkHint,
    reason: hasDirectFormUrl
      ? 'Có link đăng ký trực tiếp'
      : hasCommentLinkHint
      ? 'Mở đơn (link có thể ở phần bình luận FB)'
      : 'Có tín hiệu mở đơn / tuyển CTV'
  };
}

export function isDrlRelevantPost(text) {
  return classifyDrlPost(text).isActionable;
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
 * Lớp 3 (tùy chọn): Dùng Gemini Flash (free tier) xác minh chéo nếu có GEMINI_API_KEY.
 */
export async function verifyWithGemini(text, geminiApiKey) {
  if (!geminiApiKey) return null;
  try {
    const prompt = `Phân tích bài đăng Facebook sau của sinh viên ĐHYD TP.HCM và trả về JSON thuần (không markdown):
{"isActionable": boolean, "reason": "ngắn gọn tiếng Việt"}
Quy tắc:
- isActionable = true CHỈ KHI bài viết mời sinh viên đăng ký tham gia hoạt động/cuộc thi/hội thảo/tình nguyện/tuyển CTV sắp diễn ra (kể cả Hội nghị Tổng kết hay Lễ Tôn vinh nếu đang mở đơn đăng ký).
- isActionable = false nếu là bài RECAP sự kiện đã qua, công bố danh sách tham gia hậu sự kiện, chúc mừng ngày lễ, vinh danh, giới thiệu chung hoặc quảng cáo không có đăng ký.
Bài viết:
${String(text).slice(0, 1800)}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
        })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) return null;
    return JSON.parse(rawJson);
  } catch {
    return null;
  }
}

/**
 * Xử lý toàn bộ bài đăng thô -> lọc trùng, lọc ĐRL v3, tách thông tin, chấm ưu tiên & sắp xếp.
 */
export async function processPostsForDigest(rawPosts, currentActivities = [], seenIds = [], options = {}) {
  const nowDate = options.nowDate || new Date();
  const semester = options.semester || '26-27.HK2';
  const geminiApiKey = options.geminiApiKey || '';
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
    const cls = classifyDrlPost(text);
    if (!cls.isActionable) continue;

    if (geminiApiKey) {
      const aiCheck = await verifyWithGemini(text, geminiApiKey);
      if (aiCheck && aiCheck.isActionable === false) continue;
    }

    const parsed = parseAnnouncementText(text);
    const urgency = detectUrgency(text, parsed, nowDate);
    const muc = parsed.muc || '3.1.1';
    const points = Number(parsed.points) || 2;
    const capEval = evaluateCapAdvice(muc, points, scores);

    const priorityTag = urgency.isUrgent ? `🚨 GẤP • ${capEval.tag}` : capEval.tag;
    const sortRank = urgency.isUrgent ? 0 : capEval.priorityRank;

    // Chỉ lấy link đăng ký thật (ưu tiên detectedRegUrl từ bộ lọc v3), không gán nhầm post.url
    const cleanRegUrl =
      cls.detectedRegUrl ||
      (parsed.regUrl && parsed.regUrl !== post.url && !/quanlyhoatdong-ump/i.test(parsed.regUrl) ? parsed.regUrl : '');

    const urgencyNote = [urgency.reason, cls.hasCommentLinkHint ? '💬 Link ĐK có thể ở phần bình luận FB' : '']
      .filter(Boolean)
      .join(' • ');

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
      regUrl: cleanRegUrl,
      priorityTag,
      urgencyReason: urgencyNote,
      capAdvice: capEval.advice,
      sortRank,
      status: 'new'
    });
  }

  matchedItems.sort((a, b) => a.sortRank - b.sortRank);

  return { matchedItems, newSeenIds, scores };
}
