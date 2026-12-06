export const roster = [
  ['truongban', 'Trưởng ban', 'leader', 'Trưởng Ban Xây dựng Đảng'],
  ['phoban.tochuc', 'Phó ban Tổ chức', 'deputy', 'Phó Trưởng ban phụ trách tổ chức'],
  ['phoban.tuyengiao', 'Phó ban Tuyên giáo', 'deputy', 'Phó Trưởng ban phụ trách tuyên giáo, dân vận'],
  ['chuyenvien', 'Chuyên viên', 'staff', 'Chuyên viên tổ chức xây dựng Đảng'],
  ['vanthu', 'Văn thư', 'clerk', 'Văn thư kiêm nhiệm'],
];
export const phases = {
  review: 'Cần rà soát', intake: 'Chờ giao việc', assigned: 'Đã giao', active: 'Đang thực hiện',
  submitted: 'Chờ duyệt', returned: 'Trả bổ sung', filing: 'Chờ ghi văn bản', done: 'Đã hoàn thành', cancelled: 'Đã hủy',
};
export const roleNames = { admin: 'Quản trị', leader: 'Trưởng ban', clerk: 'Văn thư', deputy: 'Phó Trưởng ban', staff: 'Cán bộ' };
export const canAssign = user => ['leader', 'admin'].includes(user?.role);
export const canIntake = user => ['clerk', 'admin'].includes(user?.role);
// Viec dang thuc hien: chu tri con bao tien do, nop ket qua duoc.
export const isOpen = phase => ['assigned', 'active', 'returned'].includes(phase);
// Viec da giao nhung chua hoan thanh (ke ca dang cho duyet).
export const isPending = phase => isOpen(phase) || phase === 'submitted';
export const progressOf = task => task.phase === 'done' ? 100 : Number.isInteger(task.progress) && task.progress >= 0 && task.progress < 100 ? task.progress : null;
export const normalize = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const rules = [
  [/\bbao cao (6 thang|sau thang|nam|cuoi nam)\b/, 'CX-DSP10'],
  [/\bbao cao (so ket|tong ket|chuyen de)\b/, 'CX-DSP11'],
  [/\bbao cao (tuan|thang|quy|dot xuat ngan)\b/, 'CX-DSP09'],
  [/\b(ho so |thu tuc )?ket nap dang vien\b/, 'CX-DSD01'],
  [/\bchuyen sinh hoat dang\b/, 'CX-DSD02'],
  [/\b(cap doi|cap lai) the dang vien\b/, 'CX-DSD03'],
  [/\b(ho so )?kiem tra giam sat chuyen de\b/, 'CX-DSD07'],
  [/\b(ke hoach|chuong trinh|huong dan) (dinh ky|pham vi hep)\b/, 'CX-DSP07'],
  [/\b(ke hoach|chuong trinh|phuong an) chuyen de\b/, 'CX-DSP08'],
  [/\bho tro ky thuat\b/, 'CX-DSP58'],
];
export function matchProduct(title, products) {
  const text = normalize(title);
  const possible = products.filter(p => !p.code.startsWith('CXMT'));
  const phrase = ' ' + text + ' ';
  const matches = new Set(possible.filter(p => phrase.includes(' ' + normalize(p.code) + ' ') ||
    (normalize(p.title).split(' ').length >= 3 && phrase.includes(' ' + normalize(p.title) + ' '))).map(p => p.code));
  for (const [pattern, code] of rules) if (pattern.test(text)) matches.add(code);
  return matches.size === 1 ? possible.find(p => matches.has(p.code)) : undefined;
}
export function proposedDeadline(start, minutes) {
  const date = new Date(start);
  // Mot phan ngay lam viec tinh mot ngay. Ngay lam viec dau tien la ngay thu nhat.
  let remaining = Math.max(1, Math.ceil(minutes / 480));
  while (true) {
    if (![0, 6].includes(date.getUTCDay()) && --remaining === 0) return date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
  }
}
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export function milestone(task, kind) {
  if (kind === 'assigned') return task.assigned;
  if (kind === 'deadline') return task.deadline;
  if (kind === 'finished') return task.phase === 'done' ? task.finished : '';
  return task.received || task.assigned;
}
export const completionLabels = {
  early: 'Vượt tiến độ', onTime: 'Hoàn thành đúng hạn', late: 'Trễ hạn', unknown: 'Hoàn thành thiếu mốc',
};
export function completion(task) {
  if (task.phase !== 'done') return null;
  const daysBetween = (start, end) => start && end ? (Date.parse(end) - Date.parse(start)) / 86_400_000 : NaN;
  const days = daysBetween(task.assigned, task.finished);
  const difference = daysBetween(task.deadline, task.finished);
  return {
    days: Number.isInteger(days) && days >= 0 ? days : null,
    difference: Number.isInteger(difference) ? difference : null,
    status: !Number.isInteger(difference) ? completionLabels.unknown :
      difference < 0 ? completionLabels.early : difference > 0 ? completionLabels.late : completionLabels.onTime,
  };
}

export function boardPeriod(query, today) {
  const kind = query.get('period');
  if (!['week', 'month', 'year'].includes(kind)) return { kind: 'all', date: today };
  const requested = query.get('date') || '';
  const input = new Date(requested);
  const valid = /^[1-9]\d{3}-\d{2}-\d{2}$/.test(requested) && Number.isFinite(input.getTime()) && input.toISOString().slice(0, 10) === requested;
  const date = valid ? requested : today;
  const start = new Date(date), end = new Date(date);
  if (kind === 'week') {
    const daysSinceMonday = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - daysSinceMonday);
    end.setTime(start.getTime() + 6 * 86_400_000);
  } else if (kind === 'month') {
    start.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
  } else {
    start.setUTCMonth(0, 1);
    end.setUTCMonth(11, 31);
  }
  const iso = day => day.toISOString().slice(0, 10);
  const from = iso(start), to = iso(end);
  start.setUTCDate(start.getUTCDate() - 1);
  end.setUTCDate(end.getUTCDate() + 1);
  return { kind, date, from, to, previous: iso(start), next: iso(end) };
}

export function withinBoardPeriod(assigned, period) {
  return period.kind === 'all' || !!assigned && assigned >= period.from && assigned <= period.to;
}
