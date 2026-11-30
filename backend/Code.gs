/**
 * Google Apps Script Backend cho PWA "Săn & Quản lý ĐRL UMP" + "Smart ĐRL Hunter (20h00)"
 * - Tab "Activities": lưu toàn bộ hoạt động ĐRL các học kỳ
 * - Tab "Sources": danh sách Fanpage Facebook / RSS cần theo dõi (tự thêm link bất cứ lúc nào!)
 * - Tab "Inbox": danh sách bài mới bot quét được chờ bạn duyệt
 * - Tab "SeenPosts": chống báo trùng bài cũ
 * - Thư mục Drive "DRL_UMP_MinhChung": lưu ảnh minh chứng theo học kỳ
 */

const PIN_SECRET = '511246405';
const ACTIVE_HUNTER_SEMESTER = '26-27.HK2';
const DIGEST_EMAIL = 'minhquanvo06@gmail.com'; // Hoặc để trống sẽ tự lấy email chủ sở hữu Script (EffectiveUser)
const PWA_URL = 'https://quanvo06.github.io/Qu-n-l-RL-UMP/';
const DRIVE_ROOT_FOLDER = 'DRL_UMP_MinhChung';

// Cấu hình Trình kích hoạt hằng ngày (Triggers) gọi thẳng GitHub Actions đúng 20h-21h tối mỗi ngày
const GITHUB_REPO = 'quanvo06/Qu-n-l-RL-UMP';
const GITHUB_WORKFLOW_FILE = 'daily_drl_digest.yml';
const GITHUB_PAT = ''; // Dán Fine-grained Token (chỉ cấp quyền Actions: Read and write cho repo trên)

const SHEET_ACTIVITIES = 'Activities';
const SHEET_SOURCES = 'Sources';
const SHEET_INBOX = 'Inbox';
const SHEET_SEEN = 'SeenPosts';

const ACTIVITY_HEADERS = [
  'id', 'semester', 'muc', 'program', 'organizer', 'role', 'points',
  'status', 'date', 'time', 'deadline', 'location', 'regUrl',
  'listTitle', 'listUrl', 'stt', 'imageUrl', 'localEvidence', 'notes', 'updatedAt'
];

const SOURCE_HEADERS = ['name', 'url', 'type', 'enabled'];
const DEFAULT_SOURCES = [
  ['Đoàn - Hội Trường Dược ĐHYD TP.HCM', 'https://www.facebook.com/TuoiTreTruongDuoc', 'facebook', 'TRUE'],
  ['Đoàn Thanh niên - Hội Sinh viên ĐHYD TP.HCM', 'https://www.facebook.com/TuoitreYDuoc', 'facebook', 'TRUE'],
  ['CLB Quan hệ Quốc tế Trường Dược (PIRC)', 'https://www.facebook.com/PIRC.uphcm', 'facebook', 'TRUE']
];

const INBOX_HEADERS = [
  'id', 'postId', 'semester', 'sourceName', 'postUrl', 'muc', 'points',
  'program', 'organizer', 'role', 'date', 'time', 'deadline', 'location',
  'regUrl', 'priorityTag', 'urgencyReason', 'capAdvice', 'status', 'createdAt'
];

