import {
  MUC_ORDER,
  MUC_META,
  STATUS_META,
  normalizeVi,
  calculateScores,
  parseAnnouncementText,
  sortByMucOrder,
  generateFormCopyBlocks,
  toSkillMatchesJson
} from './scoring.js';
import { downloadIcs, buildGoogleCalendarUrl } from './calendar.js';
import {
  loadState,
  saveState,
  syncPull,
  syncPush,
  uploadEvidenceImage,
  updateInboxStatus
} from './storage.js';

let state = null;
let activeTab = 'dashboard';
let statusFilter = 'all';
let pendingUploadFile = null; // { fileName, mimeType, base64 }

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove('show'), 2600);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getSemesterActivities(sem = state.activeSemester) {
  return state.activities.filter((a) => (a.semester || state.activeSemester) === sem);
}

function switchTab(tabName) {
  activeTab = tabName;
  $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  if (tabName === 'export') renderExportTab();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function populateSelects() {
  const semSel = $('#semesterSelect');
  const fSem = $('#fSemester');
  const optionsHtml = state.semesters
    .map((s) => `<option value="${escapeHtml(s)}"${s === state.activeSemester ? ' selected' : ''}>${escapeHtml(s)}</option>`)
    .join('');
  semSel.innerHTML = optionsHtml;
  fSem.innerHTML = optionsHtml;

  const mucFilter = $('#mucFilterSelect');
  const fMuc = $('#fMuc');
  const mucOpts = MUC_ORDER.map((m) => `<option value="${m}">${m} — ${escapeHtml(MUC_META[m].label)}</option>`).join('');
  mucFilter.innerHTML = `<option value="all">Tất cả Mục ĐRL</option>` + mucOpts;
  fMuc.innerHTML = mucOpts;
  updateMucHint();
}

function updateMucHint() {
  const m = $('#fMuc').value || '3.1.1';
  const meta = MUC_META[m];
  $('#mucHintText').textContent = meta ? `Phần ${meta.part} • ${meta.hint}` : '';
}

function renderSyncStatus() {
  const hasApi = Boolean(state.sync?.apiUrl);
  $('#syncDot').classList.toggle('online', hasApi);
  $('#syncLabel').textContent = hasApi ? 'Cloud' : 'Offline';
  $('#syncApiUrl').value = state.sync?.apiUrl || '';
  $('#syncPin').value = state.sync?.pin || '';
  if (hasApi && state.sync.lastSyncAt) {
    $('#syncLastInfo').textContent = `Đã kết nối Google Sheets • Đồng bộ gần nhất: ${state.sync.lastSyncAt}`;
  } else if (hasApi) {
    $('#syncLastInfo').textContent = 'Đã lưu URL Apps Script — bấm Kéo hoặc Đẩy để đồng bộ ngay.';
  } else {
    $('#syncLastInfo').textContent = 'Chưa kết nối đám mây — dữ liệu vẫn tự lưu an toàn offline trên máy.';
  }
}

function renderDashboard() {
  const semActs = getSemesterActivities();
  const earned = calculateScores(semActs, state.profile.defaults, { includePlanned: false });
  const projected = calculateScores(semActs, state.profile.defaults, { includePlanned: true });

  const verifiedCount = semActs.filter((a) => a.status === 'verified' || a.status === 'attended').length;
  const upcomingCount = semActs.filter((a) => a.status === 'planned' || a.status === 'registered').length;

  $('#heroEarned').textContent = earned.grandTotal;
  $('#chipVerified').textContent = `Đã đi / Đủ MC: ${verifiedCount}`;
  $('#chipUpcoming').textContent = `Sắp đi / Chờ ĐK: ${upcomingCount}`;
  $('#chipProjected').textContent = `Dự kiến: ${projected.grandTotal}đ`;
  $('#totalActivitiesBadge').textContent = `${semActs.length} hoạt động`;

  const partKeys = ['p1', 'p2', 'p3', 'p4', 'p5'];
  $('#partsContainer').innerHTML = partKeys
    .map((k) => {
      const p = earned.parts[k];
      const pct = Math.min(100, Math.round((p.score / p.cap) * 100));
      const fullClass = p.score >= p.cap ? 'full' : '';
      return `
        <div class="part-item">
          <div class="part-item-head">
            <span>${escapeHtml(p.label)}</span>
            <span>${p.score} / ${p.cap}đ</span>
          </div>
          <div class="part-bar-track">
            <div class="part-bar-fill ${fullClass}" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    })
    .join('');

  const h = earned.hints;
  if (earned.breakdown.bonus12To15 > 0) {
    $('#bonusHintBanner').textContent = `✅ Đạt mốc thưởng 1.2 (${earned.breakdown.raw12}đ ≥ 10đ): đã tự động cộng +2đ vào Mục 1.5! Còn dư khả năng tăng thêm ở Phần 1 (+${h.remP1}đ).`;
  } else {
    $('#bonusHintBanner').textContent = `💡 Săn thêm ${h.need12ForBonus}đ hoạt động học thuật (1.2) để mở khóa +2đ thưởng ở Mục 1.5. Dư địa còn lại: P3 (+${h.remP3}đ), P4 (+${h.remP4}đ), P5 (+${h.remP5}đ).`;
  }

  // Inbox: new posts discovered by Smart DRL Hunter
  const inboxItems = (state.inbox || []).filter((x) => !x.status || x.status === 'new');
  const inboxCard = $('#inboxCard');
  if (inboxItems.length > 0) {
    inboxCard.style.display = 'block';
    $('#inboxCountBadge').textContent = `${inboxItems.length} mới`;
    $('#inboxList').innerHTML = inboxItems
      .map((item) => `
        <article class="act-card">
          <div class="act-head">
            <div class="act-tags">
              <span class="pill badge-planned">${escapeHtml(item.priorityTag || 'Bài mới')}</span>
              <span class="pill pill-muc">Mục ${escapeHtml(item.muc || '3.1.1')}</span>
              <span class="pill pill-pts">+${Number(item.points) || 0}đ</span>
            </div>
          </div>
          <h3 class="act-title">${escapeHtml(item.program)}</h3>
          <div class="act-meta">
            <span>🏛️ ${escapeHtml(item.sourceName || 'Fanpage')}${item.date ? ` • 📅 ${escapeHtml(item.date)}` : ''}${item.deadline ? ` • ⏰ Hạn: ${escapeHtml(item.deadline)}` : ''}</span>
            ${item.capAdvice ? `<span style="color:var(--primary-dark);">💡 ${escapeHtml(item.capAdvice)}</span>` : ''}
          </div>
          <div class="act-actions">
            ${item.regUrl ? `<a class="btn btn-accent" href="${escapeHtml(item.regUrl)}" target="_blank" rel="noopener">🔗 Link ĐK</a>` : ''}
            ${item.postUrl ? `<a class="btn" href="${escapeHtml(item.postUrl)}" target="_blank" rel="noopener">📄 Bài FB</a>` : ''}
            <button class="btn btn-primary" data-inbox-action="approve" data-inbox-id="${escapeHtml(item.id)}" type="button">➕ Lưu (Sắp mở)</button>
            <button class="btn" data-inbox-action="dismiss" data-inbox-id="${escapeHtml(item.id)}" type="button">⏭️ Bỏ qua</button>
          </div>
        </article>
      `)
      .join('');
  } else {
    inboxCard.style.display = 'none';
  }

  // Alerts: upcoming planned/registered + attended missing evidence
  const alerts = semActs.filter((a) => a.status === 'planned' || a.status === 'registered' || (a.status === 'attended' && !a.stt && !a.listUrl && !a.imageUrl && !a.localEvidence));
  if (alerts.length === 0) {
    $('#alertsList').innerHTML = `<div class="empty-state">🎉 Học kỳ ${escapeHtml(state.activeSemester)} hiện chưa có việc trễ hạn hay thiếu minh chứng!</div>`;
  } else {
    $('#alertsList').innerHTML = alerts
      .slice(0, 6)
      .map((a) => renderActivityCardHtml(a))
      .join('');
  }
}

function renderActivityCardHtml(a) {
  const st = STATUS_META[a.status || 'verified'] || STATUS_META.verified;
  const gcalUrl = buildGoogleCalendarUrl(a);
  const dateBits = [
    a.date ? `📅 ${a.date}${a.time ? ' ' + a.time : ''}` : '',
    a.deadline ? `⏰ Hạn ĐK: ${a.deadline}` : '',
    a.location ? `📍 ${a.location}` : ''
  ].filter(Boolean);

  const nextAction =
    a.status === 'planned'
      ? `<button class="btn btn-accent" data-action="advance" data-id="${escapeHtml(a.id)}" type="button">✓ Đã ĐK</button>`
      : a.status === 'registered'
      ? `<button class="btn btn-soft" data-action="advance" data-id="${escapeHtml(a.id)}" type="button">✓ Đã tham gia</button>`
      : a.status === 'attended'
      ? `<button class="btn btn-soft" data-action="advance" data-id="${escapeHtml(a.id)}" type="button">✓ Chốt Đủ MC</button>`
      : '';

  return `
    <article class="act-card" data-id="${escapeHtml(a.id)}">
      <div class="act-head">
        <div class="act-tags">
          <span class="pill pill-muc">Mục ${escapeHtml(a.muc)}</span>
          <span class="pill pill-pts">+${Number(a.points) || 0}đ</span>
          <span class="pill ${st.badgeClass}">${escapeHtml(st.short)}</span>
          ${a.stt ? `<span class="pill pill-muc">${escapeHtml(a.stt)}</span>` : ''}
        </div>
        <div style="display:flex; gap:4px;">
          <button class="btn" style="min-height:28px; padding:3px 9px; font-size:11.5px;" data-action="edit" data-id="${escapeHtml(a.id)}" type="button">Sửa</button>
          <button class="btn btn-danger" style="min-height:28px; padding:3px 9px; font-size:11.5px;" data-action="delete" data-id="${escapeHtml(a.id)}" type="button">Xóa</button>
        </div>
      </div>

      <h3 class="act-title">${escapeHtml(a.program)}</h3>

      <div class="act-meta">
        <span>👤 <strong>${escapeHtml(a.role || 'Người tham gia')}</strong>${a.organizer ? ` • 🏛️ ${escapeHtml(a.organizer)}` : ''}</span>
        ${dateBits.length ? `<span>${escapeHtml(dateBits.join('  |  '))}</span>` : ''}
        ${a.listTitle ? `<span>📄 ${escapeHtml(a.listTitle)}</span>` : ''}
        ${a.notes ? `<span>📝 ${escapeHtml(a.notes)}</span>` : ''}
      </div>

      <div class="act-actions">
        ${nextAction}
        ${a.date || a.deadline ? `<button class="btn" data-action="ics" data-id="${escapeHtml(a.id)}" type="button">📅 Nhắc Lịch (.ics)</button>` : ''}
        ${a.date || a.deadline ? `<a class="btn" href="${escapeHtml(gcalUrl)}" target="_blank" rel="noopener">🗓️ Google Cal</a>` : ''}
        ${a.regUrl ? `<a class="btn btn-accent" href="${escapeHtml(a.regUrl)}" target="_blank" rel="noopener">🔗 Link ĐK</a>` : ''}
        ${a.listUrl ? `<a class="btn btn-soft" href="${escapeHtml(a.listUrl)}" target="_blank" rel="noopener">🔗 Danh sách MC</a>` : ''}
        ${a.imageUrl ? `<a class="btn" href="${escapeHtml(a.imageUrl)}" target="_blank" rel="noopener">🖼️ Xem ảnh</a>` : ''}
        ${!a.imageUrl && a.localEvidence ? `<span class="pill pill-muc">📷 ${escapeHtml(a.localEvidence)}</span>` : ''}
      </div>
    </article>
  `;
}

function renderList() {
  const semActs = getSemesterActivities();
  const q = normalizeVi($('#searchInput').value);
  $('#btnClearSearch').classList.toggle('visible', Boolean($('#searchInput').value));

  const mucF = $('#mucFilterSelect').value;
  const sortMode = $('#sortSelect').value;

  let filtered = semActs.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (mucF !== 'all' && a.muc !== mucF) return false;
    if (!q) return true;
    const hay = normalizeVi(
      `${a.muc} ${a.program} ${a.organizer} ${a.role} ${a.stt} ${a.listTitle} ${a.notes} ${a.location}`
    );
    return hay.includes(q);
  });

  filtered = sortMode === 'muc' ? sortByMucOrder(filtered) : [...filtered].reverse();

  $('#listCountBar').textContent = `Hiển thị ${filtered.length} / ${semActs.length} hoạt động (${state.activeSemester})`;

  if (filtered.length === 0) {
    $('#activityListContainer').innerHTML = `<div class="card empty-state">Không tìm thấy hoạt động khớp với bộ lọc hiện tại.</div>`;
  } else {
    $('#activityListContainer').innerHTML = filtered.map((a) => renderActivityCardHtml(a)).join('');
  }
}

function renderExportTab() {
  const semActs = getSemesterActivities();
  const scores = calculateScores(semActs, state.profile.defaults, { includePlanned: false });
  const { blocks, summaryText } = generateFormCopyBlocks(semActs, scores);

  $('#formsCopyContainer').innerHTML =
    `<div class="copy-block">
      <div class="card-title" style="margin:0;">
        <span>📊 Tổng hợp điểm tự chấm (${escapeHtml(state.activeSemester)})</span>
      </div>
      <pre>${escapeHtml(summaryText)}</pre>
    </div>` +
    blocks
      .map(
        (b, idx) => `
      <div class="copy-block">
        <div class="card-title" style="margin:0;">
          <span>Mục ${b.muc} (${b.subtotal}đ thô)</span>
          <button class="btn btn-soft copy-muc-btn" data-copy-idx="${idx}" type="button" style="min-height: 28px; padding: 3px 10px; font-size: 12px;">
            📋 Copy
          </button>
        </div>
        <pre>${escapeHtml(b.copyText)}</pre>
      </div>
    `
      )
      .join('');

  $('#formsCopyContainer')._summaryText = summaryText;
  $('#formsCopyContainer')._blocks = blocks;
}

function renderAll() {
  populateSelects();
  renderSyncStatus();
  renderDashboard();
  renderList();
  if (activeTab === 'export') renderExportTab();
}

function resetActivityForm() {
  $('#activityForm').reset();
  $('#fId').value = '';
  $('#fSemester').value = state.activeSemester;
  $('#fStatus').value = 'planned';
  $('#fMuc').value = '3.1.1';
  $('#fPoints').value = '2';
  $('#fRole').value = 'Người tham gia';
  $('#formHeading').textContent = '📝 Thêm hoạt động mới';
  $('#evidencePreview').style.display = 'none';
  $('#evidencePreview').src = '';
  pendingUploadFile = null;
  updateMucHint();
}

function fillFormForEdit(id) {
  const item = state.activities.find((a) => a.id === id);
  if (!item) return;
  $('#fId').value = item.id;
  $('#fSemester').value = item.semester || state.activeSemester;
  $('#fStatus').value = item.status || 'verified';
  $('#fMuc').value = MUC_ORDER.includes(item.muc) ? item.muc : '3.1.1';
  $('#fPoints').value = item.points ?? 0;
  $('#fProgram').value = item.program || '';
  $('#fOrganizer').value = item.organizer || '';
  $('#fRole').value = item.role || '';
  $('#fDate').value = item.date || '';
  $('#fTime').value = item.time || '';
  $('#fDeadline').value = item.deadline || '';
  $('#fLocation').value = item.location || '';
  $('#fRegUrl').value = item.regUrl || '';
  $('#fListTitle').value = item.listTitle || '';
  $('#fStt').value = item.stt || '';
  $('#fListUrl').value = item.listUrl || '';
  $('#fImageUrl').value = item.imageUrl || '';
  $('#fNotes').value = item.notes || '';
  $('#formHeading').textContent = '✏️ Chỉnh sửa hoạt động';
  if (item.imageUrl) {
    $('#evidencePreview').src = item.imageUrl;
    $('#evidencePreview').style.display = 'block';
  } else {
    $('#evidencePreview').style.display = 'none';
  }
  pendingUploadFile = null;
  updateMucHint();
  switchTab('add');
}

function compressImageFile(file, maxWidth = 1280, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({
          dataUrl,
          base64: dataUrl.split(',')[1],
          mimeType: 'image/jpeg',
          fileName: `${file.name.replace(/\.[^.]+$/, '')}.jpg`
        });
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const id = $('#fId').value || `act_${Date.now()}`;
  const existing = state.activities.find((a) => a.id === id);

  let imageUrl = $('#fImageUrl').value.trim();
  let localEvidence = existing?.localEvidence || '';

  if (pendingUploadFile) {
    if (state.sync?.apiUrl) {
      try {
        showToast('Đang tải ảnh lên Google Drive...');
        const up = await uploadEvidenceImage(
          state.sync.apiUrl,
          state.sync.pin,
          $('#fSemester').value,
          pendingUploadFile.fileName,
          pendingUploadFile.mimeType,
          pendingUploadFile.base64
        );
        if (up.url) imageUrl = up.url;
      } catch (err) {
        showToast(`Lỗi upload Drive (${err.message}), giữ tên file cục bộ.`);
        localEvidence = pendingUploadFile.fileName;
      }
    } else {
      localEvidence = pendingUploadFile.fileName;
    }
  }

  const record = {
    id,
    semester: $('#fSemester').value || state.activeSemester,
    muc: $('#fMuc').value,
    program: $('#fProgram').value.trim(),
    organizer: $('#fOrganizer').value.trim(),
    role: $('#fRole').value.trim() || 'Người tham gia',
    points: Number($('#fPoints').value) || 0,
    status: $('#fStatus').value,
    date: $('#fDate').value,
    time: $('#fTime').value,
    deadline: $('#fDeadline').value,
    location: $('#fLocation').value.trim(),
    regUrl: $('#fRegUrl').value.trim(),
    listTitle: $('#fListTitle').value.trim(),
    listUrl: $('#fListUrl').value.trim(),
    stt: $('#fStt').value.trim(),
    imageUrl,
    localEvidence,
    notes: $('#fNotes').value.trim()
  };

  if (existing) {
    const idx = state.activities.findIndex((a) => a.id === id);
    state.activities[idx] = record;
    showToast('✅ Đã cập nhật hoạt động!');
  } else {
    state.activities.push(record);
    showToast('✅ Đã lưu hoạt động mới!');
  }

  state.activeSemester = record.semester;
  saveState(state);
  resetActivityForm();
  renderAll();
  switchTab('list');
}

function handleCardAction(e) {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  const idx = state.activities.findIndex((a) => a.id === id);
  if (idx === -1) return;
  const item = state.activities[idx];

  if (action === 'ics') {
    downloadIcs(item);
    showToast('📅 Đã tải file lịch .ics (nhắc trước 1 ngày & 2 giờ)');
  } else if (action === 'edit') {
    fillFormForEdit(id);
  } else if (action === 'delete') {
    if (confirm(`Xóa "${item.program}" khỏi danh sách?`)) {
      state.activities.splice(idx, 1);
      saveState(state);
      renderAll();
      showToast('🗑️ Đã xóa hoạt động.');
    }
  } else if (action === 'advance') {
    const nextMap = { planned: 'registered', registered: 'attended', attended: 'verified' };
    item.status = nextMap[item.status] || 'verified';
    saveState(state);
    renderAll();
    showToast(`✓ Đã chuyển trạng thái -> ${STATUS_META[item.status].label}`);
  }
}

function bindEvents() {
  $$('.nav-btn').forEach((btn) =>
    btn.addEventListener('click', () => switchTab(btn.dataset.tab))
  );

  $('#syncStatusPill').addEventListener('click', () => switchTab('export'));
  $('#btnJumpAdd').addEventListener('click', () => {
    resetActivityForm();
    switchTab('add');
  });

  $('#btnCopyMssv').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.profile.mssv);
      showToast(`📋 Đã copy MSSV ${state.profile.mssv}`);
    } catch {
      showToast(`MSSV của bạn: ${state.profile.mssv}`);
    }
  });

  $('#semesterSelect').addEventListener('change', (e) => {
    state.activeSemester = e.target.value;
    saveState(state);
    renderAll();
  });

  $('#btnAddSemester').addEventListener('click', () => {
    const name = prompt('Nhập mã học kỳ mới (VD: 27-28.HK1):', '27-28.HK1');
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (!state.semesters.includes(clean)) state.semesters.push(clean);
    state.activeSemester = clean;
    saveState(state);
    renderAll();
    showToast(`✅ Đã thêm học kỳ ${clean}`);
  });

  // Search & filters
  $('#searchInput').addEventListener('input', renderList);
  $('#btnClearSearch').addEventListener('click', () => {
    $('#searchInput').value = '';
    renderList();
  });
  $('#statusChipRow').addEventListener('click', (e) => {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;
    statusFilter = chip.dataset.status;
    $$('#statusChipRow .filter-chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderList();
  });
  $('#mucFilterSelect').addEventListener('change', renderList);
  $('#sortSelect').addEventListener('change', renderList);

  // Delegate list, inbox & alert actions
  $('#activityListContainer').addEventListener('click', handleCardAction);
  $('#alertsList').addEventListener('click', handleCardAction);
  $('#inboxList').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-inbox-action]');
    if (!btn) return;
    const action = btn.dataset.inboxAction;
    const id = btn.dataset.inboxId;
    const idx = (state.inbox || []).findIndex((x) => x.id === id);
    if (idx === -1) return;
    const item = state.inbox[idx];

    if (action === 'approve') {
      const sem = item.semester || state.activeSemester;
      if (!state.semesters.includes(sem)) state.semesters.push(sem);
      state.activities.push({
        id: `act_${Date.now()}`,
        semester: sem,
        muc: item.muc || '3.1.1',
        program: item.program || '',
        organizer: item.organizer || item.sourceName || '',
        role: item.role || 'Người tham gia',
        points: Number(item.points) || 0,
        status: 'planned',
        date: item.date || '',
        time: item.time || '',
        deadline: item.deadline || '',
        location: item.location || '',
        regUrl: item.regUrl || item.postUrl || '',
        listTitle: '',
        listUrl: '',
        stt: '',
        imageUrl: '',
        localEvidence: '',
        notes: `Thêm từ Đề xuất Fanpage (${item.sourceName || ''})`
      });
      state.inbox.splice(idx, 1);
      saveState(state);
      renderAll();
      showToast('✅ Đã lưu vào danh sách Sắp mở!');
      updateInboxStatus(state.sync?.apiUrl, state.sync?.pin, id, 'approved').catch(() => {});
    } else if (action === 'dismiss') {
      state.inbox.splice(idx, 1);
      saveState(state);
      renderAll();
      showToast('⏭️ Đã ẩn đề xuất.');
      updateInboxStatus(state.sync?.apiUrl, state.sync?.pin, id, 'dismissed').catch(() => {});
    }
  });

  // Announcement parser
  $('#btnParseAnnouncement').addEventListener('click', () => {
    const raw = $('#pasteAnnouncement').value;
    if (!raw.trim()) {
      showToast('Hãy dán nội dung thông báo trước khi phân tích!');
      return;
    }
    const parsed = parseAnnouncementText(raw);
    if (parsed.program) $('#fProgram').value = parsed.program;
    if (parsed.date) $('#fDate').value = parsed.date;
    if (parsed.time) $('#fTime').value = parsed.time;
    if (parsed.deadline) $('#fDeadline').value = parsed.deadline;
    if (parsed.location) $('#fLocation').value = parsed.location;
    if (parsed.regUrl) $('#fRegUrl').value = parsed.regUrl;
    if (parsed.organizer) $('#fOrganizer').value = parsed.organizer;
    if (parsed.muc && MUC_ORDER.includes(parsed.muc)) $('#fMuc').value = parsed.muc;
    if (parsed.role) $('#fRole').value = parsed.role;
    if (parsed.points != null) $('#fPoints').value = parsed.points;
    updateMucHint();
    showToast('✨ Đã tách thông tin! Kiểm tra lại ngày/mục rồi bấm Lưu.');
  });

  // Quick presets
  $('#quickPresetRow').addEventListener('click', (e) => {
    const chip = e.target.closest('.preset-chip');
    if (!chip) return;
    const p = chip.dataset.preset;
    const map = {
      blood: { muc: '4.3', program: 'Hiến máu nhân đạo', role: 'Tình nguyện viên hiến máu', points: 5 },
      cvht: { muc: '5.2', program: 'Tham gia buổi họp lớp với cố vấn học tập', role: 'Người tham gia', points: 1 },
      eportfolio: { muc: '5.2', program: 'Điền hồ sơ điện tử E-portfolio đúng hạn', role: 'Người tham gia', points: 1 },
      ump: { muc: '3.1.2', program: '', role: 'Người tham gia', points: 3 },
      academic: { muc: '1.2.1', program: '', role: 'Người tham gia', points: 1 }
    };
    const cfg = map[p];
    if (!cfg) return;
    $('#fMuc').value = cfg.muc;
    if (cfg.program) $('#fProgram').value = cfg.program;
    $('#fRole').value = cfg.role;
    $('#fPoints').value = cfg.points;
    updateMucHint();
  });

  $('#fMuc').addEventListener('change', updateMucHint);
  $('#btnResetForm').addEventListener('click', resetActivityForm);
  $('#activityForm').addEventListener('submit', handleFormSubmit);

  $('#fEvidenceFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      pendingUploadFile = compressed;
      $('#evidencePreview').src = compressed.dataUrl;
      $('#evidencePreview').style.display = 'block';
      showToast('📷 Đã nén ảnh sẵn sàng (lưu hoặc đẩy lên Drive).');
    } catch {
      showToast('Không thể đọc file ảnh này.');
    }
  });

  // Export & Sync
  $('#btnSaveSyncConfig').addEventListener('click', () => {
    state.sync.apiUrl = $('#syncApiUrl').value.trim();
    state.sync.pin = $('#syncPin').value.trim();
    saveState(state);
    renderSyncStatus();
    showToast('✅ Đã lưu cấu hình Apps Script.');
  });

  $('#btnSyncPull').addEventListener('click', async () => {
    try {
      showToast('⬇️ Đang tải dữ liệu từ Google Sheets...');
      const res = await syncPull($('#syncApiUrl').value, $('#syncPin').value);
      if (Array.isArray(res.activities)) {
        state.activities = res.activities;
        if (Array.isArray(res.inbox)) state.inbox = res.inbox;
        res.activities.forEach((a) => {
          if (a.semester && !state.semesters.includes(a.semester)) state.semesters.push(a.semester);
        });
        state.sync.apiUrl = $('#syncApiUrl').value.trim();
        state.sync.pin = $('#syncPin').value.trim();
        state.sync.lastSyncAt = new Date().toLocaleString('vi-VN');
        saveState(state);
        renderAll();
        showToast(`✅ Đã đồng bộ ${res.activities.length} hoạt động từ Sheet!`);
      }
    } catch (err) {
      showToast(`❌ Lỗi kéo Sheet: ${err.message}`);
    }
  });

  $('#btnSyncPush').addEventListener('click', async () => {
    try {
      showToast('⬆️ Đang đẩy dữ liệu lên Google Sheets...');
      const apiUrl = $('#syncApiUrl').value.trim();
      const pin = $('#syncPin').value.trim();
      const res = await syncPush(apiUrl, pin, state.activities);
      state.sync.apiUrl = apiUrl;
      state.sync.pin = pin;
      state.sync.lastSyncAt = new Date().toLocaleString('vi-VN');
      saveState(state);
      renderSyncStatus();
      showToast(`✅ Đã đẩy ${res.count ?? state.activities.length} hoạt động lên Sheet!`);
    } catch (err) {
      showToast(`❌ Lỗi đẩy Sheet: ${err.message}`);
    }
  });

  $('#btnDownloadSkillJson').addEventListener('click', () => {
    const semActs = getSemesterActivities();
    const jsonArr = toSkillMatchesJson(semActs);
    const blob = new Blob([JSON.stringify(jsonArr, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `matches_${state.activeSemester.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    showToast('📥 Đã tải file JSON minh chứng!');
  });

  $('#btnBackupAll').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ump_drl_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    showToast('💾 Đã tải bản sao lưu JSON!');
  });

  $('#importBackupFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.activities)) throw new Error('File không hợp lệ');
      state = parsed;
      saveState(state);
      renderAll();
      showToast('✅ Đã khôi phục dữ liệu thành công!');
    } catch (err) {
      showToast(`❌ Lỗi khôi phục: ${err.message}`);
    }
  });

  $('#btnCopySummary').addEventListener('click', async () => {
    const txt = $('#formsCopyContainer')._summaryText || '';
    await navigator.clipboard.writeText(txt);
    showToast('📋 Đã copy Tóm tắt điểm!');
  });

  $('#formsCopyContainer').addEventListener('click', async (e) => {
    const btn = e.target.closest('.copy-muc-btn');
    if (!btn) return;
    const block = $('#formsCopyContainer')._blocks?.[Number(btn.dataset.copyIdx)];
    if (!block) return;
    await navigator.clipboard.writeText(block.copyText);
    showToast(`📋 Đã copy Mục ${block.muc}!`);
  });
}

async function init() {
  let seed = [];
  try {
    const res = await fetch('./data/seed_26_27_hk1.json');
    if (res.ok) seed = await res.json();
  } catch (err) {
    console.warn('Seed fetch failed:', err);
  }

  state = loadState(seed);
  bindEvents();
  resetActivityForm();
  renderAll();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW error:', err));
  }
}

init();
