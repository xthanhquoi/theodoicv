import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, sendPasswordResetEmail, inMemoryPersistence, browserSessionPersistence, indexedDBLocalPersistence, setPersistence, verifyBeforeUpdateEmail } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import { getFirestore, collection, doc, setDoc, getDoc, onSnapshot, runTransaction, serverTimestamp, query, where } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import { config, mayChuMatKhau } from './firebase-config.mjs?v=16.5';
import { render, CO_TRANG } from './view.mjs?v=16.5';
import { animateArtwork, animateIllustrations } from './motion.mjs?v=16.5';
import { applyAction, publish, filterTasks, publicView, manages, today, status, danhSachQuy } from './model.mjs?v=16.5';
import { completion, boardPeriod, withinBoardPeriod, progressOf, isOpen, roleNames, gio, nhanSanPham, timSanPham, goiYSanPham, dinhMuc, nhanViec, msOf, congDoan, thoiGianBuoc, tongTuGiao, soGioThuc, trangThaiPhan, moiDuocGiao, kyQuy, dauHieuMat, normalize } from './workflow.mjs?v=16.5';
import { eyes, changeForm, recovery, recoveryDone, avatar, compress, profilePage, personalPage, personalFile, esc } from './personal.mjs?v=16.5';
import { audit } from './ra-soat.mjs?v=16.5';
import { icon } from './icons.mjs?v=16.5';

const area = document.querySelector('#cloud-app');
const catalog = await fetch('./catalog.json?v=16.5').then(r => r.json());
const app = initializeApp(config, 'theo-doi-cong-viec');
const auth = getAuth(app), db = getFirestore(app);
const paths = { people: 'tdcv_nguoi', tasks: 'tdcv_nhiemvu', board: 'tdcv_bangphancong', log: 'tdcv_nhatky', hoso: 'tdcv_hoso' };
const ADMIN_MAIL = 'ltminh69@gmail.com';
let profile = null, info = {}, people = [], tasks = [], board = [], events = [], hoso = null, subscriptions = [], ticket = 0;
let banner = '', notice = '', noticeUntil = 0, skip = false, dirty = false, stale = false, pending = null, destroyMotion, secondary, auditResult = null;
let ownTasks = { owner: new Map(), partner: new Map() }, loaded = { board: false, tasks: false };
let recoverMode = false, recoverTimer = 0;
// v15.7: mốc giờ máy chủ (serverTimestamp) đang chờ ghi thì lấy giờ ước tính thay cho null
const rows = snapshot => snapshot.docs.map(d => d.data({ serverTimestamps: 'estimate' }));
let noticeRoute = '';
const say = message => { notice = message; noticeUntil = Date.now() + 7000; noticeRoute = ''; };
const ref = (group, id) => doc(db, paths[group], id);
const route = () => new URL(location.hash.slice(1) || '/', 'https://cong-viec.invalid');
const visit = path => { if (location.hash === '#' + path) draw(); else location.hash = path; };
const fmt = d => d ? d.split('-').reverse().join('/') : '—';
const countStatuses = list => list.reduce((out, t) => { out[t.alert] = (out[t.alert] || 0) + 1; if (t.phase === 'returned' && t.alert !== 'Trả bổ sung') out['Trả bổ sung'] = (out['Trả bổ sung'] || 0) + 1; return out; }, Object.create(null));
const byStatus = (list, st) => st ? list.filter(t => t.alert === st || (st === 'Trả bổ sung' && t.phase === 'returned')) : list;

// Danh dau da xem de chuong thong bao biet viec nao co cap nhat moi.
const seenKey = () => 'tdcv_seen_' + (profile?.name || '');
const loadSeen = () => { try { return JSON.parse(localStorage.getItem(seenKey()) || '{}'); } catch { return {}; } };
const markSeen = t => { if (!profile || !t) return; const s = loadSeen(); if ((s[t.id] || 0) < t.revision) { s[t.id] = t.revision; try { localStorage.setItem(seenKey(), JSON.stringify(s)); } catch { /* bo nho day */ } } };

