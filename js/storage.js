/**
 * Offline-first LocalStorage + đồng bộ Google Sheets & Google Drive qua Apps Script Web App.
 * Dùng Content-Type text/plain;charset=utf-8 cho POST để tránh CORS preflight bị Google Apps Script chặn.
 */

export const STORAGE_KEY = 'ump_drl_tracker_v1';

export const DEFAULT_PROFILE = {
  name: 'Võ Xuân Minh Quân',
  mssv: '511246405',
  lop: 'DCQ2024C',
  to: '29',
  dob: '25062006',
  defaults: { m11: 2, m13: 2, m21: 25, m41: 15 }
};

export const DEFAULT_SEMESTERS = ['26-27.HK1', '26-27.HK2'];

export function createInitialState(seedActivities = []) {
  return {
    version: 1,
    activeSemester: '26-27.HK1',
    semesters: [...DEFAULT_SEMESTERS],
    profile: { ...DEFAULT_PROFILE, defaults: { ...DEFAULT_PROFILE.defaults } },
    sync: {
      apiUrl: '',
      pin: '',
      lastSyncAt: '',
      autoSync: false
    },
    inbox: [],
    activities: Array.isArray(seedActivities) ? seedActivities : []
  };
}

export function loadState(seedActivities = []) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = createInitialState(seedActivities);
      saveState(init);
      return init;
    }
    const parsed = JSON.parse(raw);
    const base = createInitialState(seedActivities);
    return {
      ...base,
      ...parsed,
      profile: {
        ...base.profile,
        ...(parsed.profile || {}),
        defaults: { ...base.profile.defaults, ...(parsed.profile?.defaults || {}) }
      },
      sync: { ...base.sync, ...(parsed.sync || {}) },
      semesters: Array.isArray(parsed.semesters) && parsed.semesters.length ? parsed.semesters : base.semesters,
      inbox: Array.isArray(parsed.inbox) ? parsed.inbox : [],
      activities: Array.isArray(parsed.activities) ? parsed.activities : base.activities
    };
  } catch (err) {
    console.warn('loadState fallback:', err);
    return createInitialState(seedActivities);
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('saveState failed:', err);
  }
}

/**
 * Kéo danh sách hoạt động từ Google Sheets Apps Script Web App.
 */
export async function syncPull(apiUrl, pin) {
  if (!apiUrl) throw new Error('Chưa nhập URL Apps Script Web App.');
  const url = new URL(apiUrl.trim());
  url.searchParams.set('action', 'list');
  if (pin) url.searchParams.set('pin', pin.trim());

  const res = await fetch(url.toString(), { method: 'GET' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

/**
 * Đẩy toàn bộ hoạt động lên Google Sheets Apps Script Web App.
 */
export async function syncPush(apiUrl, pin, activities) {
  if (!apiUrl) throw new Error('Chưa nhập URL Apps Script Web App.');
  const res = await fetch(apiUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'syncAll',
      pin: (pin || '').trim(),
      activities
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

/**
 * Tải ảnh minh chứng lên Google Drive (nén trước khi gọi hàm này), trả về url Drive công khai.
 */
export async function uploadEvidenceImage(apiUrl, pin, semester, fileName, mimeType, base64Data) {
  if (!apiUrl) throw new Error('Chưa nhập URL Apps Script Web App để tải ảnh lên Drive.');
  const res = await fetch(apiUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'uploadEvidence',
      pin: (pin || '').trim(),
      semester: semester || '26-27.HK1',
      fileName,
      mimeType,
      base64: base64Data
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

/**
 * Cập nhật trạng thái bài trong tab Inbox trên Google Sheets (approved / dismissed).
 */
export async function updateInboxStatus(apiUrl, pin, id, status) {
  if (!apiUrl) return { ok: true, localOnly: true };
  const res = await fetch(apiUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'updateInboxStatus',
      pin: (pin || '').trim(),
      id,
      status
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
