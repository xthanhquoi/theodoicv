import { boardPeriod, completion, progressOf, isOpen, congDoan, thoiGianBuoc, tongTuGiao, chuThoiGian, trangThaiPhan, TRANG_THAI_PHAN, tomTatPhoiHop, moiDuocGiao, tenGon, normalize } from './workflow.mjs?v=16.5';
import { status } from './model.mjs?v=16.5';
import { icon, art } from './icons.mjs?v=16.5';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, k => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
const date = v => v ? v.split('-').reverse().join('/') : '—';
const opts = (map, value) => Object.entries(map).map(([k, v]) => '<option value="' + k + '" ' + (k === value ? 'selected' : '') + '>' + v + '</option>').join('');
const password = (label, name, auto) => '<label>' + label + '<input type="password" name="' + name + '" autocomplete="' + auto + '" required ' + (auto === 'new-password' ? 'minlength="10"' : '') + '></label>';
// v16.1: datLai = Quản trị vừa đặt lại về mật khẩu mặc định → phải đặt mật khẩu riêng mới dùng tiếp được
export function changeForm(first, datLai = false) {
  return '<section class="panel personal"><h2>' + (datLai ? 'Đặt mật khẩu riêng để tiếp tục' : first ? 'Đặt mật khẩu cá nhân khi vào lần đầu' : 'Đổi mật khẩu') + '</h2>' + (datLai ? '<p class="mk-nhac">' + icon('lock') + '<span>Quản trị đã đặt lại mật khẩu của bạn về mật khẩu mặc định. Nhiều người biết mật khẩu này, hãy thay ngay bằng mật khẩu của riêng bạn.</span></p>' : '') + '<p>Chọn mật khẩu riêng từ 10 ký tự, không dùng lại mật khẩu ở nơi khác. Sau khi lưu, hãy đăng nhập lại bằng mật khẩu mới.</p><form class="stack" method="post" action="/password">' + password(datLai ? 'Mật khẩu mặc định vừa dùng để đăng nhập' : 'Mật khẩu hiện tại', 'current', 'current-password') + password('Mật khẩu mới', 'next', 'new-password') + password('Nhập lại mật khẩu mới', 'repeat', 'new-password') + '<button class="primary">Lưu mật khẩu mới</button></form></section>';
}
export function eyes(root) {
  for (const input of root.querySelectorAll('input[type=password]')) {
    if (input.parentElement.classList.contains('secretBox')) continue;
    const box = document.createElement('span'); box.className = 'secretBox'; input.before(box); box.append(input);
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'eye'; box.append(btn);
    const sync = () => { const open = input.type === 'text'; btn.setAttribute('aria-label', open ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'); btn.setAttribute('aria-pressed', String(open)); btn.title = btn.getAttribute('aria-label'); btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>' + (open ? '<path d="M3 3l18 18"/>' : '') + '</svg>'; };
    btn.onclick = () => { input.type = input.type === 'password' ? 'text' : 'password'; sync(); }; sync();
  }
}
// Man khoi phuc mat khau: thay cho khung dang nhap khi bam "Quen mat khau?" (cloud-app.mjs dieu khien an/hien).
export const recovery = '<section class="recover-view" aria-labelledby="recover-title" hidden>' +
  '<button type="button" class="link-btn back" data-recover-close>' + icon('left') + 'Quay lại đăng nhập</button>' +
  '<div class="recover-badge" aria-hidden="true">' + icon('lock') + '</div>' +
  '<h2 id="recover-title">Khôi phục mật khẩu</h2>' +
  '<p class="muted recover-lead">Nhập email của tài khoản. Hệ thống sẽ gửi thư kèm liên kết để bạn tự đặt mật khẩu mới.</p>' +
  '<form method="post" action="/recover" class="stack recover-form" novalidate>' +
  '<label>Email đã đăng ký<span class="input-icon">' + icon('mail') + '<input name="login" type="email" inputmode="email" maxlength="150" required autocomplete="email" placeholder="ten@vidu.vn" aria-describedby="recover-error"></span></label>' +
  '<p class="field-error" id="recover-error" hidden></p>' +
  '<button value="mail" class="primary">' + icon('send') + '<span>Gửi liên kết đặt lại</span></button></form>' +
  '<div class="recover-done" role="status" aria-live="polite" hidden></div>' +
  '<div class="recover-alt"><span class="recover-alt-icon" aria-hidden="true">' + icon('user') + '</span><div><b>Tài khoản dùng tên đăng nhập ngắn?</b><p>Tài khoản chưa gắn email không nhận được thư khôi phục. Báo Quản trị hệ thống để được xác minh và đặt lại mật khẩu.</p><button type="button" class="link-btn" data-recover-help>' + icon('mail') + 'Soạn thư gửi Quản trị</button></div></div>' +
  '<p class="recover-note">' + icon('shield') + '<span>Ban Xây dựng Đảng không bao giờ yêu cầu cung cấp mật khẩu qua điện thoại, tin nhắn hay email.</span></p>' +
  '</section>';
// Che bot email khi bao da gui: ltminh69@gmail.com -> lt•••@gmail.com
export const maskEmail = e => String(e).replace(/^(.{1,2})[^@]*(@.+)$/, (m, a, b) => a + '•••' + b);
export const recoveryDone = email => '<span class="done-icon" aria-hidden="true">' + icon('check') + '</span><h3>Đã gửi yêu cầu</h3>' +
  '<p>Nếu <b>' + esc(maskEmail(email)) + '</b> là email của một tài khoản trong hệ thống, thư hướng dẫn đặt lại mật khẩu sẽ đến trong vài phút. Hãy kiểm tra cả mục <b>Thư rác (Spam)</b>.</p>' +
  '<div class="done-actions"><button type="button" class="primary" data-recover-close>Quay lại đăng nhập</button><button type="button" data-recover-again disabled><span>Gửi lại sau <b>60</b> giây</span></button></div>';
export function avatar(person, photo) {
  return /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(photo || '') ? '<img class="portrait" alt="Ảnh đại diện" src="' + photo + '">' : '<span class="portrait">' + esc(tenGon(person).split(' ').map(s => s[0] || '').join('').toLocaleUpperCase('vi')) + '</span>';
}
export async function compress(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 6000000) throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 6 MB.');
  const im = await createImageBitmap(file), size = Math.min(im.width, im.height), cv = document.createElement('canvas'); cv.width = cv.height = 192;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 192, 192); ctx.drawImage(im, (im.width - size) / 2, (im.height - size) / 2, size, size, 0, 0, 192, 192); im.close();
  return cv.toDataURL('image/jpeg', .8);
}
export function profilePage(p, info, email, role) {
  const local = /@theodoicv\.local$/.test(email || '');
  const recover = local
    ? '<section class="panel personal"><h2>' + icon('mail') + 'Email khôi phục mật khẩu</h2><p>Tài khoản đang dùng tên đăng nhập ngắn nên chưa tự lấy lại được mật khẩu khi quên. Nhập email cá nhân để liên kết: Firebase gửi thư xác nhận tới email này; sau khi bấm liên kết trong thư, bạn <b>đăng nhập bằng email đó</b> và dùng được chức năng Quên mật khẩu.</p><form method="post" action="/recovery-email" class="stack"><label>Email cá nhân<input type="email" name="email" maxlength="150" required autocomplete="email"></label><label>Mật khẩu hiện tại (xác nhận)<input type="password" name="current" required autocomplete="current-password"></label><button class="primary">Gửi thư xác nhận</button></form></section>'
    : '<section class="panel personal"><h2>' + icon('mail') + 'Email đăng nhập</h2><p>' + esc(email) + '</p><p class="muted">Email này nhận được liên kết đặt lại mật khẩu khi chọn Quên mật khẩu ở trang đăng nhập.</p></section>';
  return '<div class="title has-art"><div class="title-main">' + art('anh-bao-mat', 'title-art') + '<div><div class="eyebrow">TÀI KHOẢN CÁ NHÂN</div><h1>Hồ sơ và mật khẩu</h1></div></div></div>' +
    '<div class="personalGrid"><section class="panel personal"><h2>Hồ sơ cá nhân</h2><div class="profileHead">' + avatar(p, info.photo) + '<div><b>' + esc(p.label) + '</b><small>' + esc(role) + '</small><small>' + esc((email || '').replace(/@theodoicv\.local$/, '')) + '</small></div></div><form method="post" action="/profile" class="stack"><label>Ảnh đại diện · JPG, PNG, WebP dưới 6 MB<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><label>Số điện thoại liên hệ<input type="tel" maxlength="30" name="phone" value="' + esc(info.phone) + '"></label><label>Email liên hệ<input type="email" maxlength="150" name="contact" value="' + esc(info.contact) + '"></label><p class="muted">Số điện thoại, email liên hệ chỉ hiển thị cho bạn và quản trị hệ thống. Email liên hệ không thay đổi tài khoản đăng nhập.</p><div class="actions"><button class="primary">Lưu hồ sơ</button>' + (info.photo ? '<button value="remove">Gỡ ảnh</button>' : '') + '</div></form></section>' + changeForm(false) + recover + '</div>';
}
export function personalRows(board, p, q, today) {
  const kind = q.get('period') || 'month', day = /^\d{4}-\d\d-\d\d$/.test(q.get('date')) ? q.get('date') : today, by = ['deadline', 'finished'].includes(q.get('by')) ? q.get('by') : 'assigned', role = q.get('role') || 'all';
  let { from, to } = boardPeriod(new URLSearchParams({ period: kind === 'all' ? 'month' : kind, date: day }), today);
  if (kind === 'quarter') { const y = +day.slice(0, 4), m = Math.floor((+day.slice(5, 7) - 1) / 3) * 3; from = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10); to = new Date(Date.UTC(y, m + 3, 0)).toISOString().slice(0, 10); }
  if (kind === 'custom') { from = q.get('from') || today; to = q.get('to') || today; if (![from, to].every(v => /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v))) || from > to) from = to = today; }
  if (kind === 'all') { from = ''; to = ''; }
  const rows = [];
  for (const t of board) {
    const lead = t.ownerId ? t.ownerId === p.name : t.owner === p.label, partner = Array.isArray(t.partnerIds) ? t.partnerIds.includes(p.name) : t.partners.includes(p.label);
    if (!(role === 'lead' ? lead : role === 'partner' ? partner : lead || partner)) continue;
    const mark = t[by]; if (kind !== 'all' && (!mark || (from && mark < from) || (to && mark > to))) continue;
    const alert = status(t, today);
    const st = q.get('state');
    if (st === 'done' && t.phase !== 'done' || st === 'open' && t.phase === 'done' || st === 'late' && alert !== 'Quá hạn' || st === 'review' && t.phase !== 'submitted' || st === 'returned' && t.phase !== 'returned') continue;
    rows.push({ ...t, assignee: t.owner, partnerLabels: t.partners, alert, part: lead ? 'Chủ trì' : 'Phối hợp', output: { number: t.outputNumber, title: t.outputTitle, issued: t.outputIssued } });
  }
  rows.sort((a, b) => String(b[by] || '').localeCompare(String(a[by] || '')));
  return { rows, kind, day, by, role, from, to };
}
const toneOf = s => /Quá hạn|Trễ|Trả bổ sung/.test(s) ? 'red' : /Sắp|Đến hạn|Thiếu/.test(s) ? 'amber' : /Vượt|đúng hạn|Đã hoàn thành/.test(s) ? 'green' : /duyệt/.test(s) ? 'purple' : 'blue';
// v15.7: tasks = hồ sơ đầy đủ đọc được (việc của mình) để biết phần phối hợp, mốc thời gian
const toneTT = { chua: 'blue', cu: 'blue', khong: 'gray', dang: 'blue', tra: 'red', xong: 'purple', duyet: 'green' };
// ---- v16.4 (14/12/2026): "Việc cần chú ý" – một bảng rộng cuộn trong vùng, bộ lọc gọn ở chân bảng ----
// Thay dải 6 thẻ hẹp (tên việc dài làm thẻ kéo dài xuống). Người dùng: "nên cho cột đó rộng ra, hoặc đưa vào bảng cuộn xuống xem nhiều,
// có bộ lọc gọn cuối bảng". Một việc có thể thuộc nhiều nhóm (vd. trả bổ sung và quá hạn): hiện đủ nhãn, lọc nhóm nào cũng thấy.
// Lọc tại chỗ, không tải lại trang: cloud-app.mjs locChuY() (nhớ nhóm và chữ tìm trong phiên). Thứ tự nhóm = thứ tự ưu tiên khi sắp xếp.
// Hạn (quá hạn, đến hạn, sắp đến hạn) chỉ xét việc mình chủ trì, như dải thẻ cũ.
export const NHOM_CHU_Y = [
  ['qua-han', 'Quá hạn', 'red'], ['hom-nay', 'Đến hạn hôm nay', 'amber'], ['tra', 'Trả bổ sung', 'red'],
  ['cho-duyet', 'Phối hợp chờ duyệt', 'purple'], ['sap-han', 'Sắp đến hạn', 'amber'], ['moi', 'Mới giao', 'blue'],
];
const thuTuCY = k => NHOM_CHU_Y.findIndex(n => n[0] === k);
// Không còn bước Nhận việc (v16.4): việc mới giao hiện "Mới giao" tới khi người được giao mở xem việc trên máy này (daXem = dấu đã xem
// của chuông, localStorage) hoặc đã thao tác trên việc.
const laMoi = (f, uid, daXem) => !!f && moiDuocGiao(f, uid) && !daXem[f.id];
function viecChuY(board, p, today, full, daXem) {
  const ds = new Map();
  const them = (t, ct, k) => { const x = ds.get(t.id) || { t, ct, nhom: [] }; if (!x.nhom.includes(k)) x.nhom.push(k); ds.set(t.id, x); };
  for (const t of board) {
    if (!isOpen(t.phase)) continue;
    const ct = t.ownerId === p.name, ph = (t.partnerIds || []).includes(p.name), f = full.get(t.id);
    if (!ct && !ph) continue;
    if (ct) {
      const st = status(t, today);
      if (st === 'Quá hạn') them(t, ct, 'qua-han'); else if (st === 'Đến hạn hôm nay') them(t, ct, 'hom-nay'); else if (st === 'Sắp đến hạn') them(t, ct, 'sap-han');
      if (t.phase === 'returned') them(t, ct, 'tra');
      if ((tomTatPhoiHop(f)?.choDuyet || 0) > 0) them(t, ct, 'cho-duyet');
    } else if (trangThaiPhan(f?.phan?.[p.name]) === 'tra') them(t, ct, 'tra');
    if (laMoi(f, p.name, daXem)) them(t, ct, 'moi');
  }
  const ds2 = [...ds.values()];
  for (const x of ds2) x.nhom.sort((a, b) => thuTuCY(a) - thuTuCY(b));
  return ds2.sort((a, b) => thuTuCY(a.nhom[0]) - thuTuCY(b.nhom[0]) || String(a.t.deadline || '9999').localeCompare(String(b.t.deadline || '9999')) || a.t.title.localeCompare(b.t.title, 'vi'));
}
function bangChuY(ds) {
  if (!ds.length) return '<section class="panel personal chu-y"><h2>' + icon('bell') + ' Việc cần chú ý</h2><p class="chu-y-het">' + icon('check') + '<span>Không có việc quá hạn, đến hạn, trả bổ sung, chờ duyệt hay việc mới giao.</span></p></section>';
  const nhan = Object.fromEntries(NHOM_CHU_Y.map(([k, ten, mau]) => [k, '<span class="tag ' + mau + '">' + ten + '</span>']));
  const dem = k => ds.filter(x => x.nhom.includes(k)).length;
  const dong = ds.map(x => {
    const t = x.t, href = '#/task?id=' + encodeURIComponent(t.id);
    return '<tr data-nhom="' + x.nhom.join(' ') + '" data-tim="' + esc(normalize(t.id + ' ' + t.title + ' ' + (t.owner || ''))) + '">' +
      '<td data-label="Nhiệm vụ"><small class="cy-ma">' + esc(t.id) + '</small><a class="task-title" href="' + href + '">' + esc(t.title) + '</a></td>' +
      '<td data-label="Vai trò">' + (x.ct ? 'Chủ trì' : 'Phối hợp<small class="cy-phu">Chủ trì: ' + esc(t.owner || '—') + '</small>') + '</td>' +
      '<td data-label="Hạn" class="nowrap">' + esc(date(t.deadline)) + '</td>' +
      '<td data-label="Cần chú ý"><span class="cy-nhan">' + x.nhom.map(k => nhan[k]).join('') + '</span></td></tr>';
  }).join('');
  const nut = (k, ten, so, mau = '') => '<button type="button" class="quick-filter cy-loc' + (mau ? ' cy-' + mau : '') + (k === 'tat-ca' ? ' is-active' : '') + '" data-loc-chu-y="' + k + '" aria-pressed="' + (k === 'tat-ca') + '"' + (so ? '' : ' disabled') + '>' + ten + '<small>' + so + '</small></button>';
  return '<section class="panel personal chu-y" data-chu-y><h2>' + icon('bell') + ' Việc cần chú ý · ' + ds.length + '<span class="cy-dem" data-cy-dem aria-live="polite"></span></h2>' +
    '<div class="vung-ds chu-y-vung"><div class="vung-ds-than chu-y-than" tabindex="0" role="region" aria-label="Việc cần chú ý, cuộn trong vùng">' +
    '<div class="table-wrap"><table class="cards-on-mobile chu-y-bang"><thead><tr><th scope="col">Nhiệm vụ</th><th scope="col">Vai trò</th><th scope="col">Hạn</th><th scope="col">Cần chú ý</th></tr></thead><tbody>' + dong + '</tbody></table></div>' +
    '<p class="chu-y-trong" data-cy-trong hidden>Không có việc phù hợp bộ lọc.</p></div>' +
    '<div class="vung-ds-chan chu-y-loc"><div class="cy-nhom" role="group" aria-label="Lọc việc cần chú ý theo nhóm">' + nut('tat-ca', 'Tất cả', ds.length) + NHOM_CHU_Y.map(([k, ten, mau]) => nut(k, ten, dem(k), mau)).join('') + '</div>' +
    '<label class="cy-tim"><span class="input-icon">' + icon('search') + '<input type="search" data-cy-tim placeholder="Tìm trong bảng" aria-label="Tìm theo tên việc, mã việc hoặc người chủ trì" autocomplete="off" enterkeyhint="search"></span></label></div></div></section>';
}
export function personalPage(board, p, q, today, tasks = [], daXem = {}) {
  const { rows, kind, day, by, role, from, to } = personalRows(board, p, q, today);
  const full = new Map(tasks.map(t => [t.id, t]));
  const done = rows.filter(t => t.phase === 'done'), lead = rows.filter(t => t.part === 'Chủ trì').length;
  const metrics = [['Tổng việc', rows.length], ['Chủ trì', lead], ['Phối hợp', rows.length - lead], ['Hoàn thành', done.length], ['Chờ duyệt', rows.filter(t => t.phase === 'submitted').length], ['Quá hạn chưa xong', rows.filter(t => t.alert === 'Quá hạn').length]];
  const period = { week: 'Tuần', month: 'Tháng', quarter: 'Quý', year: 'Năm', custom: 'Tùy chọn', all: 'Toàn bộ' };
  const card = t => {
    const pct = progressOf(t) ?? 0, mine = t.part === 'Chủ trì' && isOpen(t.phase), f = full.get(t.id), href = '#/task?id=' + encodeURIComponent(t.id);
    // v15.7: phần phối hợp – trạng thái, nút Hoàn thành phần phối hợp / Duyệt phần phối hợp (v16.4: bỏ nút Nhận việc)
    const minh = f?.phan?.[p.name], k = trangThaiPhan(minh, f, p.name), laPH = t.part === 'Phối hợp', moi = laMoi(f, p.name, daXem);
    const tt = (f && laPH ? ' · <span class="tag ' + toneTT[k] + '">' + esc(TRANG_THAI_PHAN[k]) + '</span>' : '') + (moi ? ' · <span class="tag blue">Mới giao</span>' : '');
    const s = !laPH && f ? tomTatPhoiHop(f) : null;
    const phLine = s ? '<small class="ph-nho">' + icon('users') + 'Phối hợp ' + s.xong + '/' + s.tong + ' xong' + (s.choDuyet ? ' · <b>' + s.choDuyet + ' phần chờ bạn duyệt</b>' : '') + (s.tra ? ' · ' + s.tra + ' đã trả lại' : '') + '</small>' : '';
    // v16.5: thời gian công đoạn của mình (không cộng dồn; chủ trì tính từ khi phần phối hợp cuối cùng hoàn thành), tổng từ lúc giao trong ngoặc
    const ct = f ? congDoan(f) : null, cua = laPH ? ct?.phoiHop.find(x => x.uid === p.name) : ct?.chuTri;
    const chuTG = cua?.xong != null ? chuThoiGian(thoiGianBuoc(cua), tongTuGiao(ct, cua.xong)) : '';
    const tg = chuTG ? '<small class="moc-sau">Thời gian thực hiện: ' + esc(chuTG) + '</small>' : '';
    const nut = [];
    if (laPH && f && isOpen(t.phase) && !minh?.xong) nut.push('<a class="button primary" href="' + href + '">' + icon('send') + 'Hoàn thành phần phối hợp</a>');
    if (mine && s?.choDuyet) nut.push('<a class="button primary" href="' + href + '">' + icon('check') + 'Duyệt phần phối hợp</a>');
    if (mine) nut.push('<a class="button" href="' + href + '">' + icon('clock') + 'Báo tiến độ</a>', '<a class="button' + (s?.choDuyet ? '' : ' primary') + '" href="' + href + '">' + icon('send') + 'Báo hoàn thành</a>');
    return '<article class="myRow ' + toneOf(t.alert) + '"><small>' + esc(t.id) + ' · ' + t.part + (t.phase === 'returned' ? ' · <span class="tag red">Trả bổ sung</span>' : '') + tt + '</small><h3><a href="' + href + '">' + esc(t.title) + '</a></h3><span><span class="badge ' + toneOf(t.alert) + '">' + esc(t.alert) + '</span> Hạn ' + esc(date(t.deadline)) + (t.phase === 'submitted' ? ' · Đã báo hoàn thành' : ' · ' + pct + '%') + '</span>' + (t.phase === 'submitted' ? '' : '<progress max="100" value="' + pct + '"></progress>') + '<small>Giao ' + esc(date(t.assigned)) + ' · Chủ trì ' + esc(t.owner) + (t.partners?.length ? ' · Phối hợp ' + esc(t.partners.join(', ')) : '') + '</small>' + phLine + (laPH && k === 'tra' ? '<p class="ph-tra-nho">' + icon('undo') + 'Chủ trì trả lại: ' + esc(minh.tra) + '</p>' : '') + tg + (t.finished ? '<p>Hoàn thành ' + esc(date(t.finished)) + ' · ' + esc(completion(t)?.days ?? '—') + ' ngày · ' + esc(t.outputNumber) + ' ' + esc(t.outputTitle) + '</p>' : '') + (nut.length ? '<div class="row-actions">' + nut.join('') + '</div>' : '') + '</article>';
  };
  const working = board.filter(t => (t.ownerId === p.name || (t.partnerIds || []).includes(p.name)) && (isOpen(t.phase) || t.phase === 'submitted'))
    .map(t => ({ ...t, assignee: t.owner, alert: status(t, today), part: t.ownerId === p.name ? 'Chủ trì' : 'Phối hợp', output: null }))
    .sort((a, b) => (a.part === b.part ? 0 : a.part === 'Chủ trì' ? -1 : 1) || String(a.deadline || '9999').localeCompare(String(b.deadline || '9999')));
  return '<section class="hero has-art">' + art('anh-viec-cua-toi', 'hero-art') + '<div class="title"><div><div class="eyebrow">VIỆC CỦA TÔI</div><h1>' + esc(p.label) + '</h1></div></div><div class="hero-meta"><span>' + working.filter(t => t.part === 'Chủ trì').length + ' việc chủ trì đang làm · ' + working.filter(t => t.part === 'Phối hợp').length + ' việc phối hợp</span><span>' + icon('calendar') + 'Hôm nay ' + esc(date(today)) + '</span></div></section>' +
    bangChuY(viecChuY(board, p, today, full, daXem)) +
    '<section class="panel personal"><h2>' + icon('list') + ' Việc đang làm · ' + working.length + '</h2>' + (working.length ? working.map(card).join('') : '<div class="empty">' + art('anh-trong', 'empty-art', true) + '<p>Không có việc đang thực hiện. Việc mới được giao sẽ hiện tại đây.</p></div>') + '</section>' +
    '<section class="panel personal"><h2>' + icon('file') + ' Báo cáo cá nhân theo kỳ · ' + (kind === 'all' ? 'toàn bộ thời gian' : esc(date(from)) + ' – ' + esc(date(to))) + '</h2><form method="get" action="/mine" class="identity"><label>Kỳ báo cáo<select name="period">' + opts(period, kind) + '</select></label><label data-standard>Ngày trong kỳ<input name="date" type="date" value="' + esc(day) + '"></label><label data-custom>Từ ngày<input name="from" type="date" value="' + esc(from) + '"></label><label data-custom>Đến ngày<input name="to" type="date" value="' + esc(to) + '"></label><label>Mốc thống kê<select name="by">' + opts({ assigned: 'Ngày giao', deadline: 'Hạn xử lý', finished: 'Ngày hoàn thành' }, by) + '</select></label><label>Vai trò<select name="role">' + opts({ all: 'Tất cả', lead: 'Chủ trì', partner: 'Phối hợp' }, role) + '</select></label><label>Trạng thái<select name="state">' + opts({ all: 'Tất cả', open: 'Chưa xong', review: 'Chờ duyệt', returned: 'Trả bổ sung', done: 'Hoàn thành', late: 'Quá hạn' }, q.get('state') || 'all') + '</select></label><button class="primary">Tổng hợp</button></form><div class="actions"><button data-export="docx">' + icon('download') + 'Xuất Word</button><button data-export="xlsx">' + icon('download') + 'Xuất Excel</button></div><small>Tệp xuất theo kết quả đang hiển thị. Nhấn Tổng hợp sau khi đổi bộ lọc.</small></section><div class="cards">' + metrics.map(([k, n]) => '<div class="card"><strong>' + n + '</strong><span>' + k + '</span></div>').join('') + '</div><section class="panel personal"><h2>Kết quả theo hạn giao</h2><p>' + ['Vượt tiến độ', 'Hoàn thành đúng hạn', 'Trễ hạn'].map(k => k + ' · ' + done.filter(t => t.alert === k).length).join(' &nbsp; / &nbsp; ') + '</p>' + rows.map(card).join('') + (rows.length ? '' : '<p>Không có nhiệm vụ phù hợp trong kỳ này.</p>') + '</section>';
}
export async function personalFile(ext, board, p, q, today, tasks = []) {
  const { office, types } = await import('./office.mjs?v=16.5');
  const { rows, by, from, to, role, kind } = personalRows(board, p, q, today);
  const filters = new URLSearchParams({ by, from: from || '', to: to || '', person: p.label, q: ({ lead: 'Chủ trì', partner: 'Phối hợp', all: 'Mọi vai trò' })[role], status: ({ open: 'Chưa xong', done: 'Hoàn thành', late: 'Quá hạn', review: 'Chờ duyệt', returned: 'Trả bổ sung' })[q.get('state')] || '' });
  // v15.7: báo cáo cá nhân theo thể thức văn bản của Đảng, kèm thời gian thực hiện (hồ sơ đầy đủ của việc mình tham gia)
  const bytes = await office(ext, rows, filters, [], today, { kind: 'canhan', nguoi: p, vaiTro: role, ky: kind, chiTiet: new Map(tasks.map(t => [t.id, t])) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type: types[ext] })); a.download = 'bao-cao-ca-nhan-' + today + '.' + ext; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