function visibleUpdate() {
  const active = document.activeElement;
  if (dirty || active?.matches('input,textarea,select') || area.querySelector('#preview button,details[open] form,dialog[open]')) { stale = true; showStaleChip(); return; }
  draw();
}
function showStaleChip() {
  if (document.querySelector('.refresh-chip')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'refresh-chip';
  b.textContent = 'Có cập nhật mới · Làm mới';
  b.onclick = () => { dirty = false; draw(); };
  document.body.append(b);
}
function listen(group, handler, onError) {
  return onSnapshot(collection(db, paths[group]), snapshot => { handler(snapshot); visibleUpdate(); }, () => {
    if (onError) onError(); else banner = 'Kho công việc chưa cấp quyền đọc. Kiểm tra cấu hình và quy tắc Firebase.';
    visibleUpdate();
  });
}
// v16.1: dừng các luồng đọc rồi mới đăng xuất, nếu không lỗi mất quyền đọc của chúng có thể ghi đè dòng báo vừa đặt
const dangXuat = () => { subscriptions.forEach(stop => stop()); subscriptions = []; return signOut(auth); };
function subscribe(uid) {
  subscriptions.push(onSnapshot(ref('people', uid), snap => {
    const p = snap.data();
    if (!profile && p?.active) { location.reload(); return; }
    if (!profile) return;
    // v16.1: Quản trị vừa đặt lại mật khẩu → phiên đang mở ở mọi máy thoát ngay
    const datLai = !!p?.datLai && p.datLai !== profile.datLai;
    if (!p?.active || p.role !== profile.role || p.label !== profile.label || datLai) {
      profile = null; tasks = []; people = []; events = []; board = [];
      banner = p?.active && datLai ? 'Quản trị vừa đặt lại mật khẩu của tài khoản này. Đăng nhập lại bằng mật khẩu Quản trị cung cấp.' : 'Quyền truy cập của tài khoản vừa thay đổi. Vui lòng đăng nhập lại.';
      dangXuat(); visit('/login');
    } else if (p.position !== profile.position) { profile = { ...p, name: uid }; visibleUpdate(); }
  }, () => {}));
  if (!profile) return;
  subscriptions.push(listen('board', s => { board = rows(s); loaded.board = true; }));
  if (manages(profile)) {
    subscriptions.push(listen('people', s => { people = s.docs.map(d => ({ ...d.data(), name: d.id })); }));
    subscriptions.push(listen('tasks', s => { tasks = rows(s); loaded.tasks = true; kiemViecMoi(); }));
  } else {
    // Nguoi chu tri / phoi hop chi doc nhiem vu cua minh (quy tac v15).
    const col = collection(db, paths.tasks);
    const merge = () => { tasks = [...new Map([...ownTasks.partner, ...ownTasks.owner]).values()]; loaded.tasks = true; kiemViecMoi(); };
    const fail = () => { loaded.tasks = true; loaded.denied = true; visibleUpdate(); };
    const doc2 = d => [d.id, d.data({ serverTimestamps: 'estimate' })];
    subscriptions.push(onSnapshot(query(col, where('owner', '==', uid)), s => { ownTasks.owner = new Map(s.docs.map(doc2)); merge(); visibleUpdate(); }, fail));
    subscriptions.push(onSnapshot(query(col, where('partners', 'array-contains', uid)), s => { ownTasks.partner = new Map(s.docs.map(doc2)); merge(); visibleUpdate(); }, fail));
  }
  if (profile.role === 'admin') {
    subscriptions.push(onSnapshot(collection(db, paths.log), s => { events = rows(s).map(h => ({ ...h, at: h.at?.toDate?.().toISOString() || new Date().toISOString() })); visibleUpdate(); }, () => notify('Không đọc được nhật ký tài khoản.')));
    subscriptions.push(onSnapshot(collection(db, paths.hoso), s => { hoso = Object.fromEntries(s.docs.map(d => { const { photo, ...rest } = d.data(); return [d.id, rest]; })); visibleUpdate(); }, () => { hoso = null; }));
  }
}

onAuthStateChanged(auth, async user => {
  const mine = ++ticket;
  subscriptions.forEach(stop => stop());
  subscriptions = [];
  profile = null; info = {}; people = []; tasks = []; board = []; events = []; hoso = null; pending = null; skip = false; auditResult = null;
  ownTasks = { owner: new Map(), partner: new Map() }; loaded = { board: false, tasks: false };
  if (user) {
    try {
      const record = await getDoc(ref('people', user.uid));
      if (mine !== ticket) return;
      if (record.data()?.active === true) {
        profile = { ...record.data(), name: user.uid };
        try { const own = await getDoc(doc(db, paths.hoso, user.uid)); if (mine !== ticket) return; info = own.data() || {}; } catch { info = {}; }
      } else banner = 'Tài khoản đã đăng nhập nhưng chưa được cấp quyền hoặc đã bị khóa trong ứng dụng công việc.';
    } catch {
      if (mine !== ticket) return;
      banner = 'Chưa đọc được hồ sơ phân quyền. Kiểm tra kết nối mạng rồi tải lại trang.';
    }
    subscribe(user.uid);
  }
  const path = route().pathname;
  if (profile && (path === '/login' || path === '/')) visit(manages(profile) ? (path === '/login' ? '/' : '/') : '/mine');
  else draw();
});

function alertsFor(date) {
  const out = [];
  if (!profile) return out;
  const seen = loadSeen();
  const fresh = id => { const t = tasks.find(x => x.id === id); const last = t?.history?.[t.history.length - 1]; return !!last && last.actor !== profile.name && (seen[id] || 0) < t.revision; };
  const href = id => '/task?id=' + encodeURIComponent(id);
  // v15.7: việc mới giao, phần phối hợp chờ mình duyệt, phần phối hợp của mình bị chủ trì trả lại.
  // v16.4: không còn bước Nhận việc – việc mới giao hiện "Mới" tới khi mở xem nhiệm vụ trên máy này (hoặc đã thao tác trên việc).
  const me = profile.name, moiGiao = new Set();
  for (const t of tasks) {
    if (!isOpen(t.phase)) continue;
    const laCT = t.owner === me, laPH = (t.partners || []).includes(me), p = t.phan?.[me];
    if (!laCT && !laPH) continue;
    if (moiDuocGiao(t, me) && !seen[t.id]) { moiGiao.add(t.id); out.push({ tone: 'blue', text: (laCT ? 'Việc chủ trì mới: ' : 'Việc phối hợp mới: ') + t.title, sub: (laCT ? '' : 'Chủ trì ' + (t.ownerLabel || '') + ' · ') + 'hạn ' + fmt(t.deadline), href: href(t.id), fresh: true }); }
    if (laPH && trangThaiPhan(p) === 'tra') out.push({ tone: 'red', text: 'Chủ trì trả lại phần phối hợp: ' + t.title, sub: p.tra, href: href(t.id), fresh: true });
    if (laCT) (t.partners || []).forEach((uid, i) => { if (trangThaiPhan(t.phan?.[uid]) === 'xong') out.push({ tone: 'purple', text: (t.partnerLabels?.[i] || uid) + ' đã hoàn thành phần phối hợp: ' + t.title, sub: 'Chờ bạn duyệt', href: href(t.id), fresh: true }); });
  }
  for (const b of board.filter(b => b.ownerId === profile.name)) {
    const st = status(b, date);
    if (b.phase === 'returned') out.push({ tone: 'red', text: 'Trả bổ sung: ' + b.title, sub: 'Hạn ' + fmt(b.deadline), href: href(b.id), fresh: fresh(b.id) });
    else if (isOpen(b.phase) && ['Quá hạn', 'Đến hạn hôm nay', 'Sắp đến hạn'].includes(st)) out.push({ tone: st === 'Quá hạn' ? 'red' : 'amber', text: st + ': ' + b.title, sub: 'Hạn ' + fmt(b.deadline), href: href(b.id), fresh: fresh(b.id) });
    else if (isOpen(b.phase) && fresh(b.id) && !moiGiao.has(b.id)) out.push({ tone: 'blue', text: 'Có cập nhật: ' + b.title, sub: 'Hạn ' + fmt(b.deadline), href: href(b.id), fresh: true });
  }
  for (const b of board.filter(b => (b.partnerIds || []).includes(profile.name) && isOpen(b.phase) && fresh(b.id) && !moiGiao.has(b.id))) out.push({ tone: 'blue', text: 'Phối hợp: ' + b.title, sub: 'Chủ trì ' + b.owner + ' · hạn ' + fmt(b.deadline), href: href(b.id), fresh: true });
  const count = (fn) => tasks.filter(fn).length;
  if (['leader', 'admin'].includes(profile.role)) {
    const n1 = count(t => t.phase === 'intake'); if (n1) out.push({ tone: 'blue', text: n1 + ' hồ sơ chờ giao việc', href: '/?status=' + encodeURIComponent('Chờ giao việc') });
    const n2 = count(t => t.phase === 'submitted'); if (n2) out.push({ tone: 'purple', text: n2 + ' kết quả chủ trì đã báo, đang chờ Văn thư duyệt', href: '/?status=' + encodeURIComponent('Chờ duyệt') });
  } else if (profile.role === 'clerk') {
    const n2 = count(t => t.phase === 'submitted'); if (n2) out.push({ tone: 'purple', text: n2 + ' kết quả chờ duyệt: xem sản phẩm, ghi văn bản hoặc trả bổ sung', href: '/?status=' + encodeURIComponent('Chờ duyệt') });
  }
  if (manages(profile)) { const n3 = count(t => isOpen(t.phase) && t.deadline && t.deadline < date); if (n3) out.push({ tone: 'red', text: n3 + ' việc quá hạn trong toàn Ban', href: '/?status=' + encodeURIComponent('Quá hạn') }); }
  return out;
}

// ---- v15.7: thông báo việc mới giao, phần phối hợp báo xong / bị trả lại / được duyệt ----
// Mỗi sự kiện báo một lần trên mỗi máy (khóa lưu localStorage): khung thông báo nổi trong trang; trang đang ở thẻ khác thì
// thêm thông báo của trình duyệt (nếu người dùng đã bật trong chuông). Chuông vẫn giữ mục cần xử lý đến khi xong.
const daBaoKey = () => 'tdcv_da_bao_' + (profile?.name || '');
function suKienMoi() {
  const me = profile?.name, out = [];
  if (!me) return out;
  const lucSuKien = (t, ten, tien) => { const h = t.history || []; for (let i = h.length - 1; i >= 0; i--) if (h[i].event === ten && (!tien || String(h[i].detail || '').startsWith(tien))) return h[i].at; return ''; };
  for (const t of tasks) {
    const laCT = t.owner === me, laPH = (t.partners || []).includes(me), p = t.phan?.[me];
    if ((!laCT && !laPH) || t.phase === 'cancelled') continue;
    const id = t.id, mo = isOpen(t.phase);
    if (moiDuocGiao(t, me)) out.push({ key: 'giao:' + id + ':' + msOf(t.giao[me]), tieuDe: laCT ? 'Bạn được giao chủ trì' : 'Bạn được giao phối hợp', noiDung: t.title, phu: (laCT ? '' : 'Chủ trì ' + (t.ownerLabel || '') + ' · ') + 'hạn ' + fmt(t.deadline), id, tone: 'blue' });
    if (mo && laPH && trangThaiPhan(p) === 'tra') out.push({ key: 'tra:' + id + ':' + lucSuKien(t, 'Chủ trì trả lại phần phối hợp', (t.partnerLabels?.[t.partners.indexOf(me)] || '') + ':'), tieuDe: 'Chủ trì trả lại phần phối hợp', noiDung: t.title, phu: p.tra, id, tone: 'red' });
    if (laPH && p?.duyet) out.push({ key: 'duyet:' + id + ':' + msOf(p.duyet), tieuDe: 'Chủ trì đã duyệt phần phối hợp của bạn', noiDung: t.title, id, tone: 'green' });
    if (laCT && mo) (t.partners || []).forEach((uid, i) => { const q = t.phan?.[uid]; if (trangThaiPhan(q) === 'xong') out.push({ key: 'xongph:' + id + ':' + uid + ':' + msOf(q.xong), tieuDe: (t.partnerLabels?.[i] || uid) + ' đã hoàn thành phần phối hợp', noiDung: t.title, phu: 'Chờ bạn duyệt', id, tone: 'purple' }); });
    if (laCT && t.phase === 'returned') out.push({ key: 'trabs:' + id + ':' + lucSuKien(t, 'Trả bổ sung'), tieuDe: 'Kết quả được trả để bổ sung', noiDung: t.title, id, tone: 'red' });
  }
  return out;
}
function kiemViecMoi() {
  if (!profile || !loaded.tasks) return;
  let da; try { da = new Set(JSON.parse(localStorage.getItem(daBaoKey()) || '[]')); } catch { da = new Set(); }
  const moi = suKienMoi().filter(x => !da.has(x.key));
  if (!moi.length) return;
  for (const x of moi) da.add(x.key);
  try { localStorage.setItem(daBaoKey(), JSON.stringify([...da].slice(-400))); } catch { /* bo nho day */ }
  moi.slice(0, 3).forEach(thongBaoNoi);
  if (moi.length > 3) thongBaoNoi({ tieuDe: 'Còn ' + (moi.length - 3) + ' thông báo khác', noiDung: 'Mở chuông thông báo để xem đầy đủ.', tone: 'blue' });
  if (document.hidden) moi.slice(0, 3).forEach(baoMay);
}
function thongBaoNoi(x) {
  let hop = document.querySelector('.thong-bao-noi');
  if (!hop) { hop = document.createElement('div'); hop.className = 'thong-bao-noi'; hop.setAttribute('role', 'status'); hop.setAttribute('aria-live', 'polite'); document.body.append(hop); }
  const o = document.createElement(x.id ? 'a' : 'div');
  o.className = 'tbn ' + (x.tone || 'blue');
  if (x.id) o.href = '#/task?id=' + encodeURIComponent(x.id);
  o.innerHTML = '<b>' + esc(x.tieuDe) + '</b><span>' + esc(x.noiDung) + '</span>' + (x.phu ? '<small>' + esc(x.phu) + '</small>' : '');
  const dong = document.createElement('button'); dong.type = 'button'; dong.className = 'tbn-dong'; dong.setAttribute('aria-label', 'Đóng thông báo'); dong.textContent = '×';
  dong.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); o.remove(); };
  o.addEventListener('click', () => setTimeout(() => o.remove(), 50));
  o.append(dong); hop.append(o);
  setTimeout(() => o.classList.add('tbn-di'), 14000); setTimeout(() => o.remove(), 14600);
}
function baoMay(x) {
  if (typeof Notification !== 'function' || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(x.tieuDe, { body: x.noiDung + (x.phu ? '\n' + x.phu : ''), tag: x.key, icon: './icon-192.png' });
    n.onclick = () => { window.focus(); if (x.id) location.hash = '#/task?id=' + encodeURIComponent(x.id); n.close(); };
  } catch { /* trinh duyet chi cho thong bao qua service worker (vd. iPhone) */ }
}
const thongBaoMay = () => typeof Notification === 'function' ? Notification.permission : '';
// ---- v15.7: nút Lên đầu trang (chỉ mũi tên) – hiện khi trang hoặc vùng danh sách đã cuộn xuống ----
const lenDau = document.createElement('button');
lenDau.type = 'button'; lenDau.className = 'len-dau'; lenDau.title = 'Lên đầu trang'; lenDau.setAttribute('aria-label', 'Lên đầu trang');
lenDau.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
document.body.append(lenDau);
function capNhatLenDau() {
  const vung = [...document.querySelectorAll('.vung-ds-than')].some(v => v.scrollTop > 200);
  lenDau.classList.toggle('hien', !!profile && (scrollY > 360 || vung));
}
addEventListener('scroll', capNhatLenDau, { passive: true });
document.addEventListener('scroll', ev => { if (ev.target?.classList?.contains('vung-ds-than')) capNhatLenDau(); }, { capture: true, passive: true });
lenDau.addEventListener('click', () => {
  for (const v of document.querySelectorAll('.vung-ds-than')) v.scrollTo({ top: 0, behavior: 'smooth' });
  scrollTo({ top: 0, behavior: 'smooth' });
  setTimeout(() => (document.querySelector('main h1') || document.querySelector('main'))?.focus?.({ preventScroll: true }), 400);
});
// ---- v16.3: thanh đầu trang tự thu gọn theo chỗ trống thật, không để tab nào bị khuất ----
// Số tab khác nhau theo quyền (cán bộ 4, Trưởng ban 7, Quản trị 8), bề rộng còn tùy tên người, cỡ màn và mức phóng to của trình duyệt.
// Mốc cố định của v16.0 làm mất tab "Danh mục 342", "Quản trị" của tài khoản kiêm quản trị. Nay thử từng bậc (CSS mục 1, [data-vua~=…])
// cho tới khi vừa: bỏ biểu tượng → thu khoảng cách → nút Thoát còn biểu tượng → ẩn chữ ở ô tài khoản → thanh tab xuống hàng riêng → cuộn ngang (điện thoại).
const BAC_MOT_HANG = ['', 'gon', 'gon sat', 'gon sat thoat', 'gon sat thoat an'], BAC_HAI_HANG = ['hai', 'hai gon', 'hai gon sat', 'hai cuon'];
let rongDaDo = 0;
function vuaDauTrang() {
  const top = area.querySelector('header .top'), nav = top?.querySelector('nav');
  rongDaDo = document.documentElement.clientWidth;
  if (!nav) return;
  for (const bac of matchMedia('(max-width:900px)').matches ? BAC_HAI_HANG : [...BAC_MOT_HANG, ...BAC_HAI_HANG]) {
    top.dataset.vua = bac;
    if (nav.scrollWidth <= nav.clientWidth) return;
  }
  // Điện thoại, nhiều tab: thanh cuộn ngang – đưa tab đang mở vào giữa để luôn nhìn thấy
  const dang = nav.querySelector('[aria-current=page]');
  if (dang) nav.scrollLeft += dang.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - dang.offsetWidth) / 2;
  const moMep = () => top.toggleAttribute('data-da-cuon', nav.scrollLeft > 8);
  nav.onscroll = moMep; moMep();
}
new ResizeObserver(() => { if (document.documentElement.clientWidth !== rongDaDo) requestAnimationFrame(vuaDauTrang); }).observe(document.documentElement);
// Số nhiệm vụ mỗi trang: chọn ở góc dưới bên phải vùng danh sách, nhớ cho các lần sau (trên máy này)
function soDong(url) {
  const chon = Number(url.searchParams.get('so'));
  if (CO_TRANG.includes(chon)) { try { localStorage.setItem('tdcv_so_dong', String(chon)); } catch { /* bo qua */ } return; }
  const nho = Number(localStorage.getItem('tdcv_so_dong'));
  if (CO_TRANG.includes(nho)) url.searchParams.set('so', String(nho));
}