const SEEN_HEADERS = ['postId', 'seenAt'];

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function htmlResponse(title, bodyHtml) {
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
  <body style="font-family:-apple-system,BlinkMacSystemFont,sans-serif;background:#f4f7f6;padding:24px;text-align:center;color:#0f172a;">
    <div style="max-width:420px;margin:30px auto;background:#fff;padding:24px;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 4px 16px rgba(0,0,0,0.06);">
      ${bodyHtml}
    </div>
  </body></html>`;
  return HtmlService.createHtmlOutput(html).setTitle(title);
}

function verifyPin(pin) {
  if (!PIN_SECRET) return true;
  return String(pin || '').trim() === PIN_SECRET;
}

function getOrCreateSheet(name, headers, seedRows) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
    if (seedRows && seedRows.length) {
      sheet.getRange(2, 1, seedRows.length, headers.length).setValues(seedRows);
    }
  }
  return sheet;
}

function sheetToObjects(sheet, numericKeys) {
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];
  const keys = rows[0];
  const numSet = new Set(numericKeys || []);
  return rows.slice(1).map((row) => {
    const obj = {};
    keys.forEach((k, i) => {
      if (numSet.has(k)) obj[k] = Number(row[i]) || 0;
      else if (k === 'enabled') obj[k] = String(row[i]).toUpperCase() !== 'FALSE';
      else obj[k] = row[i] === undefined || row[i] === null ? '' : String(row[i]);
    });
    return obj;
  });
}

function getOrCreateFolder(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function approveInboxItemById(inboxId) {
  const inboxSheet = getOrCreateSheet(SHEET_INBOX, INBOX_HEADERS);
  const rows = inboxSheet.getDataRange().getValues();
  if (rows.length <= 1) return null;

  const keys = rows[0];
  const idIdx = keys.indexOf('id');
  const statusIdx = keys.indexOf('status');

  for (let r = 1; r < rows.length; r++) {
    if (String(rows[r][idIdx]) === String(inboxId)) {
      const obj = {};
      keys.forEach((k, i) => { obj[k] = rows[r][i]; });

      if (String(obj.status) !== 'approved') {
        inboxSheet.getRange(r + 1, statusIdx + 1).setValue('approved');
        const actSheet = getOrCreateSheet(SHEET_ACTIVITIES, ACTIVITY_HEADERS);
        const now = new Date().toISOString();
        const newAct = {
          id: `act_${Date.now()}`,
          semester: obj.semester || ACTIVE_HUNTER_SEMESTER,
          muc: obj.muc || '3.1.1',
          program: obj.program || '',
          organizer: obj.organizer || obj.sourceName || '',
          role: obj.role || 'Người tham gia',
          points: Number(obj.points) || 0,
          status: 'planned',
          date: obj.date || '',
          time: obj.time || '',
          deadline: obj.deadline || '',
          location: obj.location || '',
          regUrl: obj.regUrl || obj.postUrl || '',
          listTitle: '',
          listUrl: '',
          stt: '',
          imageUrl: '',
          localEvidence: '',
          notes: `Thêm 1 chạm từ bản tin ĐRL (${obj.sourceName || 'Fanpage'})`,
          updatedAt: now
        };
        actSheet.appendRow(ACTIVITY_HEADERS.map((h) => newAct[h] !== undefined ? newAct[h] : ''));
      }
      return obj;
    }
  }
  return null;
}

function sendDailyDigestEmail(items, semester, scoreSummary, meta) {
  const safeItems = Array.isArray(items) ? items : [];
  const recipient = DIGEST_EMAIL || Session.getEffectiveUser().getEmail();
  if (!recipient) return false;

  const webAppUrl = ScriptApp.getService().getUrl();
  const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
  const subject = safeItems.length > 0
    ? `[ĐRL UMP] Bản tin ${todayStr}: ${safeItems.length} hoạt động mới (${semester})`
    : `[ĐRL UMP] Bản tin ${todayStr}: Không có hoạt động mới (${semester})`;

  const scoreLine = scoreSummary
    ? `Điểm hiện tại (${semester}): <strong>${scoreSummary.grandTotal}/100đ</strong> (P1:${scoreSummary.p1}/20 • P2:${scoreSummary.p2}/25 • P3:${scoreSummary.p3}/20 • P4:${scoreSummary.p4}/25 • P5:${scoreSummary.p5}/10)`
    : '';

  const emptyStateHtml = `
    <div style="border:1px solid #e2e8f0;border-radius:14px;padding:18px;margin-bottom:12px;background:#ffffff;text-align:center;">
      <div style="font-size:15px;font-weight:700;color:#065f46;margin-bottom:6px;">✅ Hệ thống vẫn đang quét đều đặn!</div>
      <div style="font-size:13.5px;color:#475569;">
        Hôm nay đã kiểm tra <strong>${(meta && meta.sourceCount) || 'tất cả'} Fanpage</strong> (${(meta && meta.rawPostCount) || 0} bài viết mới) nhưng chưa có thông báo hoạt động ĐRL nào cần đăng ký.
      </div>
    </div>
  `;

  const cardsHtml = safeItems.length === 0 ? emptyStateHtml : safeItems.map((item) => {
    const approveUrl = `${webAppUrl}?action=approveInbox&id=${encodeURIComponent(item.id)}&pin=${encodeURIComponent(PIN_SECRET)}`;
    const isUrgent = String(item.priorityTag || '').includes('GẤP');
    const isHigh = String(item.priorityTag || '').includes('ƯU TIÊN');
    const badgeBg = isUrgent ? '#fee2e2' : isHigh ? '#fef3c7' : '#ecfdf5';
    const badgeColor = isUrgent ? '#b91c1c' : isHigh ? '#b45309' : '#065f46';

    return `
      <div style="border:1px solid #e2e8f0;border-radius:14px;padding:14px;margin-bottom:12px;background:#ffffff;">
        <div style="margin-bottom:6px;">
          <span style="display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;background:${badgeBg};color:${badgeColor};">${escapeHtml(item.priorityTag)}</span>
          <span style="display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;background:#f1f5f9;color:#334155;margin-left:4px;">Mục ${escapeHtml(item.muc)} • +${Number(item.points) || 0}đ</span>
        </div>
        <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:4px;">${escapeHtml(item.program)}</div>
        <div style="font-size:13px;color:#475569;margin-bottom:6px;">
          🏛️ ${escapeHtml(item.sourceName)}
          ${item.date ? ` • 📅 ${escapeHtml(item.date)}${item.time ? ' ' + escapeHtml(item.time) : ''}` : ''}
          ${item.deadline ? ` • ⏰ Hạn ĐK: <strong>${escapeHtml(item.deadline)}</strong>` : ''}
          ${item.location ? ` • 📍 ${escapeHtml(item.location)}` : ''}
        </div>
        <div style="font-size:12.5px;color:#065f46;background:#f0fdf4;padding:7px 10px;border-radius:8px;margin-bottom:10px;">
          💡 ${escapeHtml(item.capAdvice)}${item.urgencyReason ? ` (${escapeHtml(item.urgencyReason)})` : ''}
        </div>
        <div>
          ${item.regUrl ? `<a href="${escapeHtml(item.regUrl)}" style="display:inline-block;padding:8px 13px;border-radius:9px;background:#0284c7;color:#fff;text-decoration:none;font-size:13px;font-weight:600;margin-right:6px;">🔗 Mở Link ĐK</a>` : ''}
          ${item.postUrl ? `<a href="${escapeHtml(item.postUrl)}" style="display:inline-block;padding:8px 13px;border-radius:9px;background:#f1f5f9;color:#0f172a;text-decoration:none;font-size:13px;font-weight:600;margin-right:6px;">📄 Bài viết FB</a>` : ''}
          <a href="${escapeHtml(approveUrl)}" style="display:inline-block;padding:8px 13px;border-radius:9px;background:#0a6e52;color:#fff;text-decoration:none;font-size:13px;font-weight:600;">➕ Lưu vào App ĐRL</a>
        </div>
      </div>
    `;
  }).join('');

  const htmlBody = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;background:#f4f7f6;padding:16px;">
      <div style="background:#0a6e52;color:#fff;padding:16px 18px;border-radius:14px;margin-bottom:14px;">
        <div style="font-size:17px;font-weight:800;">🎯 Bản tin Săn ĐRL UMP — ${todayStr}</div>
        <div style="font-size:13px;margin-top:4px;color:#d1fae5;">${scoreLine}</div>
      </div>
      ${cardsHtml}
      <div style="text-align:center;margin-top:14px;font-size:12.5px;color:#64748b;">
        <a href="${PWA_URL}" style="color:#0a6e52;font-weight:600;">Mở App ĐRL UMP trên điện thoại</a> • Quản lý danh sách Fanpage tại tab <strong>Sources</strong> trong Google Sheet.
      </div>
    </div>
  `;

  MailApp.sendEmail({
    to: recipient,
    subject: subject,
    htmlBody: htmlBody
  });
  return true;
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (!verifyPin(params.pin)) {
    if (params.action === 'approveInbox') {
      return htmlResponse('Sai mã PIN', '<h3>❌ Sai mã PIN truy cập</h3>');
    }
    return jsonResponse({ error: 'Sai mã PIN truy cập.' });
  }

  const action = params.action || 'list';

  if (action === 'approveInbox') {
    const approved = approveInboxItemById(params.id);
    if (!approved) {
      return htmlResponse('Không tìm thấy', '<h3>⚠️ Không tìm thấy mục này trong Inbox</h3>');
    }
    return htmlResponse(
      'Đã lưu vào App ĐRL',
      `<h2 style="color:#0a6e52;margin-top:0;">✅ Đã lưu vào App ĐRL!</h2>
       <p style="font-size:14px;color:#334155;"><strong>${escapeHtml(approved.program)}</strong><br/>Mục ${escapeHtml(approved.muc)} • +${Number(approved.points) || 0}đ (Trạng thái: Sắp mở)</p>
       <a href="${PWA_URL}" style="display:inline-block;margin-top:10px;padding:10px 18px;background:#0a6e52;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;">Mở App ĐRL UMP</a>`
    );
  }

  const actSheet = getOrCreateSheet(SHEET_ACTIVITIES, ACTIVITY_HEADERS);
  const srcSheet = getOrCreateSheet(SHEET_SOURCES, SOURCE_HEADERS, DEFAULT_SOURCES);
  const inboxSheet = getOrCreateSheet(SHEET_INBOX, INBOX_HEADERS);

  const activities = sheetToObjects(actSheet, ['points']).filter((x) => x.id || x.program);
  const sources = sheetToObjects(srcSheet);
  const inbox = sheetToObjects(inboxSheet, ['points']).filter((x) => x.status === 'new');

  if (action === 'hunterContext') {
    const seenSheet = getOrCreateSheet(SHEET_SEEN, SEEN_HEADERS);
    const seenRows = seenSheet.getDataRange().getValues();
    const seenIds = seenRows.slice(1).map((r) => String(r[0])).filter(Boolean);
    return jsonResponse({
      ok: true,
      activeSemester: ACTIVE_HUNTER_SEMESTER,
      activities,
      sources,
      seenIds
    });
  }

  return jsonResponse({ ok: true, activities, inbox, sources });
}

