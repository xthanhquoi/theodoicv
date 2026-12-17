import { phases, isOpen, isPending, proposedDeadline, completion, completionLabels, progressOf, roleNames, addDays, gio, nhanSanPham, timSanPham, dinhMuc, tachSanPham, quanTriChung, nhanViec, congDoan, thoiLuong, khoang, thoiGianBuoc, tongTuGiao, TRANG_THAI_PHAN, tomTatPhoiHop, DO_MAT, laViecMat, kyQuy, tenGon, chucGon } from './workflow.mjs?v=16.5';
import { actionsFor, isOwner, isPartner } from './model.mjs?v=16.5';
import { icon, sticker, art } from './icons.mjs?v=16.5';
export const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const attr = (key, value) => value ? ' ' + key : '';
const option = (v, label, selected) => `<option value="${e(v)}"${attr('selected', v === selected)}>${e(label)}</option>`;
const input = (label, name, value, type = 'text', required = false, extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${e(value)}"${attr('required', required)}${extra}></label>`;
const area = (label, name, value, required = false, extra = '') => `<label>${label}<textarea name="${name}" rows="3"${attr('required', required)}${extra}>${e(value)}</textarea></label>`;
const select = (label, name, options) => `<label>${label}<select name="${name}">${options}</select></label>`;
const hidden = (name, value) => `<input type="hidden" name="${name}" value="${e(value)}">`;
const button = (label, style = '', symbol, extra = '') => `<button class="${style}"${extra}>${icon(symbol)}${label}</button>`;
const link = (href, label, style = '', symbol, current) => `<a class="${style}" href="${e(href)}"${current ? ' aria-current="page"' : ''}>${icon(symbol)}${e(label)}</a>`;
const safeUrl = url => /^https?:\/\/[^\s"'<>]+$/i.test(url || '');
const outLink = (url, label) => safeUrl(url) ? `<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${icon('link')}${e(label)}</a>` : e(url);
export const stamp = date => date ? e(date.slice(0, 10).split('-').reverse().join('/')) : '—';
const dayTime = date => { const d = new Date(date); return Number.isFinite(d.getTime()) ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(d) : '—'; };
const filters = ['Chờ giao việc', 'Đã giao', 'Đang thực hiện', 'Trả bổ sung', 'Chờ duyệt', 'Sắp đến hạn', 'Đến hạn hôm nay', 'Quá hạn', 'Thiếu hạn', ...Object.values(completionLabels), 'Đã hủy'];
const brand = '<img class="flag" src="/co-dang.png?v=16.5" alt="Cờ Đảng"><span>Ban Xây dựng Đảng<small>ĐẢNG ỦY XÃ THẠNH QUỚI</small></span>';
export const tone = status => ['Quá hạn', completionLabels.late, 'Trả bổ sung'].includes(status) ? 'red' : ['Thiếu hạn', 'Sắp đến hạn', 'Đến hạn hôm nay', completionLabels.unknown].includes(status) ? 'amber' : [completionLabels.onTime, completionLabels.early, 'Đã hoàn thành'].includes(status) ? 'green' : status === 'Chờ duyệt' ? 'purple' : status === 'Đã hủy' ? 'gray' : 'blue';
export const badge = status => {
  const color = tone(status);
  const symbol = status === completionLabels.early ? 'spark' : status === 'Chờ duyệt' ? 'send' : status === 'Đã hủy' ? 'x' : { green: 'check', red: 'alert', amber: 'clock', blue: 'list', purple: 'send', gray: 'x' }[color];
  return `<span class="badge ${color}">${icon(symbol)}${e(status)}</span>`;
};
const elapsed = result => result?.days == null ? '—' : '<span class="nowrap">' + (result.days === 0 ? 'Trong ngày' : result.days + ' ngày') + '</span>';
const variance = result => result?.difference == null ? '' : result.difference < 0 ? 'Sớm ' + (-result.difference) + ' ngày' : result.difference > 0 ? 'Muộn ' + result.difference + ' ngày' : 'Đúng hạn';
const statusCell = (status, result, phase) => badge(status) + (phase === 'returned' && status !== 'Trả bổ sung' ? ' <span class="tag red">Trả bổ sung</span>' : '') + (result?.difference ? '<br><small>' + e(variance(result)) + '</small>' : '');
const progressCell = task => {
  const value = progressOf(task);
  if (task.phase === 'submitted') return '<span class="tag purple">Đã báo xong</span>';
  return value === null ? '—' : `<span class="task-progress"><progress value="${value}" max="100" aria-label="Tiến độ ${value}%">${value}%</progress><strong>${value}%</strong></span>`;
};
const title = (hint, heading, action = '') => `<div class="title"><div><div class="eyebrow">${hint}</div><h1>${heading}</h1></div>${action}</div>`;
// ---- v15.7: vùng danh sách riêng – mặc định 10 nhiệm vụ mỗi trang, góc dưới bên phải chọn 10/20/30/40/50; danh sách cuộn trong vùng ----
export const CO_TRANG = [10, 20, 30, 40, 50];
export function phanTrang(query, total) {
  const so = CO_TRANG.includes(Number(query.get('so'))) ? Number(query.get('so')) : 10;
  const max = Math.max(1, Math.ceil(total / so));
  const trang = Math.min(max, Math.max(1, Number.parseInt(query.get('trang') || '1', 10) || 1));
  return { so, trang, max, tu: (trang - 1) * so, den: Math.min(total, trang * so) };
}
// Số trang hiện: 1 … 4 5 6 … 9
function soTrang(p) {
  const out = [];
  for (let n = 1; n <= p.max; n++) if (n === 1 || n === p.max || Math.abs(n - p.trang) <= 1) out.push(n); else if (out[out.length - 1] !== '…') out.push('…');
  return out;
}
// den(trang, so) → đường dẫn; noiDung: bảng (đã cắt theo trang)
function vungDanhSach(noiDung, total, p, den, ten = 'nhiệm vụ') {
  const nutTrang = p.max > 1 ? `<nav class="phan-trang" aria-label="Chuyển trang">${p.trang > 1 ? `<a class="trang-nut" href="${e(den(p.trang - 1, p.so))}" aria-label="Trang trước" title="Trang trước">${icon('left')}</a>` : `<span class="trang-nut is-off" aria-hidden="true">${icon('left')}</span>`}${soTrang(p).map(n => n === '…' ? '<span class="trang-cach">…</span>' : `<a class="trang-nut${n === p.trang ? ' is-active' : ''}" href="${e(den(n, p.so))}"${n === p.trang ? ' aria-current="page"' : ''} aria-label="Trang ${n}">${n}</a>`).join('')}${p.trang < p.max ? `<a class="trang-nut" href="${e(den(p.trang + 1, p.so))}" aria-label="Trang sau" title="Trang sau">${icon('right')}</a>` : `<span class="trang-nut is-off" aria-hidden="true">${icon('right')}</span>`}</nav>` : '<span class="phan-trang-trong"></span>';
  return `<div class="vung-ds"><div class="vung-ds-dau">${icon('list')}<span>Hiển thị <b>${total ? p.tu + 1 : 0}–${p.den}</b> trên <b>${total}</b> ${ten}</span>${p.max > 1 ? `<span class="vung-ds-trang">Trang ${p.trang}/${p.max}</span>` : ''}</div>` +
    `<div class="vung-ds-than" tabindex="0" role="region" aria-label="Danh sách ${ten}, cuộn trong vùng">${noiDung}</div>` +
    `<div class="vung-ds-chan">${nutTrang}<div class="so-dong" role="group" aria-label="Số ${ten} mỗi trang"><span>Mỗi trang</span>${CO_TRANG.map(n => `<a class="so-dong-nut${n === p.so ? ' is-active' : ''}" href="${e(den(1, n))}"${n === p.so ? ' aria-current="true"' : ''} title="Hiển thị ${n} ${ten} mỗi trang">${n}</a>`).join('')}</div></div></div>`;
}
// ---- v15.7: mốc thời gian theo công đoạn ----
const lucMs = ms => ms == null ? '—' : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(ms));
const sau = (a, b, chu = '') => { const d = thoiLuong(khoang(a, b)); return d ? '<small class="moc-sau">' + e(chu + d) + '</small>' : ''; };
const toneTT = { chua: 'blue', cu: 'blue', khong: 'gray', dang: 'blue', tra: 'red', xong: 'purple', duyet: 'green' };
const ttPhan = k => `<span class="tag ${toneTT[k]}">${e(TRANG_THAI_PHAN[k])}</span>`;
// Dòng nhỏ dưới tên việc (quản lý xem toàn bộ nhiệm vụ): tình hình phối hợp
const phoiHopNho = t => {
  const s = tomTatPhoiHop(t);
  if (!s || !isPending(t.phase)) return '';
  return `<small class="ph-nho">${icon('users')}Phối hợp ${s.xong}/${s.tong} xong${s.choDuyet ? ' · ' + s.choDuyet + ' chờ chủ trì duyệt' : ''}${s.tra ? ' · ' + s.tra + ' bị trả lại' : ''}</small>`;
};
// v16.5: thời gian một công đoạn (không cộng dồn) kèm tổng từ lúc giao việc trong ngoặc: "6 giờ (tổng 1 ngày 7 giờ)".
// Bọc chung một khối: ô bảng dạng thẻ trên điện thoại là lưới 2 cột, phần tử rời sẽ bị xếp sang cột nhãn.
const tgHtml = (buoc, tong) => { const a = thoiLuong(buoc), b = thoiLuong(tong); return a ? `<span class="tg-buoc">${e(a)}${b ? ` <span class="tg-tong">(tổng ${e(b)})</span>` : ''}</span>` : ''; };
// Thời gian chủ trì (v16.5): công đoạn của chủ trì – từ khi phần phối hợp cuối cùng hoàn thành (không có thì từ lúc giao) đến khi
// báo hoàn thành; tổng từ lúc giao trong ngoặc (giờ máy chủ; việc cũ lấy theo lịch sử)
const thoiGianChuTri = t => { const cd = congDoan(t), ct = cd.chuTri, d = tgHtml(thoiGianBuoc(ct), tongTuGiao(cd, ct?.xong)); return d ? `<small class="moc-sau">Chủ trì: ${d}</small>` : ''; };
// Khung trong: danh sach trong dung tranh khay rong; ket qua tim kiem khong thay giu nhan dan kinh lup.
const empty = (text, symbol = 'inbox') => `<div class="empty">${symbol === 'search' ? sticker(symbol) : art('anh-trong', 'empty-art', true)}<p>${text}</p></div>`;
// Tieu de trang co tranh minh hoa ben trai (Bao cao, Quan tri).
const titleArt = (name, hint, heading, action = '') => `<div class="title has-art"><div class="title-main">${art(name, 'title-art')}<div><div class="eyebrow">${hint}</div><h1>${heading}</h1></div></div>${action}</div>`;
// Bang co nhan cot (data-label) de hien thanh the tren dien thoai; o trong ("—") gan lop blank de an tren the.
const blankCell = x => { const s = String(x ?? '').trim(); return s === '' || s === '—'; };
const table = (head, rows, cls = '') => `<div class="table-wrap"><table class="cards-on-mobile ${cls}"><thead><tr>${head.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((x, i) => `<td data-label="${e(String(head[i]).replace(/<[^>]+>/g, ''))}"${i && blankCell(x) ? ' class="blank"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const boardStages = [
  ['Chờ giao việc', 'inbox', 'blue', t => t.phase === 'intake'],
  ['Đang thực hiện', 'list', 'purple', t => isOpen(t.phase) && t.alert !== 'Quá hạn'],
  ['Quá hạn', 'alert', 'red', t => t.alert === 'Quá hạn'],
  ['Chờ Văn thư duyệt', 'send', 'amber', t => ['filing', 'submitted'].includes(t.phase)],
  ['Đã hoàn thành', 'check', 'green', t => t.phase === 'done'],
];
function viewControl(isBoard, href) {
  return `<nav class="view-control" aria-label="Bố cục nhiệm vụ">${link(href('list'), 'Danh sách', 'quick-filter' + (!isBoard ? ' is-active' : ''), 'list', !isBoard)}
    ${link(href('board'), 'Theo giai đoạn', 'quick-filter' + (isBoard ? ' is-active' : ''), 'grid', isBoard)}</nav>`;
}
function progressBoard(rows, managed, canOpen) {
  const stages = boardStages.filter(([label]) => managed || label !== 'Chờ giao việc');
  return `<div class="stage-board" aria-label="Nhiệm vụ theo giai đoạn">${stages.map(([label, symbol, color, select]) => {
    const tasks = rows.filter(select);
    return `<section class="stage-column ${color}"><h3>${icon(symbol)}${label}<span>${tasks.length}</span></h3>
    ${tasks.length ? `<ol>${tasks.map(t => {
      const result = managed ? completion(t) : t.completion;
      const owner = managed ? t.assignee : t.owner;
      return `<li><span class="stage-code">${e(t.id)}</span>
      ${canOpen(t) ? link('/task?id=' + encodeURIComponent(t.id), t.title, 'stage-title') : '<strong class="stage-title">' + e(t.title) + '</strong>'}
      <div class="stage-meta">${icon('user')}${e(owner || 'Chưa phân công')}</div>
      ${!managed && t.partners ? `<div class="stage-meta">${icon('users')}Phối hợp: ${e(t.partners)}</div>` : ''}
      ${t.deadline ? `<div class="stage-meta">${icon('calendar')}Hạn: ${stamp(t.deadline)}</div>` : ''}
      ${statusCell(t.alert, result, t.phase)}${progressOf(t) !== null || t.phase === 'submitted' ? progressCell(t) : ''}${result ? `<div class="stage-meta">Xong ${stamp(t.finished)} · ${elapsed(result)}</div>` : ''}
      ${t.output ? `<div class="stage-meta">${icon('file')}${e(t.output.number)} · ${e(t.output.title)}</div>` : ''}</li>`;
    }).join('')}</ol>` : '<p class="stage-empty">Chưa có nhiệm vụ</p>'}</section>`;
  }).join('')}</div>`;
}
function cockpit(rows, today, canOpen) {
  const done = rows.filter(t => t.phase === 'done').length, open = rows.filter(t => t.phase !== 'done'), late = open.filter(t => isOpen(t.phase) && t.deadline && t.deadline < today), pct = rows.length ? Math.round(100 * done / rows.length) : 0;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const groups = days.map(d => open.filter(t => t.deadline === d && t.phase !== 'submitted')), max = Math.max(1, ...groups.map(a => a.length));
  const item = t => '<li>' + (canOpen(t) ? link('/task?id=' + encodeURIComponent(t.id), t.title) : e(t.title)) + '<small>' + e(t.assignee || t.owner || 'Chờ phân công') + ' · ' + stamp(t.deadline) + '</small></li>';
  const stats = [['Đã xong', done, 'check'], ['Còn lại', open.length, 'list'], ['Quá hạn', late.length, 'alert']];
  return '<section class="flight" aria-label="Tiến độ trong bộ lọc"><div class="gauge"><div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" stroke="#ffffff28" stroke-width="9" fill="none"/><circle class="sweep" cx="60" cy="60" r="50" stroke="#6ee7c1" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="' + pct + ' 100" transform="rotate(-90 60 60)" fill="none"/></svg><b>' + (rows.length ? pct + '%' : '—') + '</b></div><div><small>TIẾN ĐỘ HOÀN THÀNH</small><h2>' + rows.length + ' nhiệm vụ</h2><span>Trong bộ lọc hiện tại</span></div><div class="totals">' + stats.map(([k, n, i]) => '<div>' + icon(i) + ' <b>' + n + '</b><small>' + k + '</small></div>').join('') + '</div></div><div class="agenda"><h2>' + icon('calendar') + ' Hạn xử lý trong 7 ngày tới</h2><small>Chọn ngày để xem các việc chưa hoàn thành</small><div class="weekline">' + days.map((d, i) => '<details name="dueDay"><summary aria-label="' + stamp(d) + ' · ' + groups[i].length + ' việc"><span>' + (i ? ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(d).getUTCDay()] : 'Hôm nay') + '</span><b>' + d.slice(8) + '/' + d.slice(5, 7) + '</b><progress value="' + groups[i].length + '" max="' + max + '"></progress><strong>' + groups[i].length + '</strong></summary><div class="dayList"><b>Hạn ' + stamp(d) + '</b>' + (groups[i].length ? '<ul>' + groups[i].map(item).join('') + '</ul>' : ' · Không có việc đến hạn') + '</div></details>').join('') + '</div>' + (late.length ? '<details class="lateList"><summary>' + late.length + ' việc đã quá hạn · Xem chi tiết</summary><ul>' + late.map(item).join('') + '</ul></details>' : '') + '</div></section>';
}
function focusPanel(rows, href) {
  const priority = ['Quá hạn', 'Đến hạn hôm nay', 'Sắp đến hạn'];
  const urgent = rows.filter(t => priority.includes(t.alert))
    .sort((a, b) => priority.indexOf(a.alert) - priority.indexOf(b.alert) || a.deadline.localeCompare(b.deadline));
  const intake = rows.filter(t => t.phase === 'intake').sort((a, b) => a.received.localeCompare(b.received));
  const review = rows.filter(t => t.phase === 'submitted').sort((a, b) => (a.submission?.at || '').localeCompare(b.submission?.at || ''));
  return `<div class="focus-grid">${[
    ['Việc cần chú ý', urgent, 'alert', 'amber', 'Chưa có việc đến hạn hoặc quá hạn trong phạm vi đang xem.', null],
    ['Hàng chờ phân công', intake, 'inbox', 'blue', 'Chưa có hồ sơ chờ phân công.', 'Chờ giao việc'],
    ['Chờ Văn thư duyệt', review, 'send', 'purple', 'Chưa có kết quả chủ trì báo hoàn thành.', 'Chờ duyệt'],
  ].map(([name, items, symbol, color, message, status]) => `<section class="panel focus-panel"><div class="focus-heading">${sticker(symbol, color)}<h2>${name}</h2><b>${items.length}</b></div>
    ${items.length ? `<ul>${items.slice(0, 3).map(t => `<li><div>${link('/task?id=' + encodeURIComponent(t.id), t.title, 'stage-title')}<small>${e(t.phase === 'submitted' ? (t.assignee || '') + ' · báo xong ' + (t.submission?.at ? t.submission.at.split('-').reverse().join('/') : '') : t.assignee || 'Tiếp nhận ' + (t.received || '').split('-').reverse().join('/'))}</small></div>
      ${badge(t.alert)}${t.deadline ? `<time datetime="${e(t.deadline)}">${stamp(t.deadline)}</time>` : ''}</li>`).join('')}</ul>` : `<p class="focus-empty">${e(message)}</p>`}
    ${items.length > 3 ? link(href(status ? 'list' : 'board', status), 'Xem tất cả ' + items.length, 'focus-more') : ''}</section>`).join('')}</div>`;
}
function home(c) {
  const all = c.tasks;
  const scope = c.scope || all;
  const query = new URLSearchParams(c.query);
  query.delete('page'); query.delete('trang');
  const isBoard = query.get('view') === 'board';
  const layoutLink = (mode, status = query.get('status')) => {
    const choice = new URLSearchParams(query);
    if (mode === 'board') choice.set('view', mode); else choice.delete('view');
    if (status) choice.set('status', status); else choice.delete('status');
    return '/?' + choice;
  };
  const pg = phanTrang(c.query, all.length);
  const cards =[['Chờ giao việc', 'Chờ giao việc', 'blue', 'inbox'], ['Chờ duyệt', 'Chờ duyệt', 'purple', 'send'], ['Sắp đến hạn', 'Sắp đến hạn', 'amber', 'clock'], ['Đến hạn hôm nay', 'Đến hạn hôm nay', 'amber', 'calendar'], ['Quá hạn', 'Quá hạn', 'red', 'alert'], ['Đúng hạn', 'Hoàn thành đúng hạn', 'green', 'check']];
  const cardLink = status => {
    const choice = new URLSearchParams(query);
    if (status && choice.get('status') !== status) choice.set('status', status); else choice.delete('status');
    return '/?' + choice;
  };
  const pageLink = (n, so) => { const q = new URLSearchParams(query); q.set('so', String(so)); if (n > 1) q.set('trang', String(n)); return '/?' + q; };
  const moves = (c.canIntake ? link('/task?mode=intake', 'Tiếp nhận nhiệm vụ', 'button primary', 'inbox') : '') +
    (c.canAssign ? link('/?status=' + encodeURIComponent('Chờ giao việc'), 'Hàng chờ giao việc', 'button', 'list') : '');
  return `<section class="hero">${title('ĐIỀU HÀNH NỘI BỘ', 'Theo dõi công việc', '<div class="actions">' + moves + '</div>')}
    <div class="hero-meta"><span>${e(c.role)}</span><span>${icon('calendar')}${stamp(c.today)}</span></div></section>` +
    `<div class="cards">${cards.map(([label, status, color, symbol]) => `<a href="${e(cardLink(status))}" class="card ${color}"${query.get('status') === status ? ' aria-current="true"' : ''}><div class="metric-top">${sticker(symbol, color)}<strong>${c.counts[status] || 0}</strong></div><span>${label}</span></a>`).join('')}</div>
    ${cockpit(all, c.today, () => true)}${focusPanel(scope, layoutLink)}
    <section class="panel"><div class="panel-head"><div><h2>${isBoard ? 'Bảng tiến độ nhiệm vụ' : 'Danh sách nhiệm vụ'}</h2><span class="muted">${all.length} nhiệm vụ trong phạm vi đang xem</span></div><div class="list-actions">${viewControl(isBoard, layoutLink)}${link('/bao-cao?' + query, 'Lập báo cáo', 'button', 'download')}</div></div>
    <form class="filters" method="get" action="/">
    ${isBoard ? hidden('view', 'board') : ''}
    ${input('Tìm công việc', 'q', query.get('q'))}
    ${select('Trạng thái', 'status', option('', 'Tất cả', query.get('status')) + filters.map(v => option(v, v, query.get('status'))).join(''))}
    ${select('Người thực hiện', 'person', option('', 'Tất cả', query.get('person')) + c.users.filter(u => !quanTriChung(u)).map(u => option(u.name, u.label, query.get('person'))).join(''))}
    ${select('Mốc báo cáo', 'by', [['received', 'Ngày tiếp nhận'], ['assigned', 'Ngày giao'], ['deadline', 'Hạn nộp'], ['finished', 'Ngày hoàn thành']].map(([k, v]) => option(k, v, query.get('by') || 'received')).join(''))}
    ${input('Từ ngày', 'from', query.get('from'), 'date')}${input('Đến ngày', 'to', query.get('to'), 'date')}
    ${button('Lọc', 'primary', 'search')}${link('/', 'Xóa lọc', 'button')}</form>
    ${isBoard ? progressBoard(all, true, () => true) : all.length ? vungDanhSach(table(['Nhiệm vụ', 'Chủ trì', 'Hạn nộp', 'Trạng thái', 'Tiến độ', 'Ngày hoàn thành', 'Thời gian thực tế'], all.slice(pg.tu, pg.den).map(t => [
      `<small>${e(t.id)}</small>${link('/task?id=' + encodeURIComponent(t.id), t.title, 'task-title')}${phoiHopNho(t)}`,
      e(t.assignee || '—'), stamp(t.deadline), statusCell(t.alert, completion(t), t.phase), progressCell(t), stamp(t.phase === 'done' ? t.finished : ''), elapsed(completion(t)) + thoiGianChuTri(t),
    ])), all.length, pg, pageLink) : empty('Không có nhiệm vụ trong phạm vi bộ lọc.')}</section>`;
}
function transaction(c, action, content, label, className = 'primary', options = {}) {
  return `<form method="post" action="/task" class="stack"${options.confirm ? ` data-confirm="${e(options.confirm)}"` : ''}>${hidden('action', action)}${hidden('id', c.task?.id || '')}${hidden('revision', c.task?.revision || 0)}${content}<div>${button(label, className, options.symbol)}</div></form>`;
}
const panelIcons = { 'Phần phối hợp của bạn': 'users', 'Phần phối hợp': 'users', 'Công đoạn và thời gian thực hiện': 'clock', 'Tiến độ': 'clock', 'Ghi văn bản đầu ra': 'file', 'Lịch sử xử lý': 'history', 'Thông tin văn bản đến': 'inbox', 'Thông tin nhiệm vụ': 'list', 'Duyệt kết quả': 'check', 'Trả bổ sung': 'undo', 'Phân công và hạn nộp': 'users', 'Thông tin giao việc': 'users', 'Cập nhật tiến độ': 'clock', 'Báo tiến độ': 'clock', 'Báo hoàn thành': 'send', 'Đính chính văn bản đầu ra': 'edit', 'Mở lại nhiệm vụ': 'refresh', 'Hủy nhiệm vụ': 'x', 'Kết quả chủ trì báo': 'send' };
const panel = (heading, contents, cls = '') => `<section class="panel inset ${cls}"><h2>${icon(panelIcons[heading])}${heading}</h2>${contents}</section>`;
function task(c) {
  const t = c.task;
  const submitting = c.draft;
  const value = (form, key, fallback) => submitting?.get('action') === form ? submitting.get(key) : fallback;
  const act = actionsFor(c.user, t);
  const intakeMode = !t && act.intake;
  if (intakeMode) {
    // v16.0: độ mật của văn bản đến – văn bản Mật, Tối mật, Tuyệt mật không nhập trích yếu, căn cứ (chỉ lưu số đến trong sổ văn bản mật)
    const muc = Object.prototype.hasOwnProperty.call(DO_MAT, value('intake', 'secrecy', 'thuong')) ? value('intake', 'secrecy', 'thuong') : 'thuong', mat = muc !== 'thuong';
    return title('VĂN THƯ', 'Tiếp nhận nhiệm vụ', link('/', 'Về danh sách', 'button', 'left')) +
    panel('Thông tin văn bản đến', '<p class="muted">Nội dung nhiệm vụ hiện trên Bảng phân công sau khi Trưởng ban giao việc. Chỉ nhập trích yếu được phép chia sẻ trong nội bộ.</p>' + transaction(c, 'intake',
      `<div class="do-mat" data-do-mat>${select('Độ mật của văn bản đến', 'secrecy', Object.entries(DO_MAT).map(([k, v]) => option(k, v, muc)).join(''))}` +
      `<p class="mat-luu-y" data-mat-only${mat ? '' : ' hidden'}>${icon('lock')}<span><b>Văn bản có độ mật:</b> không nhập trích yếu, căn cứ lên hệ thống. Hệ thống chỉ lưu số đến, người chủ trì, thời hạn; nội dung quản lý trên hồ sơ giấy tại Văn thư.</span></p>` +
      `<div data-mat-only${mat ? '' : ' hidden'}>${input('Số đến trong sổ đăng ký văn bản mật', 'soDen', value('intake', 'soDen'), 'text', false, ' maxlength="30" placeholder="Ví dụ: 15/M"' + (mat ? '' : ' disabled'))}</div></div>` +
      `<div data-thuong-only${mat ? ' hidden' : ''}>${input('Số, ký hiệu hoặc căn cứ giao việc', 'reference', value('intake', 'reference'), 'text', !mat, ' maxlength="300"' + (mat ? ' disabled' : ''))}` +
      area('Nội dung nhiệm vụ hoặc sản phẩm cần bàn giao', 'title', value('intake', 'title'), !mat, ' maxlength="2000"' + (mat ? ' disabled' : '')) +
      `<p class="mat-goi-y" data-mat-hint hidden>${icon('alert')}<span>Nội dung có dấu hiệu văn bản mật. Nếu văn bản đến có đóng dấu độ mật, hãy chọn độ mật ở trên và không nhập trích yếu.</span></p></div>` +
      `<div class="pair">${input('Ngày tiếp nhận', 'received', value('intake', 'received', c.today), 'date', true, ' max="' + e(c.today) + '"')}${input('Hạn ghi tại văn bản, nếu có', 'deadline', value('intake', 'deadline'), 'date')}</div>` +
      input('Số lượng sản phẩm', 'quantity', value('intake', 'quantity', 1), 'number', true, ' min="1" max="1000"'),
      'Tiếp nhận và đối chiếu danh mục', 'primary', { symbol: 'inbox' }));
  }
  if (!t) return title('NHIỆM VỤ', 'Không tìm thấy nhiệm vụ', link('/mine', 'Về việc của tôi', 'button', 'left')) + empty('Nhiệm vụ không tồn tại hoặc tài khoản không được xem.', 'search');
  const account = id => c.users.find(u => u.name === id)?.label;
  const owner = isOwner(c.user, t);
  const result = completion(t);
  const p = c.catalog.products.find(p => p.code === t.product);
  const suggested = c.catalog.products.find(p => p.code === t.suggested);
  const last = [...(t.history || [])].reverse();
  const returnedNote = t.phase === 'returned' ? last.find(h => h.event === 'Trả bổ sung') : null;
  let sections = '';
  if (returnedNote) sections += `<section class="panel inset notice red wide"><h2>${icon('undo')}Kết quả được trả để bổ sung</h2><p>${e(returnedNote.detail)}</p><small>${e(returnedNote.by)} · ${e(dayTime(returnedNote.at))}</small></section>`;
  // v16.0: nhiệm vụ theo văn bản có độ mật – không ghi nội dung, tóm tắt, sản phẩm lên hệ thống
  const mat = laViecMat(t);
  if (mat) sections += `<section class="panel inset notice mat wide"><h2>${icon('lock')}Nhiệm vụ theo văn bản có độ mật</h2><p>Hệ thống chỉ theo dõi người chủ trì, thời hạn và tiến độ. Không ghi trích yếu, tóm tắt kết quả, sản phẩm hay liên kết tài liệu lên hệ thống; trao đổi, báo cáo trực tiếp và lưu hồ sơ giấy tại Văn thư.</p></section>`;
  // v16.4: không còn bước "Nhận việc" – được Trưởng ban giao là thực hiện; thời gian thực hiện tính từ lúc giao
  const cd = congDoan(t), me = c.user?.name, partner = isPartner(c.user, t);
  const phMinh = partner ? cd.phoiHop.find(x => x.uid === me) : null;
  sections += panel('Thông tin nhiệm vụ', `<dl>
      <dt>Trạng thái</dt><dd>${badge(t.alert || phases[t.phase])}</dd>
      <dt>Tiến độ</dt><dd>${progressCell(t)}</dd>
      <dt>Chủ trì</dt><dd>${e(t.ownerLabel || account(t.owner) || t.legacyOwner || '—')}${owner ? ' <span class="tag green">Bạn</span>' : ''}</dd>
      <dt>Phối hợp</dt><dd>${e((t.partnerLabels || []).join(', ') || t.legacyPartners || '—')}</dd>
      <dt>Ngày giao</dt><dd>${stamp(t.assigned)}</dd><dt>Hạn nộp</dt><dd>${stamp(t.deadline)}</dd>
      <dt>Văn bản giao việc</dt><dd>${e(t.reference || '—')}</dd>
      ${t.received ? `<dt>Ngày tiếp nhận</dt><dd>${stamp(t.received)}</dd><dt>Hạn văn bản đến</dt><dd>${stamp(t.externalDue)}</dd>` : ''}
      ${t.phase === 'intake' ? `<dt>Đối chiếu tự động</dt><dd>${suggested ? e(suggested.code + ' · ' + suggested.title + ' · tối đa ' + gio(suggested.minutes * t.quantity) + ' theo danh mục') : 'Chờ đối chiếu thủ công'}</dd><dt>Hạn dự kiến</dt><dd>${stamp(t.proposed)}</dd>` : ''}
      <dt>Sản phẩm</dt><dd>${e(p ? p.code + ' · ' + p.title : 'Chưa gắn mã')}</dd>
      <dt>Thời gian tối đa theo danh mục</dt><dd>${t.minutes != null ? e(gio(t.minutes * t.quantity) + (t.quantity > 1 ? ' (' + t.quantity + ' sản phẩm × ' + gio(t.minutes) + ')' : '')) : '—'}</dd>
      <dt>Ngày hoàn thành</dt><dd>${stamp(t.phase === 'done' ? t.finished : '')}</dd>
      ${result ? `<dt>Thời gian thực tế</dt><dd>${elapsed(result)}</dd><dt>So với hạn giao</dt><dd>${e(variance(result) || '—')}</dd>` : ''}
      ${t.output ? `<dt>Văn bản đầu ra</dt><dd><strong>${e(t.output.number)}</strong> · ${stamp(t.output.issued)}<br>${e(t.output.title)}${t.output.url ? '<br>' + outLink(t.output.url, 'Mở văn bản') : ''}</dd>` : ''}</dl>`);
  // v15.7: phần phối hợp của người đang xem (người phối hợp): trạng thái, mốc thời gian, báo hoàn thành phần phối hợp
  if (phMinh && t.phase !== 'cancelled') {
    const k = phMinh.trangThai;
    let body = (k === 'tra' ? `<div class="ph-tra">${icon('undo')}<div><b>Chủ trì trả lại, cần bổ sung:</b><p>${e(phMinh.tra)}</p></div></div>` : '') +
      `<p class="ph-trang-thai">${ttPhan(k)}</p><dl class="moc-dl"><dt>Giao việc</dt><dd>${e(lucMs(phMinh.giao))}</dd>` +
      `<dt>Hoàn thành</dt><dd>${e(lucMs(phMinh.xong))}${sau(phMinh.giao, phMinh.xong, 'thực hiện ')}</dd>${phMinh.duyet ? `<dt>Chủ trì duyệt</dt><dd>${e(lucMs(phMinh.duyet))}${sau(phMinh.xong, phMinh.duyet, 'sau ')}</dd>` : ''}</dl>` +
      (phMinh.ketQua && k !== 'tra' ? `<p class="ph-ket-qua"><b>Kết quả đã báo:</b> ${e(phMinh.ketQua)}</p>` : '');
    if (act.partDone) body += `<p class="muted">Làm xong phần việc được giao thì ${mat ? 'báo trực tiếp với người chủ trì rồi' : 'ghi kết quả và'} bấm <b>Hoàn thành phần phối hợp</b>: phần việc chuyển lên người chủ trì (${e(t.ownerLabel || '—')}) xem và duyệt.</p>` + transaction(c, 'xong-phoi-hop',
      mat ? '' : area('Kết quả phần phối hợp: nội dung đã làm, số văn bản hoặc liên kết sản phẩm', 'ketQua', value('xong-phoi-hop', 'ketQua', phMinh.ketQua || ''), true, ' maxlength="1500"'),
      'Hoàn thành phần phối hợp', 'primary', { symbol: 'send', confirm: 'Báo hoàn thành phần phối hợp? Phần việc chuyển lên người chủ trì xem và duyệt.' });
    else if (k === 'xong') body += `<p class="muted">Đã chuyển lên người chủ trì ${e(t.ownerLabel || '')} xem và duyệt.</p>`;
    else if (!isOpen(t.phase) && k !== 'duyet') body += `<p class="muted">Nhiệm vụ ${t.phase === 'done' ? 'đã hoàn thành' : 'đang ở bước ' + e((phases[t.phase] || t.phase).toLowerCase())}, không cần báo thêm phần phối hợp.</p>`;
    sections += panel('Phần phối hợp của bạn', body);
  }
  if (t.submission && ['submitted', 'returned', 'done'].includes(t.phase)) sections += panel('Kết quả chủ trì báo', `<dl><dt>Ngày hoàn thành</dt><dd>${stamp(t.submission.at)}</dd><dt>Người báo</dt><dd>${e(t.submission.by)}</dd><dt>Tóm tắt</dt><dd>${e(tachSanPham(t.submission.note)[0] || '—')}</dd><dt>Sản phẩm</dt><dd>${t.submission.url ? outLink(t.submission.url, 'Mở sản phẩm') : e(tachSanPham(t.submission.note)[1] || '— (Văn thư điền số văn bản khi duyệt)')}</dd></dl>${t.phase === 'submitted' ? '<p class="muted">Văn thư xem lại sản phẩm và duyệt: đạt thì ghi văn bản đầu ra để hoàn thành; chưa đạt thì trả bổ sung cho người chủ trì.</p>' : ''}`);
  if (act.report) sections += panel('Báo tiến độ', '<p class="muted">Cập nhật tỷ lệ hoàn thành và vướng mắc (nếu có). Tỷ lệ hiện trên Bảng phân công, ghi chú lưu trong lịch sử.</p>' + transaction(c, 'report',
    input('Tiến độ thực hiện (0–99%)', 'progress', value('report', 'progress', t.progress ?? ''), 'number', true, ' min="0" max="99"') +
    (mat ? '' : area('Kết quả đạt được, vướng mắc hoặc đề xuất', 'progressNote', value('report', 'progressNote', ''), false, ' maxlength="1000"')), 'Lưu tiến độ', 'primary', { symbol: 'clock' }));
  // v15.7: người chủ trì xem, duyệt hoặc trả lại phần phối hợp đã báo hoàn thành
  if (owner && cd.phoiHop.some(ph => ph.trangThai !== 'khong') && t.phase !== 'cancelled') {
    const dongPH = cd.phoiHop.map(ph => {
      const cho = ph.trangThai === 'xong' && act.reviewPart;
      const lyDo = submitting?.get('action') === 'tra-phoi-hop' && submitting.get('partner') === ph.uid ? submitting.get('reason') : '';
      return `<li class="ph-dong ${toneTT[ph.trangThai]}"><div class="ph-dau"><b>${e(ph.label)}</b>${ttPhan(ph.trangThai)}</div>` +
        `<small>Giao ${e(lucMs(ph.giao))}${ph.xong ? ' · Hoàn thành ' + e(lucMs(ph.xong)) + (thoiLuong(khoang(ph.giao, ph.xong)) ? ' (' + e(thoiLuong(khoang(ph.giao, ph.xong))) + ' từ khi giao)' : '') : ''}${ph.duyet ? ' · Duyệt ' + e(lucMs(ph.duyet)) : ''}</small>` +
        (ph.ketQua ? `<p class="ph-ket-qua">${e(ph.ketQua)}</p>` : '') + (ph.trangThai === 'tra' ? `<p class="ph-tra-nho">${icon('undo')}Đã trả lại: ${e(ph.tra)}</p>` : '') +
        (cho ? `<div class="ph-duyet">${transaction(c, 'duyet-phoi-hop', hidden('partner', ph.uid), 'Duyệt phần phối hợp', 'primary', { symbol: 'check' })}<details class="ph-tra-lai"${lyDo ? ' open' : ''}><summary>${icon('undo')}Trả lại để bổ sung</summary>${transaction(c, 'tra-phoi-hop', hidden('partner', ph.uid) + area('Nội dung cần bổ sung', 'reason', lyDo, true, ' maxlength="1000"'), 'Trả lại phần phối hợp', 'danger', { symbol: 'undo', confirm: 'Trả lại phần phối hợp này để người phối hợp bổ sung?' })}</details></div>` : '') + '</li>';
    }).join('');
    sections += panel('Phần phối hợp', `<p class="muted">Người phối hợp báo hoàn thành phần việc thì chuyển lên đây để bạn xem và duyệt; chưa đạt thì trả lại để bổ sung. Duyệt xong các phần phối hợp, bạn hoàn thiện sản phẩm rồi Báo hoàn thành nhiệm vụ.</p><ul class="ph-ds">${dongPH}</ul>`, 'wide');
  }
  const tomTat = tomTatPhoiHop(t), chuaXongPH = tomTat ? tomTat.tong - tomTat.xong : 0, choDuyetPH = tomTat?.choDuyet || 0;
  const canhBaoPH = chuaXongPH || choDuyetPH ? 'Còn ' + [chuaXongPH ? chuaXongPH + ' phần phối hợp chưa hoàn thành' : '', choDuyetPH ? choDuyetPH + ' phần phối hợp chờ bạn duyệt' : ''].filter(Boolean).join(', ') + '.' : '';
  if (act.submit) sections += panel('Báo hoàn thành', (canhBaoPH ? `<p class="canh-bao-ph">${icon('alert')}${e(canhBaoPH)}</p>` : '') + '<p class="muted">Khi sản phẩm đã xong, báo hoàn thành để Văn thư xem lại sản phẩm và duyệt: đạt thì ghi văn bản đầu ra, chưa đạt thì trả bổ sung. Ô Sản phẩm ghi số, tên văn bản hoặc dán liên kết; chưa có thì để trống, Văn thư điền số văn bản khi duyệt.</p>' + transaction(c, 'submit',
    input('Ngày hoàn thành sản phẩm', 'submittedAt', value('submit', 'submittedAt', c.today), 'date', true, ' max="' + e(c.today) + '" min="' + e(t.assigned) + '"') +
    (mat ? '<p class="muted">Văn bản mật: hệ thống tự ghi “đã hoàn thành, báo cáo trực tiếp”, không ghi tóm tắt hay sản phẩm.</p>' :
    area('Tóm tắt kết quả', 'submitNote', value('submit', 'submitNote', ''), false, ' maxlength="2000"') +
    input('Sản phẩm: số, tên văn bản hoặc liên kết (Drive, văn bản điện tử…), nếu có', 'submitUrl', value('submit', 'submitUrl', ''), 'text', false, ' maxlength="1000" placeholder="Ví dụ: Tờ trình số … hoặc https://… (để trống nếu chưa có)"')),
    'Báo hoàn thành', 'primary', { symbol: 'send', confirm: (canhBaoPH ? canhBaoPH + ' Vẫn báo hoàn thành nhiệm vụ? ' : 'Báo hoàn thành nhiệm vụ này? ') + 'Việc chuyển sang Chờ duyệt, Văn thư sẽ xem lại sản phẩm và duyệt.' }));
  if (act.assign) {
    const current = (key, fallback = t?.[key]) => value('assign', key, fallback);
    const suggestion = t.phase === 'intake' && c.catalog.products.find(p => p.code === t.suggested);
    const suggestedDue = suggestion ? proposedDeadline(c.today, suggestion.minutes * t.quantity) : '';
    const partners = submitting?.get('action') === 'assign' ? submitting.getAll('partners') : t.partners ?? [];
    const staff = c.users.filter(nhanViec);
    const contents = (mat ? `<p class="mat-luu-y">${icon('lock')}<span>Nội dung theo văn bản mật, không hiển thị và không sửa trên hệ thống. ${e(t.reference || '')}</span></p>` :
      area('Nội dung công việc', 'title', current('title'), true, ' maxlength="2000"') +
      input('Văn bản hoặc nguồn giao', 'reference', current('reference'), 'text', false, ' maxlength="300"')) +
      `<div class="pair">${input('Ngày giao', 'assigned', current('assigned', t.assigned || c.today), 'date', false, ' min="' + e(t.received) + '"')}${input('Hạn nộp', 'deadline', current('deadline', t.deadline || suggestedDue), 'date', true, t.externalDue ? ' max="' + e(t.externalDue) + '"' : '')}</div>` +
      select('Người chủ trì', 'owner', option('', 'Chọn tài khoản', current('owner')) + staff.map(u => option(u.name, u.label + (u.position ? ' · ' + u.position : ''), current('owner'))).join('')) +
      `<fieldset><legend>Người phối hợp</legend><div class="checklist">${staff.map(u => `<label><input name="partners" value="${e(u.name)}" type="checkbox"${attr('checked', partners.includes(u.name))}>${e(u.label)}</label>`).join('') || '<small>Chưa tải danh sách tài khoản.</small>'}</div></fieldset>` +
      productField(c, current('product', nhanSanPham(c.catalog.products.find(p => p.code === (t.product || t.suggested)))), current('quantity') ?? 1) +
      input('Số lượng sản phẩm', 'quantity', current('quantity') ?? 1, 'number', false, ' min="1" max="1000"') +
      (t.phase !== 'intake' ? input('Lý do đổi hạn, nếu đổi', 'reason', current('reason'), 'text', false, ' maxlength="1000"') : '');
    sections += panel(t.phase !== 'intake' ? 'Phân công và hạn nộp' : 'Thông tin giao việc', transaction(c, 'assign', contents, t.phase !== 'intake' ? 'Lưu phân công' : 'Giao việc', 'primary', { symbol: 'users' }));
  }
  if (act.progress) sections += panel('Cập nhật tiến độ', transaction(c, 'update-progress',
    input('Tiến độ thực hiện (0–99%)', 'progress', value('update-progress', 'progress', t.progress ?? ''), 'number', true, ' min="0" max="99"') +
    (mat ? '' : area('Ghi chú nội bộ hoặc vướng mắc', 'progressNote', value('update-progress', 'progressNote', ''), false, ' maxlength="1000"')), 'Lưu tiến độ', 'primary', { symbol: 'clock' }));
  // 07/12/2026: việc chủ trì đã báo hoàn thành do Văn thư xem lại sản phẩm và duyệt (đạt: ghi văn bản; chưa đạt: trả bổ sung).
  if (act.file) {
    const f = key => value('file-output', key, key === 'completed' ? (t.submission?.at || c.today) : key === 'issued' ? c.today : key === 'evidence' ? (t.submission?.url || '') : '');
    const review = t.phase === 'submitted';
    sections += panel(review ? 'Duyệt kết quả' : 'Ghi văn bản đầu ra', (review ? '<p class="muted"><b>Sản phẩm đạt:</b> ghi số, trích yếu văn bản đầu ra rồi bấm Ghi văn bản và hoàn thành. Chưa đạt: dùng khung Trả bổ sung.</p>' : '') + transaction(c, 'file-output', input('Số, ký hiệu văn bản', 'outputNumber', f('outputNumber'), 'text', true, ' maxlength="200"' + (mat ? ' placeholder="Chỉ ghi số, ký hiệu; không ghi trích yếu"' : '')) +
      (mat ? '<p class="muted">Văn bản mật: trích yếu ghi là “văn bản có độ mật – lưu hồ sơ giấy”, không lưu liên kết.</p>' : area('Trích yếu văn bản', 'outputTitle', f('outputTitle'), true, ' maxlength="2000"')) + `<div class="pair">${input('Ngày hoàn thành', 'completed', f('completed'), 'date', true, ' max="' + e(c.today) + '"')}${input('Ngày ban hành', 'issued', f('issued'), 'date', true, ' max="' + e(c.today) + '"')}</div>` +
      (mat ? '' : input('Liên kết văn bản', 'evidence', f('evidence'), 'url', false, ' maxlength="1000" placeholder="https://"')), 'Ghi văn bản và hoàn thành', 'primary', { symbol: 'check' }));
  }
  if (act.ret) sections += panel('Trả bổ sung', '<p class="muted"><b>Sản phẩm chưa đạt:</b> ghi rõ nội dung cần bổ sung. Việc trở về người chủ trì với trạng thái Trả bổ sung; người chủ trì sửa rồi báo hoàn thành lại.</p>' + transaction(c, 'return',
    area('Nội dung cần bổ sung', 'reason', value('return', 'reason', ''), true, ' maxlength="1000"'), 'Trả bổ sung', 'danger', { symbol: 'undo', confirm: 'Trả kết quả này cho người chủ trì bổ sung?' }));
  if (act.correct) {
    const f = (key, fallback) => value('correct-output', key, fallback);
    sections += panel('Đính chính văn bản đầu ra', '<p class="muted">Chỉ dùng khi ghi nhầm số, trích yếu hoặc ngày. Thông tin cũ được giữ trong lịch sử.</p>' + transaction(c, 'correct-output', input('Số, ký hiệu văn bản', 'outputNumber', f('outputNumber', t.output?.number), 'text', true, ' maxlength="200"') +
      (mat ? '' : area('Trích yếu văn bản', 'outputTitle', f('outputTitle', t.output?.title), true, ' maxlength="2000"')) + `<div class="pair">${input('Ngày hoàn thành', 'completed', f('completed', t.finished), 'date', true, ' max="' + e(c.today) + '"')}${input('Ngày ban hành', 'issued', f('issued', t.output?.issued), 'date', true, ' max="' + e(c.today) + '"')}</div>` +
      (mat ? '' : input('Liên kết văn bản', 'evidence', f('evidence', t.output?.url), 'url', false, ' maxlength="1000"')) + input('Lý do đính chính', 'reason', f('reason', ''), 'text', true, ' maxlength="1000"'),
      'Lưu đính chính', '', { symbol: 'edit', confirm: 'Lưu đính chính văn bản đầu ra?' }));
  }
  if (act.reopen) sections += panel('Mở lại nhiệm vụ', '<p class="muted">Đưa việc đã hoàn thành về Đang thực hiện. Văn bản đầu ra hiện tại được chuyển vào lịch sử.</p>' + transaction(c, 'reopen',
    input('Tiến độ sau khi mở lại (0–99%)', 'progress', value('reopen', 'progress', 90), 'number', true, ' min="0" max="99"') + area('Lý do mở lại', 'reason', value('reopen', 'reason', ''), true, ' maxlength="1000"'),
    'Mở lại', 'danger', { symbol: 'refresh', confirm: 'Mở lại nhiệm vụ đã hoàn thành?' }));
  if (act.cancel) sections += `<details class="panel inset danger-zone"><summary>${icon('x')}Hủy nhiệm vụ</summary><p class="muted">Dùng khi nhập trùng hoặc nhiệm vụ không còn thực hiện. Hồ sơ vẫn lưu trong hệ thống, việc được gỡ khỏi Bảng phân công.</p>${transaction(c, 'cancel', area('Lý do hủy', 'reason', value('cancel', 'reason', ''), true, ' maxlength="1000"'), 'Hủy nhiệm vụ', 'danger', { symbol: 'x', confirm: 'Hủy nhiệm vụ này? Việc sẽ bị gỡ khỏi Bảng phân công.' })}</details>`;
  // v15.7: công đoạn và thời gian thực hiện (v16.4: bỏ cột Nhận việc). v16.5 (17/12/2026): xếp theo trình tự giao việc → phối hợp →
  // chủ trì → Văn thư; mỗi công đoạn đo riêng từ khi công đoạn trước hoàn thành (không cộng dồn từ lúc giao), tổng từ lúc giao trong ngoặc.
  const ct = cd.chuTri, dongCD = [];
  const tgDong = x => tgHtml(thoiGianBuoc(x), tongTuGiao(cd, x?.xong)) || '—';
  if (cd.tiepNhan != null) dongCD.push(['<b>Tiếp nhận văn bản</b>', e(cd.tiepNhanBoi || 'Văn thư'), '—', e(lucMs(cd.tiepNhan)), '—', '<span class="tag green">Đã tiếp nhận</span>']);
  if (cd.giao != null) dongCD.push(['<b>Giao việc</b>', e(cd.giaoBoi || 'Trưởng ban'), cd.tiepNhan != null && cd.tiepNhan <= cd.giao ? e(lucMs(cd.tiepNhan)) : '—', e(lucMs(cd.giao)), thoiLuong(khoang(cd.tiepNhan, cd.giao)) ? e('sau tiếp nhận ' + thoiLuong(khoang(cd.tiepNhan, cd.giao))) : '—', '<span class="tag green">Đã giao</span>']);
  // phần phối hợp: phần hoàn thành trước xếp trước, phần chưa hoàn thành giữ thứ tự phân công
  const phTheoMoc = cd.phoiHop.map((ph, i) => [ph, i]).sort((a, b) => (a[0].xong ?? Infinity) - (b[0].xong ?? Infinity) || a[1] - b[1]).map(x => x[0]);
  for (const ph of phTheoMoc) dongCD.push(['<b>Phối hợp</b>', e(ph.label), e(lucMs(ph.batDau)), e(lucMs(ph.xong)), tgDong(ph) + (ph.duyet ? sau(ph.xong, ph.duyet, 'chủ trì duyệt sau ') : ''), ttPhan(ph.trangThai)]);
  if (ct) {
    const ttCT = ct.xong != null ? (t.phase === 'done' ? '<span class="tag green">Đã hoàn thành</span>' : '<span class="tag purple">Đã báo hoàn thành</span>') : isOpen(t.phase) ? '<span class="tag blue">Đang thực hiện</span>' : '—';
    const batDauCT = ct.choPhoiHop ? '—<small class="moc-sau">chờ phần phối hợp hoàn thành</small>' : e(lucMs(ct.batDau)) + (ct.sauPhoiHop ? '<small class="moc-sau">khi phần phối hợp cuối cùng hoàn thành</small>' : '');
    dongCD.push(['<b>Chủ trì</b>', e(ct.label), batDauCT, e(lucMs(ct.xong)), tgDong(ct), ttCT]);
  }
  if (t.phase === 'done') dongCD.push(['<b>Văn thư duyệt, ghi văn bản</b>', e(cd.hoanThanhBoi || 'Văn thư'), e(lucMs(cd.vanThu.batDau)), e(lucMs(cd.hoanThanh)), tgDong(cd.vanThu), '<span class="tag green">Đã ghi văn bản</span>']);
  const coMoc = [cd.tiepNhan, cd.giao, ct?.giao, ct?.xong, cd.hoanThanh, ...cd.phoiHop.flatMap(x => [x.giao, x.xong])].some(v => v != null);
  const tongTG = t.phase === 'done' ? thoiLuong(tongTuGiao(cd, cd.hoanThanh)) : '';
  if (coMoc) sections += panel('Công đoạn và thời gian thực hiện', table(['Công đoạn', 'Người thực hiện', 'Bắt đầu', 'Hoàn thành', 'Thời gian thực hiện', 'Tình trạng'], dongCD, 'moc-bang') +
    (tongTG ? `<p class="moc-tong">${icon('clock')}Tổng thời gian từ giao việc đến hoàn thành: <b>${e(tongTG)}</b></p>` : '') +
    '<p class="muted moc-ghi-chu">Mỗi công đoạn tính riêng, không cộng dồn: người phối hợp tính từ lúc được giao; người chủ trì tính từ lúc phần phối hợp cuối cùng hoàn thành (không có phối hợp thì từ lúc giao); Văn thư tính từ lúc chủ trì báo hoàn thành. Số trong ngoặc là tổng thời gian từ lúc giao việc. Mốc theo giờ máy chủ; việc giao trước phiên bản 15.7 lấy mốc theo lịch sử xử lý.</p>', 'wide');
  sections += panel('Lịch sử xử lý', t.history?.length ? `<ol class="timeline">${last.map(h => `<li><strong>${e(h.event)}</strong><small>${e(dayTime(h.at))} · ${e(h.by)}</small>${h.detail ? '<p>' + e(h.detail) + '</p>' : ''}</li>`).join('')}</ol>` : empty('Chưa có thao tác trên website.'));
  const back = c.managed ? link('/', 'Về danh sách', 'button', 'left') : link('/mine', 'Về việc của tôi', 'button', 'left');
  return title(e(t.id) + (t.phase === 'cancelled' ? ' · ĐÃ HỦY' : ''), e(t.title), back) + `<div class="details">${sections}</div>`;
}
// Ô sản phẩm (v15.3): gõ mã hoặc tên, gợi ý theo danh mục 342 (cloud-app.mjs gắn danh sách gợi ý), hoặc để trống;
// dòng dưới ô cho biết thời gian thực hiện tối đa theo định mức của danh mục.
function productField(c, text, quantity) {
  const p = timSanPham(text, c.catalog.products), lech = !!String(text || '').trim() && !p;
  return `<div class="sp-chon" data-sp><label>Sản phẩm theo phụ lục 342 <small>(tìm và chọn, hoặc để trống)</small><span class="input-icon">${icon('search')}<input name="product" type="search" value="${e(text)}" maxlength="400" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Tìm theo mã hoặc tên sản phẩm" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sp-goi-y" aria-describedby="sp-dinh-muc"></span></label>` +
    `<ul class="sp-goi-y" id="sp-goi-y" role="listbox" aria-label="Gợi ý sản phẩm theo danh mục 342" hidden></ul>` +
    `<p class="sp-dinh-muc${lech ? ' canh-bao' : ''}" id="sp-dinh-muc" aria-live="polite">${e(lech ? 'Chưa khớp danh mục 342: chọn một gợi ý trong danh sách hoặc để trống.' : dinhMuc(p, quantity))}</p></div>`;
}
function catalog(c) {
  const q = (c.query.get('q') || '').trim().toLocaleLowerCase('vi');
  const products = c.catalog.products.filter(p => [p.code, p.title, p.group].some(s => s.toLocaleLowerCase('vi').includes(q)));
  const supplements = c.catalog.supplements.filter(p => [p.code, p.title].some(s => s.toLocaleLowerCase('vi').includes(q)));
  return title('QUYẾT ĐỊNH 342-QĐ/ĐU', 'Danh mục sản phẩm') +
    `<form class="filters panel inset" action="/catalog">${input('Tìm theo mã, tên hoặc nhóm', 'q', q)}${button('Tìm', 'primary', 'search')}</form>` +
    panel('Thời gian tham chiếu · ' + products.length + ' sản phẩm',
      table(['Mã', 'Sản phẩm', 'Nhóm áp dụng', 'Phút/SP', 'Giờ tối đa/SP', 'Căn cứ'], products.map(p => [e(p.code), e(p.title), e(p.group), e(p.minutes), e(gio(p.minutes)), e(p.basis)]))) +
    panel('Giờ bổ sung · ' + supplements.length + ' nhóm', table(['Mã', 'Nội dung', 'Đơn vị', 'Mức tham chiếu', 'Điều kiện'], supplements.map(p => [e(p.code), e(p.title), e(p.unit), e(p.range), e(p.condition)])));
}
function insights(rows, url) {
  const linkTo = (k, v) => { const q = new URLSearchParams(url.search); q.set(k, v); return e('/cong-khai?' + q); };
  const groups = k => Array.from(rows.reduce((m, t) => m.set(t[k], (m.get(t[k]) || 0) + 1), new Map())).filter(([k]) => k).sort((a, b) => b[1] - a[1]);
  const states = groups('alert'), owners = groups('owner');
  const bars = (items, key) => items.map(([label, n], i) => '<a class="vizBar" href="' + linkTo(key, label) + '" style="--size:' + 100 * n / rows.length + '%;--ink:' + (key === 'owner' ? '#396995' : /Trễ|Quá|Trả/.test(label) ? '#bc3348' : /Vượt|đúng hạn/.test(label) ? '#18816d' : /duyệt/.test(label) ? '#6a4c9c' : /Đã giao|Đang thực hiện/.test(label) ? '#396995' : '#bf821d') + ';--delay:' + Math.min(i * 55, 400) + 'ms"><span>' + e(label) + '</span><b>' + n + '</b><i></i></a>').join('');
  return '<section class="insights" aria-label="Phân tích phân công"><div class="vizIntro"><div><small>GÓC ĐIỀU HÀNH</small><h2>' + rows.length + ' nhiệm vụ</h2>' + (['status', 'owner', 'q'].some(k => new URLSearchParams(url.search).get(k)) ? '<a style="color:#ffdf95" href="/cong-khai">Xóa bộ lọc</a>' : '') + '<p>' + (rows.length ? 'Chọn một thanh để lọc bảng phía dưới.' : 'Chọn kỳ khác hoặc chờ Trưởng ban giao nhiệm vụ.') + '</p></div><img alt="" src="/bo-cong-viec.svg?v=16.5" width="1060" height="830" loading="lazy"></div><div><h3>Tình hình xử lý</h3>' + bars(states, 'status') + (rows.length ? '' : '<p>Chưa có kết quả trong bộ lọc.</p>') + '</div><div><h3>Khối lượng theo chủ trì</h3>' + bars(owners, 'owner') + (rows.length ? '' : '<p>Biểu đồ sẽ xuất hiện khi có phân công.</p>') + '</div></section>';
}
function publicBoard(c) {
  const q = c.query.get('q');
  const status = c.query.get('status') || '';
  const owner = c.query.get('owner') || '';
  const period = c.period;
  const scoped = period.kind !== 'all';
  const isBoard = c.query.get('view') === 'board';
  const boardLink = (kind, date, filter = status, term = q, mode = isBoard ? 'board' : 'list') => {
    const params = new URLSearchParams();
    if (kind !== 'all') { params.set('period', kind); params.set('date', date); }
    if (term) params.set('q', term);
    if (filter) params.set('status', filter);
    if (owner) params.set('owner', owner);
    if (mode === 'board') params.set('view', 'board');
    const search = params.toString();
    return '/cong-khai' + (search ? '?' + search : '');
  };
  const canOpen = t => c.managed || t.ownerId === c.user.name || (t.partnerIds || []).includes(c.user.name);
  // v15.7: phân trang trong vùng danh sách riêng (giữ bộ lọc đang chọn)
  const pg = phanTrang(c.query, c.tasks.length);
  const trangLink = (n, so) => { const p = new URLSearchParams(c.query); p.set('so', String(so)); if (n > 1) p.set('trang', String(n)); else p.delete('trang'); return '/cong-khai?' + p; };
  const periods = [['all', 'Tất cả'], ['week', 'Tuần'], ['month', 'Tháng'], ['quarter', 'Quý'], ['year', 'Năm']];
  const periodLinks = periods.map(([kind, label]) => link(boardLink(kind, period.date), label, 'quick-filter' + (period.kind === kind ? ' is-active' : ''), null, period.kind === kind)).join('');
  const navigator = scoped ? `<div class="period-nav">${link(boardLink(period.kind, period.previous), 'Kỳ trước', 'button', 'left')}<strong>${stamp(period.from)} – ${stamp(period.to)}</strong>${link(boardLink(period.kind, period.next), 'Kỳ sau', 'button', 'right')}${link(boardLink(period.kind, c.today), 'Kỳ hiện tại', 'button')}</div>` : '';
  const quick = [['', 'Tất cả', 'layers'], ['Sắp đến hạn', 'Sắp đến hạn', 'clock'], ['Đến hạn hôm nay', 'Đến hạn hôm nay', 'calendar'], ['Quá hạn', 'Quá hạn', 'alert'], ['Trả bổ sung', 'Trả bổ sung', 'undo'], ['Chờ duyệt', 'Chờ duyệt', 'send'], [completionLabels.early, completionLabels.early, 'spark'], [completionLabels.onTime, 'Đúng hạn', 'check'], [completionLabels.late, 'Trễ hạn', 'alert']];
  const statusLinks = quick.map(([key, label, symbol]) => {
    const selected = key === status;
    return `<a class="quick-filter ${selected ? 'is-active' : ''}" href="${e(boardLink(period.kind, period.date, key))}"${selected ? ' aria-current="true"' : ''}>${icon(symbol)}${label}<small>${key ? c.counts[key] || 0 : c.total}</small></a>`;
  }).join('');
  return `<section class="hero">${title('BAN XÂY DỰNG ĐẢNG', 'Bảng phân công nhiệm vụ', '<div class="actions">' + link('/mine', 'Việc của tôi', 'button', 'user') + link('/lich', 'Lịch hạn xử lý', 'button', 'calendar') + '</div>')}<div class="hero-meta"><span>${icon('calendar')}${stamp(c.today)}</span>${owner ? `<span>${icon('user')}Lọc theo: ${e(owner)}</span>` : ''}</div></section>
    ${insights(c.tasks, c.url)}${cockpit(c.tasks, c.today, canOpen)}<section class="panel"><div class="panel-head"><div><h2>Nhiệm vụ đã giao</h2><span class="muted">${c.tasks.length} nhiệm vụ</span></div>${viewControl(isBoard, mode => boardLink(period.kind, period.date, status, q, mode))}</div>
    <div class="period-bar"><nav aria-label="Kỳ theo ngày giao">${periodLinks}</nav>${navigator}</div>
    <div class="quick-filters" aria-label="Lọc nhanh theo trạng thái">${statusLinks}</div>
    <form class="filters" action="/cong-khai">${isBoard ? hidden('view', 'board') : ''}${status ? hidden('status', status) : ''}${owner ? hidden('owner', owner) : ''}${scoped ? hidden('period', period.kind) : ''}${input('Tìm nhiệm vụ, người thực hiện hoặc sản phẩm', 'q', q)}${scoped ? input('Chọn ngày trong kỳ', 'date', period.date, 'date', true) : ''}${button(scoped ? 'Áp dụng' : 'Tìm', 'primary', 'search')}${q || status || owner ? link(boardLink(period.kind, period.date, '', ''), 'Xóa bộ lọc', 'button') : ''}</form>
    ${isBoard ? progressBoard(c.tasks, false, canOpen) : c.tasks.length ? vungDanhSach(table(['Nhiệm vụ', 'Chủ trì', 'Phối hợp', 'Ngày giao', 'Hạn nộp', 'Trạng thái', 'Tiến độ', 'Hoàn thành', 'Thời gian thực tế', 'Sản phẩm đầu ra'], c.tasks.slice(pg.tu, pg.den).map(t => [
      '<small>' + e(t.id) + '</small>' + (canOpen(t) ? link('/task?id=' + encodeURIComponent(t.id), t.title, 'task-title') : '<strong class="task-title">' + e(t.title) + '</strong>'), e(t.owner), e(t.partners || '—'),
      stamp(t.assigned), stamp(t.deadline), statusCell(t.alert, t.completion, t.phase), progressCell(t), stamp(t.finished), elapsed(t.completion), t.output ? e(t.output.number) + '<br>' + e(t.output.title) : '—'
    ])), c.tasks.length, pg, trangLink) : empty(q || status ? 'Không tìm thấy nhiệm vụ phù hợp.' : scoped ? 'Chưa có nhiệm vụ đã giao trong kỳ này.' : 'Chưa có nhiệm vụ đã giao.', q || status ? 'search' : 'list')}</section>`;
}
function calendar(c) {
  const month = /^\d{4}-\d{2}$/.test(c.query.get('thang') || '') ? c.query.get('thang') : c.today.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const first = month + '-01', days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7;
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7), next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const picked = /^\d{4}-\d{2}-\d{2}$/.test(c.query.get('ngay') || '') ? c.query.get('ngay') : (c.today.startsWith(month) ? c.today : first);
  const events = new Map();
  const push = (d, item) => { if (d && d.startsWith(month)) (events.get(d) || events.set(d, []).get(d)).push(item); };
  for (const t of c.tasks) {
    if (t.phase === 'done') push(t.finished, { t, kind: 'done' });
    else if (t.deadline) push(t.deadline, { t, kind: t.phase === 'intake' ? 'intake' : t.phase === 'submitted' ? 'submitted' : t.deadline < c.today ? 'late' : 'due' });
  }
  const label = { done: 'Hoàn thành', intake: 'Hạn văn bản (chờ giao)', submitted: 'Chờ duyệt', late: 'Quá hạn', due: 'Đến hạn' };
  const canOpen = t => c.managed || t.ownerId === c.user.name || (t.partnerIds || []).includes(c.user.name);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<div class="cal-cell muted-cell" aria-hidden="true"></div>');
  for (let d = 1; d <= days; d++) {
    const iso = month + '-' + String(d).padStart(2, '0'), list = events.get(iso) || [];
    const q = new URLSearchParams({ thang: month, ngay: iso });
    const weekend = [5, 6].includes((lead + d - 1) % 7);
    cells.push(`<a class="cal-cell${iso === c.today ? ' today' : ''}${iso === picked ? ' picked' : ''}${weekend ? ' weekend' : ''}" href="/lich?${q}" aria-label="${d}/${m}: ${list.length} việc"><b>${d}</b>${list.slice(0, 3).map(x => `<span class="chip ${x.kind}">${e(x.t.title)}</span>`).join('')}${list.length > 3 ? `<small>+${list.length - 3} việc</small>` : ''}</a>`);
  }
  const dayList = events.get(picked) || [];
  return `<section class="hero has-art">${art('anh-lich', 'hero-art')}${title('LỊCH CÔNG VIỆC', 'Tháng ' + m + '/' + y, `<div class="actions cum-thang">${link('/lich?thang=' + prev, 'Tháng trước', 'button', 'left')}${link('/lich', 'Tháng này', 'button', 'calendar')}${link('/lich?thang=' + next, 'Tháng sau', 'button', 'right')}</div>`)}<div class="hero-meta"><span>${c.managed ? 'Toàn bộ nhiệm vụ của Ban' : 'Nhiệm vụ trên Bảng phân công'}</span><span>${icon('calendar')}Hôm nay ${stamp(c.today)}</span></div></section>
  <section class="panel calendar"><div class="cal-legend">${Object.entries(label).filter(([k]) => c.managed || k !== 'intake').map(([k, v]) => `<span class="chip ${k}">${v}</span>`).join('')}</div>
  <div class="cal-grid" role="grid">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => `<div class="cal-head" role="columnheader">${d}</div>`).join('')}${cells.join('')}</div></section>
  <section class="panel inset"><h2>${icon('calendar')}Ngày ${stamp(picked)} · ${dayList.length} việc</h2>${dayList.length ? `<ul class="cal-list">${dayList.map(({ t, kind }) => `<li><span class="chip ${kind}">${label[kind]}</span>${canOpen(t) ? link('/task?id=' + encodeURIComponent(t.id), t.title, 'stage-title') : '<strong class="stage-title">' + e(t.title) + '</strong>'}<small>${e(t.assignee || t.owner || 'Chờ phân công')} · Hạn ${stamp(t.deadline)}${t.phase === 'done' ? ' · Xong ' + stamp(t.finished) : ''}</small></li>`).join('')}</ul>` : '<p class="muted">Không có hạn xử lý hoặc việc hoàn thành trong ngày.</p>'}</section>`;
}
function workload(tasks, query) {
  const people = new Map();
  for (const task of tasks) {
    if (!task.owner) continue;
    const row = people.get(task.owner) || { owner: task.assignee, total: 0, open: 0, late: 0, done: 0, review: 0, minutes: 0, tg: 0, soTG: 0, tong: 0, soTong: 0 };
    row.total++;
    if (task.phase === 'done') row.done++;
    else if (task.phase === 'submitted') row.review++;
    else row.open++;
    if (task.alert === 'Quá hạn') row.late++;
    if (task.minutes != null) row.minutes += task.minutes * task.quantity;
    // v16.5: thời gian công đoạn chủ trì (không cộng dồn: từ khi phần phối hợp cuối cùng hoàn thành, không có thì từ lúc giao)
    // và tổng từ lúc giao đến khi chủ trì báo hoàn thành
    const cd = congDoan(task), ct = cd.chuTri, d = thoiGianBuoc(ct), tong = tongTuGiao(cd, ct?.xong);
    if (d != null) { row.tg += d; row.soTG++; if (tong != null) { row.tong += tong; row.soTong++; } }
    people.set(task.owner, row);
  }
  if (!people.size) return '';
  const number = new Intl.NumberFormat('vi-VN');
  return panel('Khối lượng theo người chủ trì', table(['Chủ trì', 'Tổng việc', 'Đang làm', 'Chờ duyệt', 'Đang quá hạn', 'Đã hoàn thành', 'Giờ định mức', 'Thời gian thực hiện bình quân'],
    [...people].sort(([, a], [, b]) => b.total - a.total || a.owner.localeCompare(b.owner, 'vi')).map(([id, row]) => {
      const filter = new URLSearchParams(query);
      filter.set('person', id);
      return [link('/bao-cao?' + filter, row.owner), row.total, row.open, row.review, row.late, row.done, number.format(Math.round(row.minutes / 6) / 10), row.soTG ? tgHtml(row.tg / row.soTG, row.soTong ? row.tong / row.soTong : null) + `<small class="moc-sau">${row.soTG} việc đo được</small>` : '—'];
    })));
}
function report(c) {
  const query = new URLSearchParams(c.query);
  query.delete('page');
  const done = c.tasks.filter(t => t.phase === 'done');
  const metrics = [['Tổng số', c.tasks.length], ['Đã hoàn thành', done.length], ...Object.values(completionLabels).slice(0, 3).map(label => [label, done.filter(t => t.alert === label).length]), ['Chờ duyệt', c.tasks.filter(t => t.phase === 'submitted').length]];
  const chart = done.length ? `<section class="panel inset report-chart"><h2>${icon('grid')} Kết quả theo hạn giao</h2>
    <div class="chart-bars">${metrics.slice(2, 5).map(([label, count], i) => {
      const percent = Math.round(count * 100 / done.length);
      return `<div class="chart-row ${['green', 'blue', 'red'][i]}"><strong>${e(label)}</strong><progress value="${count}" max="${done.length}" aria-label="${e(label)}: ${count} trên ${done.length}">${percent}%</progress><span>${count} · ${percent}%</span></div>`;
    }).join('')}</div></section>` : '';
  return titleArt('anh-bao-cao', 'THỐNG KÊ', 'Báo cáo công việc', '<div class="actions no-print">' + ['docx', 'xlsx', 'csv'].map((ext, i) => link('/report.' + ext + '?' + query, ['Xuất Word', 'Xuất Excel', 'Xuất CSV'][i], i === 0 ? 'button primary' : 'button', 'download')).join('') + `<button type="button" class="button" data-print>${icon('printer')}In trang</button></div>`) +
    '<div class="cards">' + metrics.map(([label, count], i) => `<div class="card"><div class="metric-top">${sticker(['list', 'file', 'spark', 'check', 'alert', 'send'][i], ['purple', 'blue', 'green', 'blue', 'red', 'purple'][i])}<strong>${count}</strong></div><span>${label}</span></div>`).join('') + '</div>' + chart + workload(c.tasks, query) +
    `<section class="panel"><div class="panel-head"><h2>Biểu mẫu tổng hợp</h2></div><form class="filters no-print" action="/bao-cao">
    ${input('Tìm nhiệm vụ', 'q', query.get('q'))}
    ${select('Mốc báo cáo', 'by', [['received', 'Ngày tiếp nhận'], ['assigned', 'Ngày giao'], ['deadline', 'Hạn nộp'], ['finished', 'Ngày hoàn thành']].map(([k, v]) => option(k, v, query.get('by') || 'received')).join(''))}
    ${input('Từ ngày', 'from', query.get('from'), 'date')}${input('Đến ngày', 'to', query.get('to'), 'date')}
    ${select('Người thực hiện', 'person', option('', 'Tất cả', query.get('person')) + c.users.filter(u => !quanTriChung(u)).map(u => option(u.name, u.label, query.get('person'))).join(''))}
    ${select('Trạng thái', 'status', option('', 'Tất cả', query.get('status')) + filters.map(v => option(v, v, query.get('status'))).join(''))}
    ${button('Tổng hợp', 'primary', 'search')}${link('/bao-cao', 'Xóa lọc', 'button')}</form>
    ${c.tasks.length ? table(['Nhiệm vụ', 'Chủ trì', 'Hạn nộp', 'Trạng thái', 'Tiến độ', 'Hoàn thành', 'Thời gian thực tế', 'Sản phẩm đầu ra'], c.tasks.map(t => [
      link('/task?id=' + encodeURIComponent(t.id), t.title, 'task-title') + phoiHopNho(t), e(t.assignee || '—'), stamp(t.deadline), statusCell(t.alert, completion(t), t.phase), progressCell(t),
      stamp(t.phase === 'done' ? t.finished : ''), elapsed(completion(t)) + thoiGianChuTri(t), t.output ? e(t.output.number) + '<br>' + e(t.output.title) : '—'
    ])) : empty('Chưa có nhiệm vụ trong phạm vi báo cáo.', 'file')}</section>`;
}
// ===== v16.0: Danh sách nhiệm vụ quý gắn với sản phẩm theo danh mục 342 =====
// Gồm việc có hạn xử lý hoặc ngày giao trong quý, việc giao từ quý trước chưa xong (chuyển tiếp) và hồ sơ chờ giao tiếp nhận trong quý.
// Quản lý xem đủ nhiệm vụ và xuất Word/Excel theo thể thức; cán bộ xem theo Bảng phân công và in.
function quarterPage(c) {
  const ds = c.ds, k = ds.k, t = ds.tong;
  const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
  const gioTxt = phut => phut == null ? '—' : nf.format(Math.round(phut / 6) / 10);
  const canOpen = it => c.managed || it.t.ownerId === c.user.name || (it.t.partnerIds || []).includes(c.user.name);
  const dangKy = c.today >= k.tu && c.today <= k.den;
  const xuat = c.managed ? ['docx', 'xlsx'].map((ext, i) => link('/quy.' + ext + '?ky=' + k.ma, ['Xuất Word', 'Xuất Excel'][i], i ? 'button' : 'button primary', 'download')).join('') : '';
  const actions = `<div class="actions no-print">${link('/quy?ky=' + k.truoc, 'Quý trước', 'button', 'left')}${dangKy ? '' : link('/quy', 'Quý hiện tại', 'button', 'calendar')}${link('/quy?ky=' + k.sau, 'Quý sau', 'button', 'right')}${xuat}<button type="button" class="button" data-print>${icon('printer')}In danh sách</button></div>`;
  const cards = [['Tổng nhiệm vụ', t.so, 'list', 'blue'], ['Đã gắn mã sản phẩm', t.coMa, 'book', 'green'], ['Chưa gắn mã', t.chuaMa, 'alert', t.chuaMa ? 'red' : 'blue'], ['Giờ định mức', gioTxt(t.phut), 'clock', 'purple'], ['Đã hoàn thành', t.xong, 'check', 'green'], ['Quá hạn', t.quaHan, 'alert', 'red']];
  // Tháng cuối quý: nhắc chuẩn bị danh sách quý sau (lập trong tuần thứ hai của tháng đầu quý sau)
  const sau = kyQuy(k.sau, c.today), thangCuoi = dangKy && c.today.slice(5, 7) === k.den.slice(5, 7);
  const ghiChu = [
    thangCuoi ? `${icon('clock')}<span><b>Chuẩn bị danh sách ${e(sau.ten)}</b>: lập và gửi khoảng ${sau.hanLap.map(stamp).join(' – ')}. <a href="/quy?ky=${e(sau.ma)}">Xem trước ${e(sau.ten)}</a>.</span>` : '',
    `${icon('calendar')}<span>Lập và gửi danh sách trong <b>tuần thứ hai của tháng đầu quý</b> (khoảng ${k.hanLap.map(stamp).join(' – ')}). Danh sách gồm việc có hạn xử lý hoặc ngày giao trong quý, việc giao từ quý trước chưa hoàn thành (chuyển tiếp) và hồ sơ chờ giao tiếp nhận trong quý.</span>`,
    t.chuaMa ? `${icon('alert')}<span><b>${t.chuaMa} nhiệm vụ chưa gắn mã sản phẩm</b> theo danh mục 342${c.canAssign ? ': mở từng nhiệm vụ, chọn sản phẩm ở khung Phân công rồi lưu' : ': báo Trưởng ban gắn mã'} trước khi gửi danh sách.</span>` : '',
    t.mat ? `${icon('lock')}<span>${t.mat} nhiệm vụ theo văn bản mật chỉ hiện người chủ trì và thời hạn; nội dung quản lý trên hồ sơ giấy.</span>` : '',
    c.managed ? '' : `${icon('user')}<span>Bạn đang xem theo Bảng phân công (việc đã giao). Văn thư, Trưởng ban xem đủ cả hồ sơ chờ giao và xuất Word, Excel.</span>`,
  ].filter(Boolean).map(x => `<p>${x}</p>`).join('');
  let stt = 0;
  const than = ds.khoi.map(g => `<tr class="ds-khoi"><th colspan="7" scope="rowgroup">${e(g.so + '. ' + g.ten)}${g.chuaMa ? ' <span class="tag red">Cần gắn mã trước khi gửi</span>' : ''}</th></tr>` +
    g.nhom.map((n, j) => (n.ten ? `<tr class="ds-nhom"><th colspan="7" scope="rowgroup">${j + 1}. ${e(n.ten)}<small>${n.items.length} nhiệm vụ</small></th></tr>` : '') + n.items.map(it => `<tr${it.mat ? ' class="mat"' : ''}>` +
      `<td data-label="STT" class="so">${++stt}</td>` +
      `<td data-label="Nhiệm vụ"><small>${e(it.t.id)}${it.mat ? ' · ' + icon('lock') + 'Mật' : ''}</small>${canOpen(it) ? link('/task?id=' + encodeURIComponent(it.t.id), it.t.title, 'task-title') : '<strong class="task-title">' + e(it.t.title) + '</strong>'}</td>` +
      `<td data-label="Sản phẩm">${it.p ? '<b class="sp-ma">' + e(it.p.code) + '</b><span class="sp-ten">' + e(it.p.title) + '</span>' + (it.qty > 1 ? '<small>× ' + it.qty + ' sản phẩm</small>' : '') : '<span class="tag amber">Chưa gắn mã</span>'}</td>` +
      `<td data-label="Chủ trì">${e(it.chuTri || 'Chờ phân công')}${it.phoiHop ? '<small>Phối hợp: ' + e(it.phoiHop) + '</small>' : ''}</td>` +
      `<td data-label="Thời hạn" class="nowrap">${stamp(it.t.deadline)}</td>` +
      `<td data-label="Giờ định mức" class="so">${gioTxt(it.phut)}</td>` +
      `<td data-label="Tình trạng">${badge(it.alert)}${it.loai === 'chuyen-tiep' ? '<small>Chuyển tiếp từ quý trước</small>' : ''}</td></tr>`).join('')).join('')).join('');
  const bang = ds.items.length ? `<div class="table-wrap"><table class="cards-on-mobile ds-quy"><thead><tr><th scope="col">STT</th><th scope="col">Nhiệm vụ</th><th scope="col">Sản phẩm theo danh mục 342</th><th scope="col">Chủ trì, phối hợp</th><th scope="col">Thời hạn</th><th scope="col">Giờ định mức</th><th scope="col">Tình trạng</th></tr></thead><tbody>${than}</tbody>` +
    `<tfoot><tr><th colspan="5" scope="row">Tổng cộng ${t.so} nhiệm vụ${t.chuaMa ? ' (chưa gắn mã: ' + t.chuaMa + ')' : ''}</th><td class="so">${gioTxt(t.phut)}</td><td></td></tr></tfoot></table></div>`
    : empty('Chưa có nhiệm vụ trong ' + k.day + '.' + (dangKy ? '' : ' Chọn quý khác để xem.'), 'list');
  const tongGio = Math.max(1, ...ds.nguoi.map(r => r.phut));
  const khoiLuong = ds.nguoi.length ? panel('Khối lượng theo người chủ trì', `<ul class="kl-ds">${ds.nguoi.map(r => `<li><div><b>${e(r.ten)}</b><small>${r.so} nhiệm vụ · đã xong ${r.xong}</small></div><span class="kl-thanh" style="--w:${Math.round(100 * r.phut / tongGio)}%"><i></i></span><strong>${gioTxt(r.phut)} giờ</strong></li>`).join('')}</ul><p class="muted">Giờ định mức tính theo danh mục 342 (phút mỗi sản phẩm × số lượng); nhiệm vụ chưa gắn mã chưa tính giờ.</p>`) : '';
  return titleArt('anh-lich', 'DANH SÁCH NHIỆM VỤ QUÝ', 'Nhiệm vụ ' + e(k.ten), actions) +
    `<div class="ky-dai"><span>${icon('calendar')}${stamp(k.tu)} – ${stamp(k.den)}</span><span>Gắn với sản phẩm theo danh mục 342</span>${c.managed ? '<span>Toàn bộ nhiệm vụ của Ban</span>' : '<span>Theo Bảng phân công</span>'}</div>` +
    `<div class="cards cards-6">${cards.map(([label, n, symbol, color]) => `<div class="card ${color}"><div class="metric-top">${sticker(symbol, color)}<strong>${n}</strong></div><span>${label}</span></div>`).join('')}</div>` +
    `<section class="panel inset ky-ghi-chu">${ghiChu}</section>` +
    `<section class="panel ds-quy-vung"><div class="panel-head"><div><h2>${icon('layers')}Danh sách theo nhóm sản phẩm</h2><span class="muted">${t.so} nhiệm vụ · ${t.chuyenTiep} chuyển tiếp${t.choGiao ? ' · ' + t.choGiao + ' chờ giao' : ''}</span></div></div>${bang}</section>` + khoiLuong;
}
// v16.0: nhắc sao lưu – mốc sao lưu gần nhất lưu trên máy quản trị (localStorage); quá 7 ngày nhắc, quá 30 ngày hoặc chưa có thì cảnh báo.
function saoLuuDong(at, today) {
  const ms = Date.parse(at || ''), ngay = Number.isFinite(ms) ? Math.floor((Date.parse(today + 'T23:59:59+07:00') - ms) / 86400000) : null;
  const muc = ngay == null || ngay > 30 ? 'red' : ngay > 7 ? 'amber' : 'green';
  const chu = ngay == null ? 'Máy này chưa có lần sao lưu nào.' : 'Sao lưu gần nhất trên máy này: ' + dayTime(at) + (ngay > 0 ? ' (' + ngay + ' ngày trước)' : ' (hôm nay)') + '.';
  return `<p class="sao-luu ${muc}">${icon(muc === 'green' ? 'check' : 'alert')}<span>${e(chu)} ${muc === 'green' ? '' : 'Nên sao lưu ít nhất mỗi tuần và sau mỗi đợt nhập nhiều việc; lưu tệp ở nơi an toàn, không đưa lên GitHub.'}</span></p>`;
}
function auditPanel(c) {
  const a = c.audit;
  if (!a) return '';
  const levels = { red: 'Cần xử lý', amber: 'Nên xem lại', blue: 'Thông tin' };
  const fixable = a.findings.filter(f => f.fix === 'resync').reduce((n, f) => n + f.ids.length, 0);
  return `<section class="panel inset audit"><h2>${icon('database')}Rà soát cơ sở dữ liệu</h2>
    <p class="muted">Kiểm tra trực tiếp dữ liệu đang có trên Firestore: ${a.stats.map(([k, v]) => e(k) + ' <b>' + v + '</b>').join(' · ')}. Lần kiểm tra: ${e(dayTime(a.at))}.</p>
    <div class="actions">${fixable ? `<button type="button" class="primary" data-resync>${icon('refresh')}Đồng bộ lại ${fixable} dòng Bảng phân công</button>` : ''}<button type="button" data-backup>${icon('download')}Sao lưu dữ liệu (JSON)</button></div>
    ${saoLuuDong(c.saoLuu, c.today)}
    ${a.findings.length ? `<ul class="audit-list">${a.findings.map(f => `<li class="${f.level}"><span class="tag ${f.level}">${levels[f.level]}</span><div><b>${e(f.title)}</b>${f.detail ? `<small>${e(f.detail)}</small>` : ''}${f.ids?.length ? `<small>${f.ids.slice(0, 12).map(id => `<a href="/task?id=${encodeURIComponent(id)}">${e(id)}</a>`).join(', ')}${f.ids.length > 12 ? ' …' : ''}</small>` : ''}</div></li>`).join('')}</ul>` : `<p class="ok-line">${icon('check')}Không phát hiện sai lệch.</p>`}</section>`;
}
function administration(c) {
  const q = c.query, term = (q.get('q') || '').toLowerCase(), all = c.accounts, active = all.filter(a => a.active);
  const hoso = c.hoso || {};
  const form = a => '<form method="post" action="/admin" class="identity"' + (a ? '' : ' data-create') + '>' + hidden('mode', a ? 'edit' : 'create') +
    (a ? hidden('name', a.name) + hidden('version', a.version || 0) :
      select('Cách cấp tài khoản', 'kind', option('short', 'Tên đăng nhập ngắn · tạo mật khẩu tạm', 'short') + option('email', 'Email thật · gửi thư đặt mật khẩu', '') + option('uid', 'UID đã có trong Firebase', '')) +
      input('Tên đăng nhập / email / UID', 'name', '', 'text', true, ' maxlength="128" autocomplete="off" placeholder="vd: nguyenvan.a"')) +
    input('Họ và tên', 'label', a?.label, 'text', true, ' maxlength="120"') + input('Chức danh (hiện khi phân công)', 'position', a?.position || '', 'text', false, ' maxlength="120"') +
    select('Quyền sử dụng', 'role', Object.entries(roleNames).map(([k, v]) => option(k, v, a?.role || 'staff')).join('')) +
    (a ? select('Trạng thái', 'active', option('1', 'Hoạt động', a.active ? '1' : '0') + option('0', 'Khóa', a.active ? '1' : '0')) : '') +
    button(a ? 'Lưu thay đổi' : 'Cấp tài khoản', 'primary', 'check') + '</form>';
  const log = [...c.events, ...c.tasks.flatMap(t => (t.history || []).map(h => ({ ...h, id: t.id, target: t.title })))].filter(h => (!q.get('actor') || h.actor === q.get('actor') || (!h.actor && h.by === all.find(a => a.name === q.get('actor'))?.label)) && (!q.get('from') || new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(h.at)) >= q.get('from')) && (!q.get('to') || new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(h.at)) <= q.get('to')) && [h.by, h.actor, h.target, h.event, h.detail, h.id].join(' ').toLowerCase().includes(term)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const logPage = Math.max(1, Number(q.get('trang') || 1)), logSize = 50, logMax = Math.max(1, Math.ceil(log.length / logSize));
  const known = !!c.hoso;
  const pending = known ? all.filter(a => a.active && a.role !== 'admin' && (!hoso[a.name] || !hoso[a.name].changed)).length : '—';
  const pw = a => { if (!known) return ''; const h = hoso[a.name]; return h?.changed ? '<span class="tag green">Đã đổi mật khẩu</span>' : a.datLai ? '<span class="tag red">Đã đặt lại, chưa đổi mật khẩu mặc định</span>' : !h ? '<span class="tag amber">Chưa đăng nhập lần nào</span>' : '<span class="tag red">Chưa đổi mật khẩu ban đầu</span>'; };
  // v16.1: đặt lại mật khẩu của tài khoản khác về mật khẩu mặc định (cloud-app.mjs datLaiMatKhau → máy chủ Apps Script)
  const datLai = a => '<form method="post" action="/dat-lai-mat-khau" class="mk-dat-lai" data-confirm="' + e('Đặt lại mật khẩu của ' + a.label + ' về mật khẩu mặc định?\n\nTài khoản sẽ bị đăng xuất ở mọi máy và phải đặt mật khẩu riêng ngay khi đăng nhập lại.' + (a.role === 'admin' ? '\n\nĐây là tài khoản Quản trị: ai biết mật khẩu mặc định đều vào được cho đến khi đổi. Chỉ đặt lại khi người dùng đăng nhập và đổi được ngay.' : '')) + '">' + hidden('name', a.name) +
    '<div class="mk-chu">' + icon('lock') + '<div><b>Quên mật khẩu</b><small>' + (a.active ? 'Đặt về mật khẩu mặc định; người dùng phải đặt mật khẩu riêng ngay khi đăng nhập lại.' : 'Tài khoản đang khóa: mở lại (Trạng thái › Hoạt động, Lưu thay đổi) rồi mới đặt lại được mật khẩu.') + (a.datLai ? ' Lần đặt lại gần nhất: ' + e(dayTime(a.datLai)) + '.' : '') + '</small></div></div>' +
    (a.active ? button('<span>Đặt lại mật khẩu mặc định</span>', '', 'refresh') : '') + '</form>';
  return titleArt('anh-ra-soat', 'QUẢN TRỊ HỆ THỐNG', 'Tài khoản và dữ liệu', link('/', 'Về công việc', 'button', 'list')) +
    '<div class="adminBand"><strong>' + active.length + ' đang hoạt động</strong><span>' + (all.length - active.length) + ' đã khóa</span><span>' + active.filter(a => a.role === 'admin').length + ' quản trị viên</span><span>' + pending + ' tài khoản chưa đổi mật khẩu ban đầu</span></div>' +
    auditPanel(c) +
    '<section class="panel inset"><h2>' + icon('user') + 'Cấp quyền truy cập</h2><p>Quản trị xử lý toàn bộ quy trình và quản lý tài khoản. Văn thư tiếp nhận, cập nhật tiến độ, duyệt kết quả chủ trì báo (ghi văn bản đầu ra hoặc trả bổ sung), đính chính văn bản đầu ra. Trưởng ban phân công, mở lại, hủy nhiệm vụ. Người được giao chủ trì (mọi quyền) báo tiến độ và báo hoàn thành; Phó Trưởng ban và Cán bộ xem Bảng phân công.</p>' +
    '<p class="muted">Tên đăng nhập ngắn: hệ thống tạo mật khẩu tạm hiện một lần để in phiếu giao tận tay; người dùng phải đổi khi đăng nhập lần đầu. Email thật: Firebase gửi thư để người dùng tự đặt mật khẩu. Khóa tài khoản chỉ thu hồi quyền trong ứng dụng này. Người dùng quên mật khẩu: mở tên người đó ở danh sách bên dưới, bấm “Đặt lại mật khẩu mặc định”.</p>' + form(null) + '</section>' +
    '<section class="panel inset"><h2>' + icon('users') + 'Danh sách tài khoản · ' + all.length + '</h2>' + all.slice().sort((a, b) => Number(b.active) - Number(a.active) || a.label.localeCompare(b.label, 'vi')).map(a => '<details class="personRow"><summary><b>' + e(a.label) + '</b> · ' + e(roleNames[a.role] || a.role) + (a.position ? ' · ' + e(a.position) : '') + ' · ' + (a.active ? 'Hoạt động' : 'Đã khóa') + ' ' + (a.role !== 'admin' || a.datLai ? pw(a) : '') + '<small>' + e(a.name) + (hoso[a.name]?.phone ? ' · ' + e(hoso[a.name].phone) : '') + (hoso[a.name]?.contact ? ' · ' + e(hoso[a.name].contact) : '') + '</small></summary>' + (a.name === c.user.name ? '<p>Không thể tự khóa hoặc tự đổi quyền tại đây. Đổi mật khẩu của mình ở trang ' + link('/profile', 'Hồ sơ và mật khẩu') + '.</p>' : form(a) + datLai(a)) + '</details>').join('') + '</section>' +
    '<details class="panel inset"><summary>' + icon('inbox') + 'Chuyển dữ liệu từ bản offline</summary><form method="post" action="/migrate" class="stack"><label>Tệp dữ liệu riêng (.json)<input id="migration" type="file" accept=".json" required></label><div id="preview" class="stack"></div></form></details>' +
    '<section class="panel"><div class="panel-head"><h2>' + icon('history') + 'Nhật ký cập nhật · ' + log.length + '</h2></div><form action="/admin" class="identity filters">' + select('Người thao tác', 'actor', option('', 'Tất cả', q.get('actor')) + all.map(a => option(a.name, a.label, q.get('actor'))).join('')) + input('Từ ngày', 'from', q.get('from'), 'date') + input('Đến ngày', 'to', q.get('to'), 'date') + input('Tìm trong lịch sử', 'q', term) + button('Lọc nhật ký', 'primary', 'search') + link('/admin', 'Xóa lọc', 'button') + '</form>' +
    (log.length ? table(['Thời điểm', 'Tài khoản', 'Thao tác', 'Đối tượng', 'Chi tiết'], log.slice((logPage - 1) * logSize, logPage * logSize).map(h => [e(dayTime(h.at)), e(h.by) + '<small>' + e(h.actor) + '</small>', e(h.event), h.id ? link('/task?id=' + encodeURIComponent(h.id), h.id) + ' ' + e(h.target) : e(all.find(a => a.name === h.target)?.label || h.target), e(h.detail)])) +
      (logMax > 1 ? `<div class="pagination">${logPage > 1 ? link('/admin?' + new URLSearchParams([...q].filter(([k]) => k !== 'trang').concat([['trang', String(logPage - 1)]])), 'Trang trước', 'button', 'left') : ''}<span>Trang ${logPage} / ${logMax}</span>${logPage < logMax ? link('/admin?' + new URLSearchParams([...q].filter(([k]) => k !== 'trang').concat([['trang', String(logPage + 1)]])), 'Trang sau', 'button', 'right') : ''}</div>` : '') : '<p class="empty">Không có cập nhật phù hợp.</p>') + '</section>';
}
function bell(c) {
  const items = c.alerts || [];
  const fresh = items.filter(a => a.fresh).length;
  // v15.7: bật thông báo của trình duyệt (hiện khi có việc mới giao, phần phối hợp chờ duyệt… lúc trang đang mở ở thẻ khác)
  const may = c.thongBaoMay === 'default' ? `<button type="button" class="bat-thong-bao" data-bat-thong-bao>${icon('bell')}Bật thông báo trên máy này</button>` : c.thongBaoMay === 'denied' ? '<p class="muted bell-ghi-chu">Trình duyệt đang chặn thông báo của trang; thông báo vẫn hiện trong chuông này.</p>' : '';
  return `<details class="bell"><summary aria-label="Thông báo: ${items.length} mục cần chú ý" title="Việc cần chú ý">${icon('bell')}${items.length ? `<b class="${fresh ? 'fresh' : ''}">${items.length > 99 ? '99+' : items.length}</b>` : ''}</summary><div class="bell-panel"><h3>Việc cần chú ý</h3>${items.length ? `<ul>${items.slice(0, 30).map(a => `<li class="${a.tone}"><a href="${e(a.href)}">${a.fresh ? '<span class="tag green">Mới</span> ' : ''}${e(a.text)}</a>${a.sub ? `<small>${e(a.sub)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Không có việc cần chú ý.</p>'}${may}<a class="button" href="/mine">${icon('user')}Mở Việc của tôi</a></div></details>`;
}
export function render(c) {
  const error = c.error ? `<p role="alert" class="error">${e(c.error)}</p>` : '';
  const notice = c.notice ? `<p role="status" class="notice-line">${icon('check')}${e(c.notice)}</p>` : '';
  if (!c.user) {
    return `<main class="login"><div class="signin"><div class="signin-brand"><img class="signin-art" src="/bo-cong-viec.svg?v=16.5" alt="" width="1060" height="830" fetchpriority="high"><canvas class="art-pieces" aria-hidden="true"></canvas><div class="brand">${brand}</div><div class="signin-message"><div class="eyebrow">ĐIỀU HÀNH NỘI BỘ</div><h1>Theo dõi <br><em>công việc</em></h1><p class="signin-lead">Tiếp nhận · phân công · báo tiến độ · ghi kết quả · báo cáo</p></div><button type="button" class="motion-control" hidden aria-pressed="false"><span>Tạm dừng chuyển động</span></button></div><div class="signin-body"><div class="signin-form"><div class="login-view"><h2>Đăng nhập</h2><p class="muted">Sử dụng tài khoản nội bộ đã được cấp.</p><div class="login-msg">${c.error ? `<p role="alert" class="error">${icon('alert')}<span>${e(c.error)}</span></p>` : ''}${notice}</div>
    <form class="stack" method="post" action="/login" novalidate><label>Tài khoản<span class="input-icon">${icon('user')}<input name="name" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="150" required placeholder="Tên đăng nhập hoặc email" aria-describedby="goi-y-tk"></span><small class="field-hint" id="goi-y-tk" hidden></small></label><label>Mật khẩu<span class="input-icon">${icon('lock')}<input name="password" type="password" autocomplete="current-password" required aria-describedby="goi-y-mk"></span><small class="field-hint" id="goi-y-mk" hidden></small></label><div class="form-row"><label class="nho-dn"><input type="checkbox" name="nho" checked>Duy trì đăng nhập</label><button type="button" class="link-btn" data-recover-open>Quên mật khẩu?</button></div>${button('<span>Đăng nhập</span>', 'primary', 'login')}</form><p class="login-luu-y">${icon('shield')}<span>Dùng máy tính chung: bỏ chọn “Duy trì đăng nhập” và bấm Đăng xuất khi xong việc. Không chia sẻ mật khẩu cho người khác.</span></p></div></div><p class="login-ver">Theo dõi công việc · phiên bản 16.5</p></div></div></main>`;
  }
  const manage = c.managed;
  const nav = [
    link('/cong-khai', 'Bảng phân công', c.page === 'public' ? 'selected' : '', 'grid', c.page === 'public'),
    link('/mine', 'Việc của tôi', c.page === 'mine' ? 'selected' : '', 'user', c.page === 'mine'),
    link('/lich', 'Lịch', c.page === 'calendar' ? 'selected' : '', 'calendar', c.page === 'calendar'),
    link('/quy', 'Nhiệm vụ quý', c.page === 'quarter' ? 'selected' : '', 'layers', c.page === 'quarter'),
    manage ? link('/', 'Công việc', c.page === 'home' ? 'selected' : '', 'list', c.page === 'home') : '',
    manage ? link('/bao-cao', 'Báo cáo', c.page === 'report' ? 'selected' : '', 'file', c.page === 'report') : '',
    manage ? link('/catalog', 'Danh mục 342', c.page === 'catalog' ? 'selected' : '', 'book', c.page === 'catalog') : '',
    c.user.role === 'admin' ? link('/admin', 'Quản trị', c.page === 'admin' ? 'selected' : '', 'shield', c.page === 'admin') : '',
  ].join('');
  const header = `<header><div class="top"><a class="brand" href="/cong-khai">${brand}</a>
    <nav aria-label="Điều hướng">${nav}</nav>
    <div class="session">${bell(c)}<a class="identityLink" href="/profile" title="${e([c.user.label, c.role].filter(Boolean).join(' · '))}&#10;Hồ sơ cá nhân, đổi mật khẩu">${c.avatar || ''}<span>${e(tenGon(c.user))}<small>${e(chucGon(c.user))}</small></span></a><form method="post" action="/logout">${button('Thoát', 'logout', 'logout', ' title="Đăng xuất"')}</form></div></div>
    ${c.passwordPending ? `<div class="pw-reminder">${icon('lock')}Bạn chưa đổi mật khẩu ban đầu. <a href="/profile">Đổi ngay</a> để bảo vệ tài khoản.</div>` : ''}</header>`;
  const body = c.page === 'public' ? publicBoard(c) : c.page === 'admin' ? administration(c) : c.page === 'home' ? home(c) : c.page === 'task' ? task(c) : c.page === 'catalog' ? catalog(c) : c.page === 'report' ? report(c) : c.page === 'calendar' ? calendar(c) : c.page === 'quarter' ? quarterPage(c) : '';
  return `${header}<main>${error}${notice}${body}</main><footer class="site-foot"><span>Ban Xây dựng Đảng · Đảng ủy xã Thạnh Quới</span><span>Theo dõi công việc · phiên bản 16.5</span></footer>`;
}