function draw() {
  dirty = false; stale = false;
  document.querySelector('.refresh-chip')?.remove();
  const url = route(), date = today(), managed = manages(profile), path = url.pathname;
  soDong(url);
  if (notice && !noticeRoute) noticeRoute = location.hash || '#/';
  const shownNotice = Date.now() < noticeUntil && noticeRoute === (location.hash || '#/') ? notice : '';
  const common = { user: profile, managed, canAssign: managed && ['leader', 'admin'].includes(profile.role), canIntake: managed && ['clerk', 'admin'].includes(profile.role),
    role: profile ? (profile.position || roleNames[profile.role] || '') : '', users: people, catalog, query: url.searchParams, url, today: date, error: banner, notice: shownNotice,
    avatar: profile ? avatar(profile, info.photo) : '', passwordPending: !!profile && !info.changed && skip, alerts: alertsFor(date), thongBaoMay: thongBaoMay() };
  let context;
  if (!profile) context = { error: banner, notice: shownNotice };
  else if (path === '/cong-khai' || (!managed && ['/', '/bao-cao', '/catalog', '/admin'].includes(path))) {
    const period = boardPeriod(url.searchParams, date);
    const owner = url.searchParams.get('owner');
    const matches = publicView(board.filter(t => (!owner || t.owner === owner) && withinBoardPeriod(t.assigned, period)), url.searchParams.get('q') || '', date);
    context = { ...common, page: 'public', period, total: matches.length, counts: countStatuses(matches), tasks: byStatus(matches, url.searchParams.get('status')) };
  } else if (path === '/lich') {
    context = { ...common, page: 'calendar', tasks: managed ? filterTasks(tasks, new URLSearchParams(), date) : publicView(board, '', date) };
  } else if (path === '/quy') {
    // v16.0: danh sách nhiệm vụ quý – quản lý xem toàn bộ nhiệm vụ; cán bộ xem theo Bảng phân công
    context = { ...common, page: 'quarter', ds: danhSachQuy(managed ? tasks : board, catalog, kyQuy(url.searchParams.get('ky'), date), date) };
  } else if (path === '/mine' || path === '/profile') {
    context = { ...common, page: path === '/mine' ? 'mine' : 'profile' };
  } else if (path === '/task') {
    const id = url.searchParams.get('id'), found = tasks.find(t => t.id === id);
    const task = found ? { ...found, alert: status(found, date) } : null;
    if (found) markSeen(found);
    const missing = loaded.denied ? 'Máy chủ chưa cho phép người chủ trì đọc chi tiết nhiệm vụ (cần cập nhật quy tắc Firestore v15). Tạm thời báo tiến độ qua Văn thư.' : loaded.tasks ? 'Không tìm thấy nhiệm vụ hoặc tài khoản không được xem nhiệm vụ này.' : 'Đang tải nhiệm vụ…';
    context = { ...common, page: 'task', task, error: banner || (id && !found ? missing : '') };
  } else if (path === '/admin' && profile.role === 'admin') {
    auditResult = audit({ tasks, board, people, hoso, today: date });
    context = { ...common, page: 'admin', accounts: people, events, tasks, hoso, audit: auditResult, saoLuu: saoLuuCuoi() };
  } else if (path === '/catalog') context = { ...common, page: 'catalog' };
  else {
    const list = filterTasks(tasks, url.searchParams, date);
    const selected = byStatus(list, url.searchParams.get('status'));
    context = path === '/bao-cao' ? { ...common, page: 'report', tasks: selected } : { ...common, page: 'home', tasks: selected, counts: countStatuses(list), scope: list };
  }
  const parsed = new DOMParser().parseFromString('<body>' + render(context) + '</body>', 'text/html');
  for (const node of parsed.querySelectorAll('a[href^="/"]')) node.setAttribute('href', '#' + node.getAttribute('href'));
  for (const node of parsed.querySelectorAll('img[src^="/"]')) node.setAttribute('src', '.' + node.getAttribute('src'));
  destroyMotion?.();
  area.replaceChildren(...parsed.body.childNodes);
  const main = area.querySelector('main');
  if (!profile) {
    area.querySelector('.login-view')?.insertAdjacentHTML('afterend', recovery);
    if (recoverMode) showRecover(true, false);
    goiYDangNhap(area);
    if (Date.now() < khoaDen) apKhoa();
  } else {
    const top = (context.error ? '<p role="alert" class="error">' + esc(context.error) + '</p>' : '') + (context.notice ? '<p role="status" class="notice-line">' + esc(context.notice) + '</p>' : '');
    // v16.1: mật khẩu vừa được Quản trị đặt lại về mặc định → phải đặt mật khẩu riêng, không có nút "Để sau"
    if (!info.changed && profile.datLai) main.innerHTML = '<div class="firstPass">' + top + changeForm(true, true) + '</div>';
    else if (!info.changed && !skip) {
      main.innerHTML = '<div class="firstPass">' + top + changeForm(true) + '<button id="later" type="button">Để sau trong phiên này</button></div>';
      main.querySelector('#later').onclick = () => { skip = true; draw(); };
    } else if (path === '/profile') main.innerHTML = top + profilePage(profile, info, auth.currentUser?.email || '', common.role);
    else if (path === '/mine') {
      main.innerHTML = top + personalPage(board, profile, url.searchParams, date, tasks, loadSeen());
      locChuY(main);
      const form = main.querySelector('form[action="/mine"]'), sync = () => {
        const custom = form.elements.period.value === 'custom', all = form.elements.period.value === 'all';
        for (const el of form.querySelectorAll('[data-standard],[data-custom]')) {
          el.hidden = all || el.hasAttribute('data-standard') === custom;
          const input = el.querySelector('input'); input.disabled = el.hidden; input.required = !el.hidden;
        }
        form.elements.to.min = form.elements.from.value;
      };
      form.oninput = sync; sync();
      main.querySelectorAll('[data-export]').forEach(btn => btn.onclick = () => personalFile(btn.dataset.export, board, profile, url.searchParams, date, tasks).catch(err => notify(err.message)));
    }
  }
  eyes(area);
  productPicker(area);
  doMat(area);
  const stopLogin = animateArtwork(area), stopArt = animateIllustrations(area);
  destroyMotion = () => { stopLogin(); stopArt(); };
  capNhatLenDau();
  vuaDauTrang();
}
// ---- v16.4: bảng "Việc cần chú ý" (Việc của tôi) – lọc theo nhóm và tìm chữ ngay tại chỗ, không tải lại trang ----
// Nhớ lựa chọn trong phiên: dữ liệu mới về thì trang vẽ lại, bộ lọc đang chọn được áp lại. Nhóm đang chọn không còn việc thì về Tất cả.
const locCY = { nhom: 'tat-ca', tim: '' };
function locChuY(root) {
  const vung = root.querySelector('[data-chu-y]');
  if (!vung) return;
  const nut = [...vung.querySelectorAll('[data-loc-chu-y]')], dong = [...vung.querySelectorAll('tbody tr')];
  const o = vung.querySelector('[data-cy-tim]'), dem = vung.querySelector('[data-cy-dem]'), trong = vung.querySelector('[data-cy-trong]'), than = vung.querySelector('.chu-y-than');
  const ap = () => {
    if (!nut.some(b => b.dataset.locChuY === locCY.nhom && !b.disabled)) locCY.nhom = 'tat-ca';
    const tim = normalize(locCY.tim);
    let hien = 0;
    for (const tr of dong) {
      tr.hidden = !((locCY.nhom === 'tat-ca' || tr.dataset.nhom.split(' ').includes(locCY.nhom)) && (!tim || tr.dataset.tim.includes(tim)));
      if (!tr.hidden) hien++;
    }
    for (const b of nut) { const on = b.dataset.locChuY === locCY.nhom; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); }
    const loc = locCY.nhom !== 'tat-ca' || !!tim;
    dem.textContent = loc ? 'Đang hiện ' + hien + '/' + dong.length + ' việc' : '';
    trong.hidden = hien > 0;
    vung.querySelector('.chu-y-bang').hidden = hien === 0;
  };
  for (const b of nut) b.onclick = () => { locCY.nhom = b.dataset.locChuY; ap(); than.scrollTop = 0; };
  o.value = locCY.tim;
  o.oninput = () => { locCY.tim = o.value; ap(); than.scrollTop = 0; };
  ap();
}
// Ô "Sản phẩm theo phụ lục 342" (v15.3, 07/12/2026): gõ mã hoặc tên (không dấu cũng được) → danh sách gợi ý theo danh mục,
// chọn bằng chạm, chuột hoặc phím mũi tên + Enter; có thể để trống. Dòng dưới ô cho biết thời gian tối đa theo định mức.
function productPicker(root) {
  for (const box of root.querySelectorAll('[data-sp]')) {
    const input = box.querySelector('input[name="product"]'), list = box.querySelector('.sp-goi-y'), hint = box.querySelector('.sp-dinh-muc');
    if (!input || !list || !hint) continue;
    const qty = input.form?.elements.quantity;
    let items = [], active = -1;
    const update = () => {
      const text = input.value.trim(), p = timSanPham(text, catalog.products), off = !!text && !p;
      hint.textContent = off ? 'Chưa khớp danh mục 342: chọn một gợi ý trong danh sách hoặc để trống.' : dinhMuc(p, qty?.value);
      hint.classList.toggle('canh-bao', off);
      input.setAttribute('aria-invalid', String(off));
    };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); active = -1; };
    const mark = (i, giua) => {
      active = i;
      for (const li of list.querySelectorAll('li[data-i]')) li.setAttribute('aria-selected', String(Number(li.dataset.i) === i));
      const li = list.querySelector('li[data-i="' + i + '"]');
      if (!li) return;
      input.setAttribute('aria-activedescendant', li.id);
      // chỉ cuộn trong danh sách, không cuộn cả trang
      if (giua) list.scrollTop = li.offsetTop - (list.clientHeight - li.offsetHeight) / 2;
      else if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
    };
    // chạm/bấm vào ô → cả danh mục (sản phẩm đang chọn được tô sẵn); đang gõ → lọc theo chữ gõ (không dấu cũng được)
    const open = tatCa => {
      const text = input.value.trim(), dang = timSanPham(text, catalog.products);
      items = tatCa || !text || dang ? catalog.products.slice() : goiYSanPham(text, catalog.products, 60);
      list.innerHTML = items.length ? items.map((p, i) => '<li role="option" id="sp-gy-' + i + '" data-i="' + i + '" aria-selected="false"><b>' + esc(p.code) + '</b><span>' + esc(p.title) + '</span><small>tối đa ' + esc(gio(p.minutes)) + '/SP</small></li>').join('')
        : '<li class="trong">Không có sản phẩm phù hợp trong danh mục; có thể để trống ô này.</li>';
      const rb = box.getBoundingClientRect(), ri = input.getBoundingClientRect();
      list.style.top = (ri.bottom - rb.top + 4) + 'px';
      list.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1; list.scrollTop = 0;
      if (dang) mark(items.indexOf(dang), true);
    };
    const choose = i => { const p = items[i]; if (!p) return; input.value = nhanSanPham(p); close(); update(); };
    input.addEventListener('focus', () => open(true));
    input.addEventListener('click', () => { if (list.hidden) open(true); });
    input.addEventListener('input', () => { open(false); update(); });
    input.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown' && list.hidden) { open(true); return; }
      if (list.hidden) return;
      if (ev.key === 'ArrowDown') { ev.preventDefault(); mark(Math.min(items.length - 1, active + 1)); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); mark(Math.max(0, active - 1)); }
      else if (ev.key === 'Enter') { ev.preventDefault(); if (active >= 0) choose(active); else if (input.value.trim() && items.length) choose(0); else close(); }
      else if (ev.key === 'Escape') { ev.preventDefault(); close(); }
    });
    list.addEventListener('mousedown', ev => ev.preventDefault());   // giữ con trỏ trong ô khi bấm chọn
    list.addEventListener('click', ev => { const li = ev.target.closest('li[data-i]'); if (li) choose(Number(li.dataset.i)); });
    input.addEventListener('blur', () => setTimeout(close, 180));
    qty?.addEventListener('input', update);
    update();
  }
}
// tai (v16.1): biểu mẫu vừa gửi → báo ngay trong biểu mẫu đó (nút bị khóa lúc chờ làm mất con trỏ, dòng báo trước đây rơi lên biểu mẫu đầu trang)
function notify(message, ok = false, tai = null) {
  // v15.8: chỉ giữ một dòng báo – báo mới thay báo cũ, không chồng nhiều khung cảnh báo khi thao tác lỗi nhiều lần
  for (const cu of area.querySelectorAll('[data-bao]')) cu.remove();
  if (!profile && area.querySelector('.login-msg')) return baoDangNhap(message, ok ? 'ok' : 'loi');
  const node = document.createElement('p'); node.className = ok ? 'notice-line' : 'error'; node.setAttribute('role', ok ? 'status' : 'alert'); node.dataset.bao = '1';
  node.textContent = message;
  const form = (tai?.isConnected && tai.matches('main form:not(.inline-form)') ? tai : null) ||area.querySelector('form:focus-within') || area.querySelector('main form');
  (form || area.querySelector('main') || area).prepend(node);
  node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
// ---- v15.8 (11/12/2026): màn đăng nhập – một ô báo duy nhất (lần sai sau thay lần trước, không chồng cảnh báo), đếm số lần sai
// kèm gợi ý khắc phục, nút báo "Đang đăng nhập…", đếm ngược khi Firebase tạm khóa, cảnh báo Caps Lock / bộ gõ tiếng Việt khi gõ,
// ô "Duy trì đăng nhập" (bỏ chọn: phiên chỉ giữ đến khi đóng trình duyệt – dùng cho máy tính chung) ----
const LOI_SAI_MK = ['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email'];
let lanSai = 0, khoaDen = 0, khoaTimer = 0, daDoiLuu = false;
function baoDangNhap(text, kieu = 'loi', phu = '') {
  const o = area.querySelector('.login-msg');
  if (!o) return;
  const p = document.createElement('p');
  p.className = kieu === 'ok' ? 'notice-line' : kieu === 'canh' ? 'error canh' : 'error';
  p.setAttribute('role', kieu === 'ok' ? 'status' : 'alert');
  p.innerHTML = icon(kieu === 'ok' ? 'check' : kieu === 'canh' ? 'clock' : 'alert') + '<span>' + esc(text) + (phu ? '<small>' + esc(phu) + '</small>' : '') + '</span>';
  o.replaceChildren(p);
}
function apKhoa() {
  const con = Math.ceil((khoaDen - Date.now()) / 1000), nut = area.querySelector('form[action="/login"] button.primary');
  if (con <= 0) clearInterval(khoaTimer);
  if (!nut) return;
  const nhan = nut.querySelector('span');
  if (con > 0) { nut.disabled = true; nut.dataset.khoa = '1'; if (nhan) nhan.textContent = 'Thử lại sau ' + con + ' giây'; }
  else if (nut.dataset.khoa) { nut.disabled = false; delete nut.dataset.khoa; if (nhan) nhan.textContent = 'Đăng nhập'; }
}
function khoaDangNhap(giay) { khoaDen = Date.now() + giay * 1000; clearInterval(khoaTimer); apKhoa(); khoaTimer = setInterval(apKhoa, 1000); }
async function dangNhap(formEl, fields, button) {
  const tk = formEl.elements.name, mk = formEl.elements.password;
  const login = String(fields.get('name') || '').trim().toLowerCase(), matKhau = String(fields.get('password') || '');
  tk.removeAttribute('aria-invalid'); mk.removeAttribute('aria-invalid');
  if (Date.now() < khoaDen) return apKhoa();
  if (!login) { tk.setAttribute('aria-invalid', 'true'); tk.focus(); return baoDangNhap('Nhập tên đăng nhập hoặc email.'); }
  if (!matKhau) { mk.setAttribute('aria-invalid', 'true'); mk.focus(); return baoDangNhap('Nhập mật khẩu.'); }
  if (navigator.onLine === false) return baoDangNhap('Máy đang mất kết nối mạng.', 'loi', 'Kiểm tra Wi-Fi hoặc dữ liệu di động rồi bấm Đăng nhập lại.');
  const email = login.includes('@') ? login : login + '@theodoicv.local';
  const nhan = button?.querySelector('span'), chu = nhan?.textContent || 'Đăng nhập';
  let xong = false;
  if (nhan) nhan.textContent = 'Đang đăng nhập…';
  button?.classList.add('is-busy'); button?.setAttribute('aria-busy', 'true');
  try {
    try {
      if (formEl.elements.nho && !formEl.elements.nho.checked) { await setPersistence(auth, browserSessionPersistence); daDoiLuu = true; }
      else if (daDoiLuu) { await setPersistence(auth, indexedDBLocalPersistence); daDoiLuu = false; }
    } catch { /* trình duyệt chặn bộ nhớ: Firebase tự giữ phiên tạm, vẫn đăng nhập được */ }
    await signInWithEmailAndPassword(auth, email, matKhau);
    xong = true; lanSai = 0;
    if (button) button.dataset.giu = '1';   // giữ nút ở trạng thái chờ đến khi trang làm việc hiện ra
    baoDangNhap('Đăng nhập thành công. Đang mở trang làm việc…', 'ok');
  } catch (error) {
    const code = error?.code || '';
    if (LOI_SAI_MK.includes(code)) {
      lanSai += 1;
      baoDangNhap('Tài khoản hoặc mật khẩu chưa đúng' + (lanSai > 1 ? ' (sai lần ' + lanSai + ')' : '') + '.', 'loi',
        lanSai < 3 ? 'Kiểm tra lại rồi nhập lại mật khẩu.' : 'Kiểm tra: tên đăng nhập viết liền, không dấu; phím Caps Lock đang tắt; bộ gõ tiếng Việt (Unikey, EVKey) không đổi chữ khi gõ mật khẩu. Nếu quên mật khẩu, bấm “Quên mật khẩu?”.');
      mk.setAttribute('aria-invalid', 'true'); mk.focus(); mk.select();
    } else if (code === 'auth/too-many-requests') {
      khoaDangNhap(60);
      baoDangNhap('Đăng nhập tạm bị khóa vì nhập sai nhiều lần.', 'canh', 'Đây là cơ chế bảo vệ tài khoản của Firebase. Chờ vài phút rồi thử lại, hoặc bấm “Quên mật khẩu?” để đặt lại mật khẩu.');
    } else if (code === 'auth/user-disabled') baoDangNhap('Tài khoản đã bị khóa.', 'loi', 'Liên hệ Quản trị hệ thống để được mở lại.');
    else if (code === 'auth/network-request-failed') baoDangNhap('Không kết nối được máy chủ.', 'loi', 'Kiểm tra Wi-Fi hoặc dữ liệu di động rồi thử lại.');
    else baoDangNhap('Chưa đăng nhập được.', 'loi', 'Mã lỗi: ' + (code || error?.message || 'không rõ') + '. Thử lại sau ít phút hoặc báo Quản trị hệ thống.');
  } finally {
    if (!xong) {
      button?.classList.remove('is-busy'); button?.removeAttribute('aria-busy');
      if (nhan && Date.now() >= khoaDen) nhan.textContent = chu;
    }
  }
}
// Gợi ý ngay khi gõ: tên đăng nhập có khoảng trắng / chữ có dấu; mật khẩu khi bật Caps Lock hoặc bộ gõ tiếng Việt đổi chữ.
function goiYDangNhap(root) {
  const form = root.querySelector('form[action="/login"]');
  const tk = form?.elements.name, mk = form?.elements.password, gTk = form?.querySelector('#goi-y-tk'), gMk = form?.querySelector('#goi-y-mk');
  if (!tk || !mk || !gTk || !gMk) return;
  let caps = false;
  const hien = (o, text) => { o.textContent = text; o.hidden = !text; };
  const xetTk = () => { const v = tk.value.trim(); hien(gTk, /\s/.test(v) ? 'Tên đăng nhập viết liền, không có khoảng trắng.' : /[^\x00-\x7f]/.test(v) ? 'Tên đăng nhập không dùng chữ có dấu.' : ''); };
  const xetMk = () => hien(gMk, caps ? 'Đang bật Caps Lock: chữ gõ ra là chữ hoa.' : /[^\x00-\x7f]/.test(mk.value) ? 'Mật khẩu đang có chữ có dấu (ví dụ â, đ, ơ). Nếu mật khẩu không có dấu, hãy tắt bộ gõ tiếng Việt rồi gõ lại.' : '');
  const xetCaps = ev => { const c = typeof ev.getModifierState === 'function' && ev.getModifierState('CapsLock'); if (c !== caps) { caps = c; xetMk(); } };
  tk.addEventListener('input', () => { tk.removeAttribute('aria-invalid'); xetTk(); });
  mk.addEventListener('input', () => { mk.removeAttribute('aria-invalid'); xetMk(); });
  mk.addEventListener('keydown', xetCaps); mk.addEventListener('keyup', xetCaps);
  mk.addEventListener('blur', () => { if (caps) { caps = false; xetMk(); } });
  xetTk(); xetMk();
  // máy tính có chuột: đặt sẵn con trỏ vào ô Tài khoản (điện thoại không tự bật bàn phím che màn hình)
  if (!recoverMode && !tk.value && document.activeElement === document.body && matchMedia('(pointer: fine)').matches) tk.focus({ preventScroll: true });
}
area.addEventListener('input', () => { dirty = true; });
// Tự nhận bản mới (v15.4): điện thoại hoặc ứng dụng ngoài màn hình chính còn giữ bản cũ trong bộ nhớ đệm → mỗi lần mở lại trang,
// so phiên bản đang chạy (tham số ?v= của tệp này) với phien-ban.json trên máy chủ; khác thì tải bản mới (mỗi phiên bản một lần).
const PHIEN_BAN = new URL(import.meta.url).searchParams.get('v') || '';
let lanKiemPhienBan = 0;
async function kiemPhienBan() {
  if (!PHIEN_BAN || Date.now() - lanKiemPhienBan < 60000) return;
  lanKiemPhienBan = Date.now();
  try {
    const r = await fetch('./phien-ban.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const moi = String((await r.json()).v || '');
    if (!moi || moi === PHIEN_BAN || sessionStorage.getItem('tdcv-nap-phien-ban') === moi) return;
    if (dirty) { notify('Đã có phiên bản ' + moi + ' của web. Lưu xong nội dung đang nhập rồi tải lại trang để dùng bản mới.', true); return; }
    sessionStorage.setItem('tdcv-nap-phien-ban', moi);
    location.replace(location.pathname + '?v=' + encodeURIComponent(moi) + location.hash);
  } catch {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) kiemPhienBan(); });
addEventListener('pageshow', e => { if (e.persisted) kiemPhienBan(); });
kiemPhienBan();

async function save(form) {
  if (!profile) throw new Error('Phiên đăng nhập đã hết. Hãy đăng nhập lại.');
  const id = String(form.get('id') || ('CV-' + crypto.randomUUID().split('-')[0].toUpperCase()));
  const taskRef = ref('tasks', id), publicRef = ref('board', id);
  // v15.7: mốc giao, hoàn thành ghi theo giờ máy chủ (quy tắc Firestore kiểm tra đúng request.time)
  const moc = serverTimestamp();
  // Phần phối hợp (báo xong, chủ trì duyệt / trả lại) không đổi Bảng phân công; người phối hợp không có quyền ghi
  // Bảng phân công nên không ghi dòng bảng kèm theo (ghi kèm thì Firestore từ chối cả thao tác).
  const giuBang = ['xong-phoi-hop', 'duyet-phoi-hop', 'tra-phoi-hop'].includes(form.get('action'));
  const daLuu = await runTransaction(db, async transaction => {
    const snap = await transaction.get(taskRef);
    const previous = snap.exists() ? snap.data() : undefined;
    const next = applyAction({ form, previous, user: profile, people: people.filter(p => p.active), catalog, id, now: moc });
    transaction.set(taskRef, next);
    if (next.phase === 'cancelled') { if (previous && previous.phase !== 'intake') transaction.delete(publicRef); }
    else if (next.phase !== 'intake' && !giuBang) transaction.set(publicRef, publish(next));
    return next;
  });
  // bản tạm trên máy: thay dấu "giờ máy chủ" bằng giờ hiện tại cho tới khi Firestore gửi bản chính thức
  const tam = new Date().toISOString();
  const thayMoc = v => v === moc ? tam : Array.isArray(v) ? v.map(thayMoc) : v && typeof v === 'object' && v.constructor === Object ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, thayMoc(x)])) : v;
  const task = thayMoc(daLuu);
  tasks = [...tasks.filter(t => t.id !== id), task];
  markSeen(task);
  say({ intake: 'Đã tiếp nhận ' + id + '.', assign: 'Đã lưu phân công.', 'update-progress': 'Đã lưu tiến độ.', report: 'Đã báo tiến độ.', submit: 'Đã báo hoàn thành. Văn thư sẽ xem lại sản phẩm và duyệt.', return: 'Đã trả bổ sung cho người chủ trì.', reopen: 'Đã mở lại nhiệm vụ.', 'file-output': 'Đã ghi văn bản đầu ra, nhiệm vụ hoàn thành.', 'correct-output': 'Đã lưu đính chính.', cancel: 'Đã hủy nhiệm vụ.',
    'xong-phoi-hop': 'Đã báo hoàn thành phần phối hợp, chuyển lên người chủ trì duyệt.', 'duyet-phoi-hop': 'Đã duyệt phần phối hợp.', 'tra-phoi-hop': 'Đã trả lại phần phối hợp để bổ sung.' }[form.get('action')] || 'Đã lưu.');
  visit(task.phase === 'cancelled' ? (manages(profile) ? '/' : '/mine') : '/task?id=' + encodeURIComponent(id));
}
function download(content, type, name) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function selectedRows(q) { return byStatus(filterTasks(tasks, q, today()), q.get('status')); }
function csv(q) {
  if (!manages(profile)) return;
  // v16.5: "Chủ trì thực hiện (giờ)" là thời gian công đoạn chủ trì (từ khi phần phối hợp cuối cùng hoàn thành, không có thì từ lúc giao),
  // cột kế bên là tổng từ lúc giao đến khi chủ trì báo hoàn thành
  const head = ['Mã', 'Nhiệm vụ', 'Chủ trì', 'Phối hợp', 'Ngày nhận', 'Ngày giao', 'Hạn', 'Ngày hoàn thành', 'Số ngày thực tế', 'Lệch hạn', 'Trạng thái', 'Tiến độ (%)', 'Mã sản phẩm', 'Văn bản đầu ra', 'Trích yếu', 'Chủ trì thực hiện (giờ)', 'Tổng từ khi giao đến khi chủ trì báo hoàn thành (giờ)', 'Phối hợp đã hoàn thành'];
  const data = [head, ...selectedRows(q).map(t => {
    const r = completion(t), cd = congDoan(t), ct = cd.chuTri, phCo = cd.phoiHop.filter(x => x.trangThai !== 'khong'), buoc = thoiGianBuoc(ct);
    return [t.id, t.title, t.assignee, (t.partnerLabels || []).join(', '), t.received, t.assigned, t.deadline, t.finished, r?.days, r?.difference, t.alert, progressOf(t), t.product, t.output?.number, t.output?.title,
      soGioThuc(buoc), buoc != null ? soGioThuc(tongTuGiao(cd, ct?.xong)) : null, phCo.length ? phCo.filter(x => ['xong', 'duyet'].includes(x.trangThai)).length + '/' + phCo.length : ''];
  })];
  const cell = v => '"' + ((typeof v === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(v) ? "'" : '') + String(v ?? '')).replaceAll('"', '""') + '"';
  download('﻿' + data.map(row => row.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8', 'bao-cao-cong-viec-' + today() + '.csv');
}
async function exportOffice(ext, q) {
  if (!manages(profile)) return;
  const { office, types } = await import('./office.mjs?v=16.5');
  // v15.7: báo cáo theo thể thức văn bản của Đảng; người ký: Trưởng ban (tài khoản Trưởng ban đang hoạt động)
  const truongBan = people.find(p => p.active && p.role === 'leader');
  download(await office(ext, selectedRows(q), q, people, today(), { kind: 'ban', kyTen: truongBan?.label || '' }), types[ext], 'bao-cao-' + today() + '.' + ext);
}
async function resync() {
  const ids = auditResult?.resyncIds || [];
  let ok = 0, fail = 0;
  for (const id of ids) {
    const t = tasks.find(x => x.id === id);
    if (!t) continue;
    try { await setDoc(ref('board', id), publish(t)); ok++; } catch { fail++; }
  }
  say('Đã đồng bộ ' + ok + ' dòng Bảng phân công' + (fail ? ', ' + fail + ' dòng bị từ chối (kiểm tra quy tắc Firestore v15)' : '') + '.');
  draw();
}
// v16.0: mốc sao lưu gần nhất trên máy quản trị (nhắc sao lưu định kỳ ở trang Quản trị)
const SAO_LUU_KEY = 'tdcv_sao_luu_cuoi';
const saoLuuCuoi = () => { try { return localStorage.getItem(SAO_LUU_KEY) || ''; } catch { return ''; } };
// v16.0: xuất Danh sách nhiệm vụ quý (Word, Excel) theo thể thức; người ký: Trưởng ban đang hoạt động
async function xuatDanhSachQuy(ext, q) {
  if (!manages(profile)) return;
  const { danhSachQuyFile, types } = await import('./office.mjs?v=16.5');
  const date = today(), ds = danhSachQuy(tasks, catalog, kyQuy(q.get('ky'), date), date);
  const truongBan = people.find(p => p.active && p.role === 'leader');
  download(await danhSachQuyFile(ext, ds, date, { kyTen: truongBan?.label || '' }), types[ext], 'danh-sach-nhiem-vu-quy-' + ds.k.quy + '-' + ds.k.nam + '.' + ext);
}
// v16.0: khung tiếp nhận – chọn độ mật: văn bản mật ẩn và khóa ô trích yếu, căn cứ (không gửi lên máy chủ), hiện ô số đến;
// văn bản thường có dấu hiệu mật trong trích yếu thì nhắc chọn độ mật (chỉ nhắc, không chặn).
function doMat(root) {
  const khung = root.querySelector('[data-do-mat]');
  const form = khung?.closest('form');
  if (!form) return;
  const chon = form.elements.secrecy, goiY = form.querySelector('[data-mat-hint]');
  const dongBo = () => {
    const mat = chon.value !== 'thuong';
    for (const el of form.querySelectorAll('[data-mat-only]')) { el.hidden = !mat; el.querySelectorAll('input,textarea').forEach(x => { x.disabled = !mat; }); }
    for (const el of form.querySelectorAll('[data-thuong-only]')) { el.hidden = mat; el.querySelectorAll('input,textarea').forEach(x => { x.disabled = mat; x.required = !mat; }); }
    if (goiY) goiY.hidden = mat || !dauHieuMat((form.elements.title?.value || '') + ' ' + (form.elements.reference?.value || ''));
  };
  chon.addEventListener('change', dongBo);
  form.addEventListener('input', e => { if (['title', 'reference'].includes(e.target.name)) dongBo(); });
  dongBo();
}
function backup() {
  if (profile?.role !== 'admin') return;
  const data = { format: 'TDCV-SAO-LUU-1', project: config.projectId, createdAt: new Date().toISOString(), by: profile.label,
    counts: { people: people.length, tasks: tasks.length, board: board.length, logs: events.length }, people, tasks, board, logs: events, hoso: hoso || {} };
  download(JSON.stringify(data, null, 1), 'application/json', 'sao-luu-theo-doi-cong-viec-' + today() + '.json');
  try { localStorage.setItem(SAO_LUU_KEY, data.createdAt); } catch {}
  notify('Đã tạo tệp sao lưu. Lưu tệp ở nơi an toàn, không đưa lên GitHub.', true);
  const dong = area.querySelector('.sao-luu');
  if (dong) { dong.className = 'sao-luu green'; dong.querySelector('span').textContent = 'Sao lưu gần nhất trên máy này: vừa xong (' + new Date().toLocaleString('vi-VN') + ').'; }
}
area.addEventListener('click', event => {
  const a = event.target.closest('a[href^="#/report."]');
  if (a) {
    event.preventDefault();
    const u = new URL(a.getAttribute('href').slice(1), 'https://cong-viec.invalid'), ext = u.pathname.slice(8);
    if (ext === 'csv') csv(u.searchParams); else exportOffice(ext, u.searchParams).catch(err => notify(err.message));
    return;
  }
  const ds = event.target.closest('a[href^="#/quy."]');
  if (ds) {
    event.preventDefault();
    const u = new URL(ds.getAttribute('href').slice(1), 'https://cong-viec.invalid');
    xuatDanhSachQuy(u.pathname.slice(5), u.searchParams).catch(err => notify(err.message));
    return;
  }
  if (event.target.closest('[data-print]')) { window.print(); return; }
  if (event.target.closest('[data-bat-thong-bao]') && typeof Notification === 'function') {
    Promise.resolve(Notification.requestPermission()).then(kq => { notify(kq === 'granted' ? 'Đã bật thông báo trên máy này: khi trang đang mở ở thẻ khác, việc mới giao sẽ hiện thông báo.' : 'Trình duyệt chưa cho phép thông báo; thông báo vẫn hiện trong chuông.', kq === 'granted'); }).catch(() => {});
    return;
  }
  if (event.target.closest('[data-resync]')) { event.target.closest('[data-resync]').disabled = true; resync().catch(err => notify(err.message)); return; }
  if (event.target.closest('[data-backup]')) { backup(); return; }
});
document.addEventListener('click', event => {
  for (const d of document.querySelectorAll('details.bell[open]')) if (!d.contains(event.target)) d.open = false;
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') for (const d of document.querySelectorAll('details.bell[open]')) d.open = false; });
// v15.8: vệt sáng lướt qua nút chạy chậm lại (1,8 giây) và chạy trọn một lượt mỗi lần rê chuột vào nút, không bị cắt ngang
// khi chuột rời nút (gắn lớp .quet-sang, gỡ khi vệt chạy xong; kiểu vệt trong style.css, mục v15.7 số 5)
const NUT_SANG = ':is(button,.button,.quick-filter,.trang-nut,.so-dong-nut,.top nav a,.focus-more,.inline-form button):not(.link-btn,.eye,.motion-control,.tbn-dong,.len-dau,.refresh-chip,:disabled)';
document.addEventListener('pointerover', event => {
  const nut = event.target instanceof Element ? event.target.closest(NUT_SANG) : null;
  if (!nut || nut.classList.contains('quet-sang') || (event.relatedTarget instanceof Node && nut.contains(event.relatedTarget))) return;
  nut.classList.add('quet-sang');
});
const xongQuet = event => { if (event.animationName === 'quetSangTQ') event.target.classList?.remove('quet-sang'); };
document.addEventListener('animationend', xongQuet);
document.addEventListener('animationcancel', xongQuet);

// Khoi phuc mat khau: chuyen giua khung dang nhap va man khoi phuc, soan thu cho Quan tri, dem nguoc gui lai.
function showRecover(on, focus = true) {
  recoverMode = on;
  const login = area.querySelector('.login-view'), view = area.querySelector('.recover-view');
  if (!login || !view) return;
  login.hidden = on; view.hidden = !on;
  if (!focus) return;
  const name = area.querySelector('form[action="/login"] [name=name]');
  if (on) {
    const email = view.querySelector('[name=login]');
    if (name?.value.includes('@') && !email.value) email.value = name.value.trim();
    email.focus();
  } else name?.focus();
}
function resetRecover(focus) {
  clearInterval(recoverTimer);
  const view = area.querySelector('.recover-view');
  if (!view) return;
  view.querySelector('.recover-form').hidden = false;
  view.querySelector('.recover-lead').hidden = false;
  const done = view.querySelector('.recover-done'); done.hidden = true; done.innerHTML = '';
  if (focus) view.querySelector('[name=login]').focus();
}
area.addEventListener('click', event => {
  const hit = selector => event.target.closest(selector);
  if (hit('[data-recover-open]')) showRecover(true);
  else if (hit('[data-recover-close]')) { resetRecover(); showRecover(false); }
  else if (hit('[data-recover-again]')) resetRecover(true);
  else if (hit('[data-recover-help]')) {
    location.href = 'mailto:' + ADMIN_MAIL + '?subject=' + encodeURIComponent('Hỗ trợ đăng nhập Theo dõi công việc') + '&body=' + encodeURIComponent('Kính gửi Quản trị hệ thống,\n\nTôi cần hỗ trợ đăng nhập trang Theo dõi công việc.\n- Tên đăng nhập:\n- Họ và tên:\n- Số điện thoại liên hệ:\n\nTrân trọng.');
    hit('[data-recover-help]').closest('.recover-alt').querySelector('p').innerHTML = 'Nếu ứng dụng thư không tự mở, hãy gửi thư tới <b>' + esc(ADMIN_MAIL) + '</b>, ghi rõ tên đăng nhập, họ tên và số điện thoại. Không gửi mật khẩu trong thư.';
  }
});

area.addEventListener('submit', async event => {
  event.preventDefault();
  const formEl = event.target;
  const target = formEl.getAttribute('action'), fields = new FormData(formEl);
  if (formEl.method === 'get') return visit(target + '?' + new URLSearchParams([...fields].filter(([, v]) => v !== '')));
  if (formEl.dataset.confirm && !confirm(formEl.dataset.confirm)) return;
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    banner = '';
    if (target === '/recover') {
      const view = formEl.closest('.recover-view'), input = formEl.elements.login, err = view.querySelector('.field-error');
      const email = String(fields.get('login') || '').trim().toLowerCase();
      const fail = message => { err.textContent = message; err.hidden = false; input.setAttribute('aria-invalid', 'true'); input.focus(); };
      err.hidden = true; input.removeAttribute('aria-invalid');
      if (!email) return fail('Nhập email của tài khoản cần khôi phục.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith('.local')) return fail('Chỉ email thật mới nhận được thư. Tài khoản dùng tên đăng nhập ngắn, hãy chọn "Soạn thư gửi Quản trị" bên dưới.');
      const label = button?.querySelector('span'), text = label?.textContent;
      if (label) label.textContent = 'Đang gửi…';
      button?.classList.add('is-busy');
      try { await sendPasswordResetEmail(auth, email); }
      catch (e) {
        const code = e?.code || '';
        if (code === 'auth/too-many-requests') return fail('Đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.');
        if (code === 'auth/network-request-failed') return fail('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
        if (code === 'auth/invalid-email') return fail('Email không hợp lệ. Kiểm tra lại địa chỉ đã nhập.');
        // Loi khac (vi du email khong co tai khoan): van bao chung, khong de lo tai khoan nao ton tai.
      } finally { if (label) label.textContent = text; button?.classList.remove('is-busy'); }
      formEl.hidden = true; view.querySelector('.recover-lead').hidden = true;
      const done = view.querySelector('.recover-done'); done.innerHTML = recoveryDone(email); done.hidden = false;
      const again = done.querySelector('[data-recover-again]'), count = again.querySelector('b');
      let left = 60; clearInterval(recoverTimer);
      recoverTimer = setInterval(() => {
        if (!again.isConnected) return clearInterval(recoverTimer);
        left -= 1;
        if (left > 0) count.textContent = left; else { clearInterval(recoverTimer); again.disabled = false; again.textContent = 'Gửi lại thư'; }
      }, 1000);
      done.querySelector('[data-recover-close]').focus();
      return;
    }
    if (target === '/profile' && profile) {
      const uid = profile.name, file = fields.get('photo'), patch = { phone: String(fields.get('phone') || '').trim(), contact: String(fields.get('contact') || '').trim() };
      if (button?.value === 'remove') patch.photo = '';
      else if (file?.size) patch.photo = await compress(file);
      await setDoc(doc(db, paths.hoso, uid), patch, { merge: true });
      if (profile?.name === uid) { Object.assign(info, patch); say('Đã lưu hồ sơ cá nhân.'); draw(); }
      return;
    }
    if (target === '/password') {
      const u = auth.currentUser, next = String(fields.get('next'));
      if (!u || !profile || next.length < 10 || next !== fields.get('repeat') || next === fields.get('current')) throw Error('Chọn mật khẩu mới từ 10 ký tự, khác mật khẩu cũ và nhập lại chính xác.');
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, String(fields.get('current'))));
      await updatePassword(u, next);
      try { await setDoc(doc(db, paths.hoso, u.uid), { changed: true }, { merge: true }); } catch { await dangXuat(); banner = 'Mật khẩu đã đổi nhưng chưa lưu được trạng thái. Hãy đăng nhập bằng mật khẩu mới.'; visit('/login'); return; }
      await dangXuat(); say('Đã đổi mật khẩu. Vui lòng đăng nhập lại.'); visit('/login'); return;
    }
    if (target === '/recovery-email') {
      const u = auth.currentUser, email = String(fields.get('email') || '').trim().toLowerCase();
      if (!u || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith('.local')) throw Error('Nhập email cá nhân hợp lệ.');
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, String(fields.get('current'))));
      await verifyBeforeUpdateEmail(u, email);
      say('Đã gửi thư xác nhận tới ' + email + '. Mở thư, bấm liên kết, sau đó đăng nhập bằng email này.'); draw(); return;
    }
    if (target === '/login') await dangNhap(formEl, fields, button);
    else if (target === '/logout') { await dangXuat(); visit('/login'); }
    else if (target === '/migrate') await migrate(fields);
    else if (target === '/admin') await account(fields);
    else if (target === '/dat-lai-mat-khau') await datLaiMatKhau(fields, button);
    else if (target === '/task') await save(fields);
  } catch (error) {
    notify(['/password', '/recovery-email'].includes(target) && ['auth/invalid-credential', 'auth/wrong-password'].includes(error.code) ? 'Mật khẩu hiện tại chưa đúng. Nhập lại mật khẩu đang dùng.' :
      error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found' || error.code === 'auth/invalid-email' ? 'Đăng nhập thất bại. Kiểm tra tài khoản và mật khẩu.' :
      error.code === 'auth/too-many-requests' ? 'Đăng nhập sai nhiều lần. Firebase tạm khóa, hãy thử lại sau ít phút.' :
      error.code === 'auth/network-request-failed' ? 'Không kết nối được máy chủ. Kiểm tra mạng.' :
      error.code === 'auth/requires-recent-login' ? 'Cần đăng nhập lại trước khi thực hiện thao tác này.' :
      error.code?.startsWith('auth/') ? 'Firebase từ chối thao tác (' + error.code + ').' :
      error.code === 'permission-denied' ? 'Firebase từ chối thao tác. Nhiệm vụ có thể vừa thay đổi hoặc quy tắc Firestore chưa cập nhật bản v15.' : error.message, false, formEl);
  } finally { if (button && !button.dataset.giu && !button.dataset.khoa) button.disabled = false; }
});

function tempPassword() {
  const sets = ['ABCDEFGHJKMNPQRSTUVWXYZ', 'abcdefghjkmnpqrstuvwxyz', '23456789'], all = sets.join('');
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b, i) => (i < 3 ? sets[i] : all)[b % (i < 3 ? sets[i] : all).length]);
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint8Array(1))[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  const s = chars.join('');
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12);
}
// datLai: phiếu đặt lại mật khẩu (v16.1); không có: phiếu cấp tài khoản mới
function showSlip({ login, label, role, temp, datLai, canhBao }) {
  const dlg = document.createElement('dialog'); dlg.className = 'slip';
  const site = location.origin + location.pathname;
  dlg.innerHTML = '<div class="slip-paper"><small>BAN XÂY DỰNG ĐẢNG · ĐẢNG ỦY XÃ THẠNH QUỚI</small><h2>' + (datLai ? 'Phiếu đặt lại mật khẩu' : 'Phiếu tài khoản') + ' Theo dõi công việc</h2><dl><dt>Họ và tên</dt><dd>' + esc(label) + '</dd><dt>Quyền</dt><dd>' + esc(role) + '</dd><dt>Tên đăng nhập</dt><dd><b>' + esc(login) + '</b></dd><dt>' + (datLai ? 'Mật khẩu mặc định' : 'Mật khẩu tạm') + '</dt><dd><b class="mono">' + esc(temp) + '</b></dd><dt>Địa chỉ</dt><dd>' + esc(site) + '</dd></dl><p>' + (datLai ? 'Đăng nhập bằng mật khẩu này, hệ thống yêu cầu đặt ngay mật khẩu riêng từ 10 ký tự.' : 'Đăng nhập lần đầu, hệ thống yêu cầu đặt mật khẩu riêng từ 10 ký tự.') + ' Không chia sẻ phiếu này; hủy phiếu sau khi đổi mật khẩu.</p></div>' + (canhBao ? '<p class="slip-warn" role="alert">' + esc(canhBao) + '</p>' : '') + '<p class="slip-warn">' + (datLai ? 'Báo trực tiếp cho người dùng và nhắc đăng nhập, đổi mật khẩu ngay: trước khi đổi, ai biết mật khẩu mặc định cũng vào được tài khoản này.' : 'Mật khẩu tạm chỉ hiển thị một lần. In hoặc ghi lại trước khi đóng.') + '</p><div class="actions"><button type="button" class="primary" data-slip-print>In phiếu</button><button type="button" data-slip-close>' + (datLai ? 'Đóng' : 'Đã ghi lại, đóng') + '</button></div>';
  document.body.append(dlg);
  dlg.querySelector('[data-slip-print]').onclick = () => { document.body.classList.add('printing-slip'); window.print(); document.body.classList.remove('printing-slip'); };
  dlg.querySelector('[data-slip-close]').onclick = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', ev => ev.preventDefault());
  dlg.showModal();
}
async function account(f) {
  if (profile?.role !== 'admin') throw Error('Cần quyền quản trị.');
  const actor = profile.name, by = profile.label, role = String(f.get('role')), label = String(f.get('label') || '').trim(), position = String(f.get('position') || '').trim(), fresh = f.get('mode') === 'create';
  const active = fresh || f.get('active') === '1';
  let name = String(f.get('name') || '').trim(), email = '', temp = '', login = '';
  if (!label || label.length > 120 || position.length > 120) throw Error('Kiểm tra họ tên và chức danh (tối đa 120 ký tự).');
  if (!roleNames[role]) throw Error('Chọn quyền sử dụng.');
  if (fresh) {
    const kind = f.get('kind');
    if (kind === 'email') { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(name)) throw Error('Nhập email hợp lệ.'); email = name.toLowerCase(); }
    else if (kind === 'short') {
      login = name.toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{2,40}$/.test(login)) throw Error('Tên đăng nhập 3–41 ký tự: chữ không dấu, số, dấu chấm, gạch nối.');
      email = login + '@theodoicv.local'; temp = tempPassword();
    }
    if (email) {
      secondary ??= getAuth(initializeApp(config, 'cap-tai-khoan'));
      await setPersistence(secondary, inMemoryPersistence);
      try { name = (await createUserWithEmailAndPassword(secondary, email, temp || (crypto.randomUUID() + 'aA9!'))).user.uid; }
      catch (err) { throw Error(err?.code === 'auth/email-already-in-use' ? 'Tài khoản ' + (login || email) + ' đã có trong Firebase. Chọn "UID đã có" rồi nhập UID trong Authentication.' : 'Không tạo được tài khoản đăng nhập (' + (err?.code || err?.message) + ').'); }
      finally { await signOut(secondary); }
    }
  }
  if (!name || name.includes('/') || name === actor) throw Error('Kiểm tra UID. Không được tự sửa quyền của chính mình.');
  const target = ref('people', name), log = doc(collection(db, paths.log));
  try {
    await runTransaction(db, async tx => {
      const old = (await tx.get(target)).data();
      if (fresh ? !!old : !old || (old.version || 0) !== Number(f.get('version'))) throw Error('Hồ sơ đã tồn tại hoặc vừa thay đổi. Tải lại trang rồi thử lại.');
      const next = { label, role, active, version: (old?.version || 0) + 1, log: log.id, ...(position ? { position } : {}) };
      tx.set(target, next);
      const desc = a => a.label + ' · ' + (roleNames[a.role] || a.role) + (a.position ? ' · ' + a.position : '') + ' · ' + (a.active ? 'Hoạt động' : 'Đã khóa');
      tx.set(log, { actor, by, at: serverTimestamp(), target: name, event: fresh ? 'Cấp tài khoản' : 'Cập nhật quyền', detail: (old ? desc(old) + ' → ' : '') + desc(next) });
    });
  } catch (err) { if (email) throw Error('Đã tạo tài khoản đăng nhập nhưng chưa cấp quyền (' + err.message + '). Cấp lại bằng "UID đã có" với UID ' + name + '.'); throw err; }
  if (email && !temp) { try { await sendPasswordResetEmail(auth, email); } catch { throw Error('Đã cấp quyền. Cần gửi thư đặt mật khẩu từ Firebase Authentication.'); } }
  say(temp ? 'Đã cấp tài khoản ' + login + '. Giao phiếu mật khẩu tạm tận tay người dùng.' : email ? 'Đã cấp quyền và gửi thư đặt mật khẩu tới ' + email + '.' : 'Đã lưu quyền truy cập.');
  draw();
  if (temp) showSlip({ login, label, role: roleNames[role], temp });
}
// v16.1: Quản trị đặt lại mật khẩu của tài khoản khác về mật khẩu mặc định. Trình duyệt không đổi được mật khẩu của người khác nên
// nhờ máy chủ Apps Script (APPS_SCRIPT/Ma.gs): gửi kèm phiên đăng nhập của Quản trị, máy chủ tự kiểm tra quyền, đổi mật khẩu, đăng xuất
// các phiên cũ, đánh dấu phải đổi mật khẩu và ghi nhật ký. Mật khẩu mặc định cài trên máy chủ, không có trong mã trang (kho GitHub công khai).
async function datLaiMatKhau(f, button) {
  if (profile?.role !== 'admin') throw Error('Cần quyền quản trị.');
  const uid = String(f.get('name') || ''), nguoi = people.find(p => p.name === uid);
  if (!nguoi || uid === profile.name) throw Error('Không đặt lại mật khẩu của chính mình tại đây. Đổi mật khẩu ở trang Hồ sơ và mật khẩu.');
  if (!mayChuMatKhau) throw Error('Chưa cài máy chủ đặt lại mật khẩu (địa chỉ Apps Script trong firebase-config.mjs).');
  if (navigator.onLine === false) throw Error('Máy đang mất kết nối mạng. Kiểm tra mạng rồi thử lại.');
  for (const cu of area.querySelectorAll('[data-bao]')) cu.remove(); // xóa dòng báo của lần bấm trước trong lúc chờ máy chủ
  const nhan = button?.querySelector('span'), chu = nhan?.textContent;
  if (nhan) nhan.textContent = 'Đang đặt lại…';
  button?.classList.add('is-busy'); button?.setAttribute('aria-busy', 'true');
  const huy = new AbortController(), hen = setTimeout(() => huy.abort(), 60000);
  let kq;
  try {
    const token = await auth.currentUser.getIdToken(true);
    let tra;
    // text/plain: yêu cầu đơn giản, Apps Script không trả lời được bước hỏi trước (preflight) của trình duyệt
    try { tra = await fetch(mayChuMatKhau, { method: 'POST', credentials: 'omit', redirect: 'follow', signal: huy.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ viec: 'dat-lai-mat-khau', uid, token }) }); }
    catch { throw Error(huy.signal.aborted ? 'Máy chủ đặt lại mật khẩu chưa trả lời sau 60 giây. Xem Nhật ký cập nhật để biết đã đặt lại chưa rồi thử lại.' : 'Không kết nối được máy chủ đặt lại mật khẩu (Apps Script). Kiểm tra mạng rồi thử lại.'); }
    try { kq = await tra.json(); } catch { throw Error('Máy chủ đặt lại mật khẩu trả lời không đúng dạng. Kiểm tra lại bản triển khai Apps Script.'); }
  } finally {
    clearTimeout(hen);
    button?.classList.remove('is-busy'); button?.removeAttribute('aria-busy');
    if (nhan) nhan.textContent = chu;
  }
  if (!kq?.ok) throw Error(kq?.loi || 'Máy chủ chưa đặt lại được mật khẩu.');
  say('Đã đặt lại mật khẩu của ' + nguoi.label + ' về mật khẩu mặc định. Nhắc người dùng đăng nhập và đổi ngay.' + (kq.canhBao ? ' ' + kq.canhBao : ''));
  draw();
  showSlip({ login: kq.dangNhap, label: nguoi.label, role: roleNames[nguoi.role] || nguoi.role, temp: kq.matKhau, datLai: true, canhBao: kq.canhBao });
}

