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
// v16.3: ô tài khoản ở thanh đầu trang (người dùng 14/12/2026: "Chỉ hiện 2 chữ cuối của tên", "Chức vụ dài quá, chỉ giữ Phó Trưởng ban,
// hoặc công chức"). Họ tên, chức danh đầy đủ vẫn dùng ở Hồ sơ, phân công, danh sách tài khoản và báo cáo.
export const tenGon = p => quanTriChung(p) ? 'Quản trị' : String(p?.label ?? '').trim().split(/\s+/).slice(-2).join(' ');
export function chucGon(p) {
  if (quanTriChung(p)) return 'Hệ thống';
  const chuc = normalize(String(p?.position ?? ''));
  // Xét cấp phó trước (kể cả viết tắt "P. Trưởng ban", "PTB") để không bao giờ hiện nhầm thành Trưởng ban
  if (p?.role === 'deputy' || /\bpho (ban|truong ban|tb)\b|\b(p ?truong ban|ptb)\b/.test(chuc)) return 'Phó Trưởng ban';
  if (p?.role === 'leader' || /\btruong ban\b/.test(chuc)) return 'Trưởng ban';
  return 'Công chức';
}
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
}
// ---- v15.7 (11/12/2026): phần phối hợp, đo thời gian theo công đoạn ----
// Người dùng: "người được phân công phối hợp sẽ nhận thông báo, thực hiện xong bấm hoàn thành phần phối hợp, chuyển việc lên người
// chủ trì để phê duyệt và hoàn thiện, mỗi công đoạn có đo thời gian thực hiện, từ khi giao đã nhận được nhiệm vụ cho tới khi thao tác hoàn thành".
// Dữ liệu trên nhiệm vụ: giao {uid: lúc giao} (Trưởng ban ghi), phan {uid: {nhan, xong, ketQua, duyet, tra}} (người được giao ghi;
// chủ trì duyệt hoặc trả lại phần phối hợp). Các mốc là giờ máy chủ (serverTimestamp) nên không phụ thuộc đồng hồ của từng máy.
// Trường nhan: lúc bấm "Nhận việc" ở bản 15.7–16.3; từ v16.4 bỏ bước này, nhan ghi cùng lúc báo hoàn thành (quy tắc Firestore
// v15.7 vẫn đòi đủ 5 trường) và không còn hiện hay tính ở đâu.
// Thời điểm (Timestamp Firestore, chuỗi ISO, {seconds}) → mili giây; không rõ → null.
export function msOf(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') { const n = Date.parse(v); return Number.isFinite(n) ? n : null; }
  if (typeof v.toMillis === 'function') { try { const n = v.toMillis(); return Number.isFinite(n) ? n : null; } catch { return null; } }
  if (typeof v.seconds === 'number') return v.seconds * 1000 + Math.floor((v.nanoseconds || 0) / 1e6);
  return null;
}
// Khoảng thời gian → chữ: "2 ngày 3 giờ", "5 giờ 20 phút", "35 phút", "dưới 1 phút" (âm do lệch dữ liệu → rỗng).
export function thoiLuong(ms) {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return '';
  const phut = Math.round(ms / 60000);
  if (phut < 1) return 'dưới 1 phút';
  const ngay = Math.floor(phut / 1440), g = Math.floor((phut % 1440) / 60), p = phut % 60;
  if (ngay) return ngay + ' ngày' + (g ? ' ' + g + ' giờ' : '');
  if (g) return g + ' giờ' + (p ? ' ' + p + ' phút' : '');
  return p + ' phút';
}
// Số giờ (1 chữ số thập phân) cho tệp Excel.
export const soGioThuc = ms => ms == null || !Number.isFinite(ms) || ms < 0 ? null : Math.round(ms / 360000) / 10;
export const khoang = (a, b) => a != null && b != null && b >= a ? b - a : null;
// v16.4 (14/12/2026): bỏ bước "Nhận việc" – người dùng: "Không cần tính năng phải nhận việc. Được Trưởng ban giao thì thực hiện."
// Được giao là đang thực hiện: "chua" (giao từ bản 15.7, chưa báo xong) và "dang" (đã bấm Nhận việc ở bản 15.7–16.3) cùng hiện "Đang thực hiện".
export const TRANG_THAI_PHAN = { chua: 'Đang thực hiện', cu: 'Chưa báo hoàn thành', khong: 'Không ghi nhận', dang: 'Đang thực hiện', tra: 'Chủ trì trả lại, cần bổ sung', xong: 'Đã hoàn thành, chờ chủ trì duyệt', duyet: 'Chủ trì đã duyệt' };
// Trạng thái phần phối hợp của uid. Chưa có phần việc: giao từ bản 15.7 (có mốc giao) → "chua" (đang thực hiện); giao trước bản 15.7
// (không có mốc giao) → việc đang mở: "Chưa báo hoàn thành", việc đã đóng: "Không ghi nhận" (không tính vào số lượt phối hợp của báo cáo).
export function trangThaiPhan(p, task, uid) {
  if (!p) return task && uid && !task.giao?.[uid] ? (isOpen(task.phase) ? 'cu' : 'khong') : 'chua';
  if (p.duyet) return 'duyet';
  if (p.xong) return 'xong';
  if (p.tra) return 'tra';
  return 'dang';
}
// Các công đoạn của một nhiệm vụ: tiếp nhận → giao việc → phối hợp hoàn thành, chủ trì duyệt → chủ trì báo hoàn thành
// → Văn thư duyệt, ghi văn bản. Thiếu mốc trên trường giao/phan (việc giao trước v15.7) thì lấy theo lịch sử xử lý.
// v16.5 (17/12/2026): mỗi công đoạn có mốc bắt đầu riêng (batDau) để đo thời gian KHÔNG cộng dồn – người dùng: "đo lại thời gian
// khi được giao nhiệm vụ, rồi người phối hợp hoàn thành trong bao lâu, người chủ trì hoàn thành trong bao lâu, không cộng từ lúc
// nhận việc đến từng bước thực hiện, có tính thêm tổng thời gian kế bên trong ngoặc":
// - phối hợp: từ lúc được giao đến khi báo hoàn thành phần phối hợp;
// - chủ trì: từ lúc phần phối hợp cuối cùng hoàn thành (báo xong trước lúc chủ trì báo) đến khi chủ trì báo hoàn thành;
//   không có phần phối hợp nào hoàn thành trước đó thì từ lúc giao;
// - Văn thư: từ lúc chủ trì báo hoàn thành đến khi duyệt, ghi văn bản;
// - tổng (trong ngoặc): từ lúc giao việc (moc) đến mốc hoàn thành của công đoạn đó.
export function congDoan(task) {
  const h = Array.isArray(task?.history) ? task.history : [];
  const luc = x => msOf(x?.at);
  const dau = pred => h.find(pred) || null;
  const cuoi = pred => { for (let i = h.length - 1; i >= 0; i--) if (pred(h[i])) return h[i]; return null; };
  const tiepNhan = dau(x => /tiếp nhận$/.test(x.event || ''));
  const giaoViec = dau(x => x.event === 'Giao việc');
  const phan = task?.phan || {}, giao = task?.giao || {};
  const giaoCua = uid => msOf(giao[uid]) ?? luc(giaoViec);
  const ghiVanBan = task?.phase === 'done' ? cuoi(x => /ghi văn bản đầu ra/.test(x.event || '')) : null;
  let chuTri = null;
  if (task?.owner) {
    const uid = task.owner, p = phan[uid];
    const baoXong = cuoi(x => x.event === 'Chủ trì báo hoàn thành');
    // Chỉ tính "đã báo hoàn thành" khi việc đang chờ duyệt hoặc đã xong (bị trả bổ sung hay mở lại thì chủ trì báo lại).
    // Việc Văn thư ghi văn bản trực tiếp (chủ trì không báo) lấy lúc ghi văn bản.
    const coBao = ['submitted', 'done'].includes(task.phase) ? (msOf(p?.xong) ?? luc(baoXong)) : null;
    const xong = coBao ?? (task.phase === 'done' ? luc(ghiVanBan) : null);
    chuTri = { uid, label: task.ownerLabel || uid, giao: giaoCua(uid), xong, daBao: coBao != null };
  }
  const phoiHop = (task?.partners || []).map((uid, i) => {
    const p = phan[uid], g = giaoCua(uid);
    return { uid, label: task.partnerLabels?.[i] || uid, giao: g, batDau: g, xong: msOf(p?.xong), duyet: msOf(p?.duyet),
      tra: p?.tra || '', ketQua: p?.ketQua || '', trangThai: trangThaiPhan(p, task, uid) };
  });
  // v16.5: công đoạn chủ trì bắt đầu khi phần phối hợp cuối cùng hoàn thành (chỉ xét phần báo xong trước lúc chủ trì báo hoàn thành).
  // Chủ trì chưa báo mà còn phần phối hợp chưa hoàn thành (kể cả bị trả lại) thì công đoạn chủ trì chưa bắt đầu tính (choPhoiHop).
  if (chuTri) {
    const truoc = phoiHop.map(x => x.xong).filter(v => v != null && (chuTri.xong == null || v <= chuTri.xong));
    const cuoiPH = truoc.length ? Math.max(...truoc) : null;
    chuTri.choPhoiHop = chuTri.xong == null && phoiHop.some(x => x.trangThai !== 'khong' && x.xong == null);
    chuTri.sauPhoiHop = !chuTri.choPhoiHop && cuoiPH != null && (chuTri.giao == null || cuoiPH > chuTri.giao);
    chuTri.batDau = chuTri.choPhoiHop ? null : chuTri.sauPhoiHop ? cuoiPH : chuTri.giao;
  }
  // Mốc tính tổng: lúc giao việc – mốc giao sớm nhất của những người đang được giao (giờ máy chủ, cùng đồng hồ với mốc hoàn thành);
  // người được giao trước v15.7 (không có mốc) lấy theo lịch sử xử lý, nên tổng không bao giờ ngắn hơn thời gian một công đoạn.
  const mocGiao = [task?.owner, ...(task?.partners || [])].filter(Boolean).map(giaoCua).filter(v => v != null);
  const moc = mocGiao.length ? Math.min(...mocGiao) : luc(giaoViec);
  const hoanThanh = luc(ghiVanBan);
  return { tiepNhan: luc(tiepNhan), tiepNhanBoi: tiepNhan?.by || '', giao: luc(giaoViec), giaoBoi: giaoViec?.by || '', chuTri, phoiHop, moc,
    hoanThanh, hoanThanhBoi: ghiVanBan?.by || '',
    // Văn thư: tính từ lúc chủ trì báo hoàn thành; Văn thư ghi văn bản thẳng (chủ trì không báo) thì không đo được công đoạn này
    vanThu: { batDau: chuTri?.daBao ? chuTri.xong : null, xong: hoanThanh } };
}
// v16.5: thời gian một công đoạn (không cộng dồn) và tổng từ lúc giao việc đến mốc hoàn thành của công đoạn đó
export const thoiGianBuoc = x => khoang(x?.batDau, x?.xong);
export const tongTuGiao = (cd, xong) => khoang(cd?.moc, xong);
// Chữ: "6 giờ (tổng 1 ngày 7 giờ)"; không đo được công đoạn → rỗng
export function chuThoiGian(buoc, tong) {
  const a = thoiLuong(buoc), b = thoiLuong(tong);
  return a ? (b ? a + ' (tổng ' + b + ')' : a) : '';
}
// Việc mới giao cho uid (có mốc giao, từ bản 15.7) mà người đó chưa thao tác gì từ lúc giao (báo tiến độ, báo hoàn thành,
// hoàn thành phần phối hợp…). v16.4: không còn bước Nhận việc – được giao là thực hiện; hàm này chỉ để báo việc mới
// (thông báo nổi, chuông và nhãn "Mới giao" ở Việc của tôi – hai chỗ sau còn bỏ việc đã mở xem trên máy này).
export function moiDuocGiao(task, uid) {
  if (!uid || !task || !isOpen(task.phase) || !task.giao?.[uid] || task.phan?.[uid]) return false;
  if (task.owner !== uid && !(task.partners || []).includes(uid)) return false;
  const tu = msOf(task.giao[uid]) ?? 0;
  return !(task.history || []).some(h => h.actor === uid && (msOf(h.at) ?? 0) >= tu);
}
// Tóm tắt phần phối hợp: "1/2 đã xong" (đã hoàn thành = đã báo xong hoặc đã duyệt); bỏ phần "Không ghi nhận" (việc cũ đã đóng).
export function tomTatPhoiHop(task) {
  const tt = (task?.partners || []).map(uid => trangThaiPhan(task.phan?.[uid], task, uid)).filter(x => x !== 'khong');
  if (!tt.length) return null;
  return { tong: tt.length, xong: tt.filter(x => x === 'xong' || x === 'duyet').length, choDuyet: tt.filter(x => x === 'xong').length, tra: tt.filter(x => x === 'tra').length };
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
  if (!['week', 'month', 'quarter', 'year'].includes(kind)) return { kind: 'all', date: today };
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
  } else if (kind === 'quarter') {
    // v16.0: kỳ quý – từ ngày đầu tháng đầu quý đến ngày cuối tháng cuối quý
    const m = Math.floor(start.getUTCMonth() / 3) * 3;
    start.setUTCMonth(m, 1);
    end.setUTCMonth(m + 3, 0);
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

// ===== v16.0 (13/12/2026): Giai đoạn 1 – độ mật văn bản đến, danh sách nhiệm vụ quý =====
// Độ mật: văn bản đến có độ Mật, Tối mật, Tuyệt mật KHÔNG nhập trích yếu, căn cứ lên hệ thống (Luật Bảo vệ bí mật nhà nước 2025).
// Hệ thống chỉ lưu số đến trong sổ văn bản mật, người chủ trì, thời hạn và tiến độ; nội dung quản lý trên hồ sơ giấy tại Văn thư.
// Việc mật nhận biết qua tiêu đề bắt đầu bằng "[MẬT]" nên quy tắc Firestore không phải đổi.
export const DO_MAT = { thuong: 'Thường (không có độ mật)', mat: 'Mật', 'toi-mat': 'Tối mật', 'tuyet-mat': 'Tuyệt mật' };
export const MAT_DAU = '[MẬT]';
export const laViecMat = t => String(t?.title ?? '').normalize('NFC').startsWith(MAT_DAU);
export const tieuDeMat = muc => MAT_DAU + ' Nhiệm vụ theo văn bản độ ' + DO_MAT[muc] + ' – nội dung quản lý trên hồ sơ giấy tại Văn thư';
export const canCuMat = soDen => 'Văn bản mật' + (soDen ? ' · số đến ' + soDen : '') + ' (xem sổ đăng ký văn bản mật)';
export const KQ_MAT = 'Đã hoàn thành – văn bản mật, báo cáo trực tiếp, không ghi nội dung lên hệ thống.';
export const VB_MAT = 'Văn bản có độ mật – lưu hồ sơ giấy tại Văn thư';
// Nhắc (không chặn) khi trích yếu có dấu hiệu văn bản mật: chữ MẬT viết hoa (dấu độ mật), "độ mật", "tối mật", "tuyệt mật", "văn bản mật", "tài liệu mật".
export function dauHieuMat(text) {
  const s = String(text ?? '').normalize('NFC');
  return /(^|[^\p{L}])MẬT(?=$|[^\p{L}])/u.test(s) || /(^|[^\p{L}])(độ mật|tối mật|tuyệt mật|văn bản mật|tài liệu mật|hồ sơ mật)(?=$|[^\p{L}])/iu.test(s);
}
// Quý: { nam, quy, tu, den, ten: 'Quý IV/2026', day: 'quý IV năm 2026', truoc, sau } – tham số 'YYYY-Qn' hoặc ngày bất kỳ trong quý.
export const LA_MA = ['I', 'II', 'III', 'IV'];
export function kyQuy(value, today) {
  const s = String(value || '');
  let nam, quy;
  const m = /^([12]\d{3})-Q([1-4])$/.exec(s);
  if (m) { nam = Number(m[1]); quy = Number(m[2]); }
  else {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : today;
    nam = Number(d.slice(0, 4)); quy = Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1;
  }
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const thang = (quy - 1) * 3;
  const tu = iso(Date.UTC(nam, thang, 1)), den = iso(Date.UTC(nam, thang + 3, 0));
  const ma = (y, q) => y + '-Q' + q;
  return { nam, quy, tu, den, ma: ma(nam, quy), ten: 'Quý ' + LA_MA[quy - 1] + '/' + nam, day: 'quý ' + LA_MA[quy - 1] + ' năm ' + nam,
    truoc: quy === 1 ? ma(nam - 1, 4) : ma(nam, quy - 1), sau: quy === 4 ? ma(nam + 1, 1) : ma(nam, quy + 1),
    // Lập danh sách nhiệm vụ quý trong tuần thứ hai của tháng đầu quý: ngày 08–14 của tháng đầu quý
    hanLap: [iso(Date.UTC(nam, thang, 8)), iso(Date.UTC(nam, thang, 14))] };
}
// Nhiệm vụ thuộc danh sách quý: hạn xử lý trong quý, giao trong quý, hoặc giao trước quý mà chưa hoàn thành khi bắt đầu quý (chuyển tiếp).
// Việc chờ giao (chưa có hạn giao) tính theo ngày tiếp nhận. Việc đã hủy không tính.
export function trongQuy(t, k) {
  if (!t || t.phase === 'cancelled') return '';
  const trong = d => !!d && d >= k.tu && d <= k.den;
  if (t.phase === 'intake') return trong(t.received) ? 'cho-giao' : '';
  if (trong(t.deadline) || trong(t.assigned)) return 'trong-quy';
  if (t.assigned && t.assigned < k.tu && (t.phase !== 'done' || (t.finished && t.finished >= k.tu))) return 'chuyen-tiep';
  return '';
}
// Nhóm theo danh mục 342: "KHỐI ĐẢNG | Báo cáo" → khối, nhóm; chưa gắn mã → nhóm riêng (cần gắn trước khi gửi danh sách).
export function nhomSanPham(p) {
  if (!p) return { khoi: 'Chưa gắn mã sản phẩm theo danh mục 342', nhom: '', thuTu: 'zz' };
  const [khoi, nhom = ''] = String(p.group || '').split(' | ');
  return { khoi: khoi || 'Khác', nhom, thuTu: (khoi.startsWith('KHỐI ĐẢNG') ? 'a' : 'b') + nhom };
}