function doPost(e) {
  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ error: 'Dữ liệu JSON không hợp lệ.' });
  }

  if (!verifyPin(payload.pin)) {
    return jsonResponse({ error: 'Sai mã PIN truy cập.' });
  }

  if (payload.action === 'syncAll') {
    const activities = Array.isArray(payload.activities) ? payload.activities : [];
    const sheet = getOrCreateSheet(SHEET_ACTIVITIES, ACTIVITY_HEADERS);
    sheet.clearContents();
    sheet.appendRow(ACTIVITY_HEADERS);

    const now = new Date().toISOString();
    if (activities.length > 0) {
      const matrix = activities.map((item) =>
        ACTIVITY_HEADERS.map((h) => {
          if (h === 'updatedAt') return now;
          if (h === 'points') return Number(item[h]) || 0;
          return item[h] !== undefined && item[h] !== null ? String(item[h]) : '';
        })
      );
      sheet.getRange(2, 1, matrix.length, ACTIVITY_HEADERS.length).setValues(matrix);
    }

    return jsonResponse({ ok: true, count: activities.length, syncedAt: now });
  }

  if (payload.action === 'sendTestDigest') {
    const inboxSheet = getOrCreateSheet(SHEET_INBOX, INBOX_HEADERS);
    let items = sheetToObjects(inboxSheet, ['points']).filter((x) => x.status === 'new');
    if (!items.length) {
      items = [{
        id: 'test_sample_1',
        semester: ACTIVE_HUNTER_SEMESTER,
        sourceName: 'CLB Quan hệ Quốc tế Trường Dược (PIRC)',
        muc: '1.2.1',
        points: 1,
        program: '[BÀI TEST EMAIL] Workshop Học thuật mẫu — Kiểm tra bản tin 20h00',
        date: '2027-03-20',
        time: '18:00',
        deadline: '2027-03-18',
        location: 'Giảng đường 3B - Trường Dược',
        regUrl: PWA_URL,
        priorityTag: '🔥 ƯU TIÊN CAO',
        urgencyReason: 'Email kiểm thử hệ thống Smart ĐRL Hunter',
        capAdvice: 'Mục 1.2 đang cần tích lũy để mở khóa thưởng +2đ ở Mục 1.5.'
      }];
    }
    const emailSent = sendDailyDigestEmail(items, ACTIVE_HUNTER_SEMESTER, null);
    return jsonResponse({
      ok: true,
      emailSent,
      recipient: DIGEST_EMAIL || Session.getEffectiveUser().getEmail(),
      itemCount: items.length
    });
  }

  if (payload.action === 'saveInboxAndEmail') {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const newSeenIds = Array.isArray(payload.newSeenIds) ? payload.newSeenIds : [];
    const now = new Date().toISOString();

    if (newSeenIds.length > 0) {
      const seenSheet = getOrCreateSheet(SHEET_SEEN, SEEN_HEADERS);
      const seenMatrix = newSeenIds.map((id) => [String(id), now]);
      seenSheet.getRange(seenSheet.getLastRow() + 1, 1, seenMatrix.length, 2).setValues(seenMatrix);
    }

    if (items.length > 0) {
      const inboxSheet = getOrCreateSheet(SHEET_INBOX, INBOX_HEADERS);
      const inboxMatrix = items.map((item) =>
        INBOX_HEADERS.map((h) => {
          if (h === 'createdAt') return now;
          if (h === 'points') return Number(item[h]) || 0;
          return item[h] !== undefined && item[h] !== null ? String(item[h]) : '';
        })
      );
      inboxSheet.getRange(inboxSheet.getLastRow() + 1, 1, inboxMatrix.length, INBOX_HEADERS.length).setValues(inboxMatrix);
    }

    const emailSent = sendDailyDigestEmail(
      items,
      payload.semester || ACTIVE_HUNTER_SEMESTER,
      payload.scoreSummary,
      { sourceCount: payload.sourceCount, rawPostCount: payload.rawPostCount }
    );

    return jsonResponse({ ok: true, savedInbox: items.length, emailSent });
  }

  if (payload.action === 'updateInboxStatus') {
    const inboxId = String(payload.id || '');
    const newStatus = String(payload.status || 'dismissed');
    if (newStatus === 'approved') {
      const approved = approveInboxItemById(inboxId);
      return jsonResponse({ ok: Boolean(approved) });
    }
    const inboxSheet = getOrCreateSheet(SHEET_INBOX, INBOX_HEADERS);
    const rows = inboxSheet.getDataRange().getValues();
    const idIdx = rows[0].indexOf('id');
    const statusIdx = rows[0].indexOf('status');
    for (let r = 1; r < rows.length; r++) {
      if (String(rows[r][idIdx]) === inboxId) {
        inboxSheet.getRange(r + 1, statusIdx + 1).setValue(newStatus);
        return jsonResponse({ ok: true });
      }
    }
    return jsonResponse({ ok: false, error: 'Không tìm thấy Inbox ID' });
  }

  if (payload.action === 'uploadEvidence') {
    const sem = String(payload.semester || '26-27.HK1').replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = String(payload.fileName || `mc_${Date.now()}.jpg`);
    const mimeType = String(payload.mimeType || 'image/jpeg');
    const bytes = Utilities.base64Decode(String(payload.base64 || ''));
    const blob = Utilities.newBlob(bytes, mimeType, fileName);

    const root = getOrCreateFolder(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER);
    const semFolder = getOrCreateFolder(root, sem);
    const file = semFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    const fileId = file.getId();
    const viewUrl = `https://drive.google.com/uc?export=view&id=${fileId}`;
    return jsonResponse({ ok: true, fileId, url: viewUrl });
  }

  return jsonResponse({ error: 'Action không được hỗ trợ.' });
}

/**
 * Hàm dùng cho Trình kích hoạt theo thời gian (Time-driven Trigger) của Google Apps Script
 * lúc 20h00-21h00 hằng ngày: chủ động gọi GitHub Actions chạy workflow ngay lập tức,
 * không phụ thuộc vào bộ cron hay bị trễ/bỏ qua của GitHub.
 */
function triggerGithubHunter() {
  if (!GITHUB_PAT) {
    throw new Error('Chưa điền GITHUB_PAT trong Code.gs');
  }
  const url = `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${GITHUB_WORKFLOW_FILE}/dispatches`;
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: `Bearer ${GITHUB_PAT}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ ref: 'main' }),
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  if (code !== 204) {
    throw new Error(`GitHub dispatch lỗi HTTP ${code}: ${res.getContentText()}`);
  }
  Logger.log('✅ Đã kích hoạt GitHub Actions Daily UMP DRL Digest thành công!');
}