// Chi doc tep do quan tri tu chon. Chi ghi sau khi xac nhan.
area.addEventListener('change', async e => {
  if (e.target.id !== 'migration' || profile?.role !== 'admin') return;
  const box = area.querySelector('#preview'); box.replaceChildren(); pending = null;
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (data.format !== 'TQ-1' || !Array.isArray(data.tasks) || !Array.isArray(data.people) || data.tasks.some(t => t.workflow !== 'registry' || !/^CV-[A-Z0-9]+$/.test(t.id))) throw Error('Tệp không đúng mẫu TQ-1 của bản offline.');
    const ids = new Set(data.tasks.flatMap(t => [t.owner, ...(t.partners || [])]).filter(Boolean));
    const names = new Map(data.people.map(a => [a.name, a.label]));
    const p = document.createElement('p'); p.textContent = data.tasks.length + ' nhiệm vụ. Ghép từng người với tài khoản trực tuyến rồi kiểm tra nội dung trước khi xác nhận.'; box.append(p);
    for (const id of ids) {
      const l = document.createElement('label'); l.textContent = names.get(id) || id;
      const s = document.createElement('select'); s.name = 'map-' + id; s.required = true; s.add(new Option('Chọn tài khoản tương ứng', ''));
      for (const a of people.filter(nhanViec)) s.add(new Option(a.label + ' · ' + a.name, a.name)); l.append(s); box.append(l);
    }
    for (const t of data.tasks) { const q = document.createElement('p'); q.textContent = [t.id, t.title, t.phase === 'intake' ? 'Chờ phân công' : 'Bảng phân công', t.assigned, t.deadline, t.finished, t.output?.number, t.output?.title].filter(Boolean).join(' · '); box.append(q); }
    const b = document.createElement('button'); b.className = 'primary'; b.textContent = 'Xác nhận nhập và hiển thị việc đã giao'; box.append(b); pending = data;
  } catch (err) { notify(err.message); }
});
async function migrate(fields) {
  if (profile?.role !== 'admin' || !pending) throw Error('Hãy chọn lại tệp.');
  const who = id => { const p = people.find(a => a.name === fields.get('map-' + id)); if (!p) throw Error('Thiếu tài khoản tương ứng.'); return p; };
  const list = pending.tasks.map(t => {
    const owner = t.owner ? who(t.owner) : null, partners = (t.partners || []).map(who);
    if (new Set([owner?.name, ...partners.map(a => a.name)]).size !== partners.length + 1) throw Error('Trùng người chủ trì hoặc phối hợp ở ' + t.id + '.');
    return { ...t, owner: owner?.name || '', ownerLabel: owner?.label || '', partners: partners.map(a => a.name), partnerLabels: partners.map(a => a.label), output: t.output || null, importedBy: profile.name, revision: (t.revision || 0) + 1, history: [...(t.history || []), { actor: profile.name, by: profile.label, at: new Date().toISOString(), event: 'Nhập từ bản offline', detail: 'Giữ mã và lịch sử gốc' }] };
  });
  if (!list.length || list.length > 100 || new Set(list.map(t => t.id)).size !== list.length) throw Error('Chọn 1–100 nhiệm vụ có mã khác nhau.');
  await runTransaction(db, async tx => {
    for (const t of list) for (const group of ['tasks', 'board']) if ((await tx.get(ref(group, t.id))).exists()) throw Error('Đã có mã ' + t.id + '. Không ghi đè.');
    for (const t of list) { tx.set(ref('tasks', t.id), t); if (t.phase !== 'intake') tx.set(ref('board', t.id), publish(t)); }
  });
  pending = null; say('Đã nhập ' + list.length + ' nhiệm vụ.'); draw();
}

window.addEventListener('hashchange', draw);
draw();
