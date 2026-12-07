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
// Người nhận việc (v15.6, 07/12/2026 – người dùng: "Đồng chí Hạ Văn thư, kiêm quản trị … vẫn phân công được, với vai trò tên cụ thể,
// còn phân cho tên Quản trị thì không được"): tài khoản loại Quản trị mang họ tên một người cụ thể vẫn được giao việc (chủ trì,
// phối hợp); tài khoản Quản trị chung – họ tên bắt đầu bằng "Quản trị" (vd. "Quản trị hệ thống") – thì không. Quy tắc Firestore kiểm tra lại.
export const quanTriChung = p => p?.role === 'admin' && String(p?.label ?? '').normalize('NFC').trim().toLowerCase().startsWith('quản trị');
export const nhanViec = p => p?.active === true && !quanTriChung(p);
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
// ---- Ô "Sản phẩm theo phụ lục 342" (v15.3, 07/12/2026): gõ mã hoặc tên, hệ thống gợi ý theo danh mục, hoặc để trống;
// kèm thời gian thực hiện tối đa (giờ) theo định mức của danh mục (phút trong catalog.json).
const soGio = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
export const gio = minutes => soGio.format(minutes / 60) + ' giờ';
export const nhanSanPham = p => p ? p.code + ' · ' + p.title : '';
// Chữ trong ô → sản phẩm: mã ở đầu (không phân biệt hoa thường) hoặc đúng nguyên tên. Ô trống → null; không khớp → undefined.
export function timSanPham(text, products) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const ma = s.split(/[\s·]+/)[0].toUpperCase();
  const theoMa = products.find(p => p.code.toUpperCase() === ma);
  if (theoMa) return theoMa;
  const n = normalize(s);
  return products.find(p => normalize(p.title) === n || normalize(nhanSanPham(p)) === n);
}
// Gợi ý theo chữ đang gõ (gõ không dấu cũng được): mã trùng/bắt đầu bằng, tên bắt đầu bằng, rồi chứa đủ các từ.
export function goiYSanPham(text, products, max = 8) {
  const q = normalize(String(text ?? ''));
  if (!q) return [];
  const tu = q.split(' '), lien = q.replaceAll(' ', '');
  const diem = p => {
    const ma = normalize(p.code), maLien = ma.replaceAll(' ', ''), ten = normalize(p.title), chu = ' ' + ma + ' ' + ten + ' ' + normalize(p.group || '');
    if (maLien === lien) return 0;
    if (maLien.startsWith(lien)) return 1;
    if (ten.startsWith(q)) return 2;
    if (tu.every(w => chu.includes(' ' + w))) return 3;
    if (tu.every(w => chu.includes(w))) return 4;
    return 9;
  };
  return products.map(p => [diem(p), p]).filter(x => x[0] < 9)
    .sort((a, b) => a[0] - b[0] || a[1].code.localeCompare(b[1].code)).slice(0, max).map(x => x[1]);
}
// Dòng định mức dưới ô sản phẩm.
export function dinhMuc(p, quantity) {
  if (!p) return 'Chưa gắn sản phẩm (có thể để trống). Chạm vào ô để xem danh mục 342, gõ để tìm.';
  const q = Math.max(1, Math.floor(Number(quantity) || 1)), tong = p.minutes * q;
  return 'Định mức theo danh mục: tối đa ' + gio(p.minutes) + '/sản phẩm' + (q > 1 ? ' · ' + q + ' sản phẩm: tối đa ' + gio(tong) : '') +
    (tong >= 480 ? ' (khoảng ' + Math.ceil(tong / 480) + ' ngày làm việc)' : '') + '.';
}
// Báo hoàn thành (v15.5): ô "Sản phẩm" của người chủ trì nhận chữ (số, tên văn bản) hoặc liên kết, có thể để trống (Văn thư điền số
// văn bản khi duyệt). Liên kết lưu ở submission.url; chữ lưu cuối phần tóm tắt sau "Sản phẩm: " (quy tắc Firestore không đổi).
export const SP_DAU = 'Sản phẩm: ';
export function tachSanPham(note) {
  const s = String(note ?? ''), i = s.lastIndexOf(SP_DAU);
  if (i < 0 || (i > 0 && s[i - 1] !== '\n')) return [s, ''];
  return [s.slice(0, i).replace(/\n$/, ''), s.slice(i + SP_DAU.length)];
}export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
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
