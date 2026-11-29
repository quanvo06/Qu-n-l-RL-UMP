/**
 * Tạo file lịch .ics (tương thích iPhone Apple Calendar & Android) và link Google Calendar 1 chạm.
 */

function pad2(n) {
  return String(n).padStart(2, '0');
}

function escapeIcs(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function parseDateAndTime(activity) {
  const dateStr = activity.date || activity.deadline || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const today = new Date();
    return {
      y: today.getFullYear(),
      m: today.getMonth() + 1,
      d: today.getDate(),
      hh: 8,
      mm: 0
    };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  let hh = 8;
  let mm = 0;
  if (activity.time && /^\d{1,2}:\d{2}$/.test(activity.time)) {
    const [th, tm] = activity.time.split(':').map(Number);
    hh = th;
    mm = tm;
  }
  return { y, m, d, hh, mm };
}

function formatIcsLocal({ y, m, d, hh, mm }) {
  return `${y}${pad2(m)}${pad2(d)}T${pad2(hh)}${pad2(mm)}00`;
}

function addHours({ y, m, d, hh, mm }, hours = 2) {
  const dt = new Date(y, m - 1, d, hh + hours, mm, 0);
  return {
    y: dt.getFullYear(),
    m: dt.getMonth() + 1,
    d: dt.getDate(),
    hh: dt.getHours(),
    mm: dt.getMinutes()
  };
}

/**
 * Trả về chuỗi VCALENDAR (.ics) chuẩn với 2 báo thức nhắc trước (1 ngày & 2 giờ).
 */
export function buildIcsContent(activity) {
  const start = parseDateAndTime(activity);
  const end = addHours(start, 2);
  const uid = `${activity.id || Date.now()}@drl-ump.local`;
  const stamp = formatIcsLocal(start);

  const summary = `[ĐRL ${activity.muc} • +${activity.points || 0}đ] ${activity.program}`;
  const descLines = [
    `Mục ĐRL: ${activity.muc}`,
    `Vai trò: ${activity.role || 'Người tham gia'} (${activity.points || 0}đ)`,
    activity.organizer ? `Đơn vị: ${activity.organizer}` : '',
    activity.deadline ? `Hạn ĐK: ${activity.deadline}` : '',
    activity.regUrl ? `Link ĐK: ${activity.regUrl}` : '',
    activity.notes ? `Ghi chú: ${activity.notes}` : ''
  ].filter(Boolean);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UMP DRL Tracker//VN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsLocal(start)}`,
    `DTEND:${formatIcsLocal(end)}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `LOCATION:${escapeIcs(activity.location || 'ĐHYD TP.HCM')}`,
    `DESCRIPTION:${escapeIcs(descLines.join('\n'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Nhắc lịch tham gia hoạt động ĐRL (trước 1 ngày)',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Sắp diễn ra hoạt động ĐRL (trước 2 giờ)',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}

/**
 * Tải xuống file .ics trên trình duyệt (iOS Safari sẽ mở thẳng Apple Calendar).
 */
export function downloadIcs(activity) {
  const content = buildIcsContent(activity);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `DRL-${(activity.muc || 'event').replace(/\./g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Tạo URL thêm nhanh sự kiện vào Google Calendar trên web/app.
 */
export function buildGoogleCalendarUrl(activity) {
  const start = parseDateAndTime(activity);
  const end = addHours(start, 2);
  const dates = `${formatIcsLocal(start)}/${formatIcsLocal(end)}`;
  const text = `[ĐRL ${activity.muc} • +${activity.points || 0}đ] ${activity.program}`;
  const details = [
    `Vai trò: ${activity.role || 'Người tham gia'}`,
    activity.organizer ? `Đơn vị: ${activity.organizer}` : '',
    activity.regUrl ? `Link ĐK: ${activity.regUrl}` : '',
    activity.notes ? `Ghi chú: ${activity.notes}` : ''
  ].filter(Boolean).join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text,
    dates,
    location: activity.location || 'ĐHYD TP.HCM',
    details
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
