/**
 * Google Apps Script Backend cho PWA "Săn & Quản lý ĐRL UMP"
 * Lưu dữ liệu vào Google Sheet "Activities" và lưu ảnh minh chứng vào thư mục Google Drive "DRL_UMP_MinhChung".
 *
 * HƯỚNG DẪN ĐỔI MÃ PIN: Sửa dòng PIN_SECRET bên dưới (mặc định là MSSV 511246405).
 */

const PIN_SECRET = '511246405';
const SHEET_NAME = 'Activities';
const DRIVE_ROOT_FOLDER = 'DRL_UMP_MinhChung';

const HEADERS = [
  'id', 'semester', 'muc', 'program', 'organizer', 'role', 'points',
  'status', 'date', 'time', 'deadline', 'location', 'regUrl',
  'listTitle', 'listUrl', 'stt', 'imageUrl', 'localEvidence', 'notes', 'updatedAt'
];

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifyPin(pin) {
  if (!PIN_SECRET) return true;
  return String(pin || '').trim() === PIN_SECRET;
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getOrCreateFolder(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (!verifyPin(params.pin)) {
    return jsonResponse({ error: 'Sai mã PIN truy cập.' });
  }

  const sheet = getOrCreateSheet();
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) {
    return jsonResponse({ ok: true, activities: [] });
  }

  const keys = rows[0];
  const activities = rows.slice(1).map((row) => {
    const obj = {};
    keys.forEach((k, i) => {
      if (k === 'points') obj[k] = Number(row[i]) || 0;
      else obj[k] = row[i] === undefined || row[i] === null ? '' : String(row[i]);
    });
    return obj;
  }).filter((item) => item.id || item.program);

  return jsonResponse({ ok: true, activities });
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
    const sheet = getOrCreateSheet();
    sheet.clearContents();
    sheet.appendRow(HEADERS);

    const now = new Date().toISOString();
    if (activities.length > 0) {
      const matrix = activities.map((item) =>
        HEADERS.map((h) => {
          if (h === 'updatedAt') return now;
          if (h === 'points') return Number(item[h]) || 0;
          return item[h] !== undefined && item[h] !== null ? String(item[h]) : '';
        })
      );
      sheet.getRange(2, 1, matrix.length, HEADERS.length).setValues(matrix);
    }

    return jsonResponse({ ok: true, count: activities.length, syncedAt: now });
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
