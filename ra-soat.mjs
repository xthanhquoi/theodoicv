// Ra soat co so du lieu ngay tren trinh duyet cua quan tri: doi chieu ho so noi bo, Bang phan cong, tai khoan.
import { publish, status } from './model.mjs?v=16.1';
import { isOpen, isPending, normalize, addDays, quanTriChung } from './workflow.mjs?v=16.1';

const PUBLISHED = ['assigned', 'active', 'returned', 'submitted', 'done'];
function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, sortKeys(v[k])]));
  return v;
}
const canon = v => JSON.stringify(sortKeys(v));
const fmt = d => d ? d.split('-').reverse().join('/') : '—';

export function audit({ tasks, board, people, hoso, today }) {
  const findings = [];
  const add = (level, title, detail, ids = [], fix) => findings.push({ level, title, detail, ids, fix });
  const boardById = new Map(board.map(b => [b.id, b]));
  const taskById = new Map(tasks.map(t => [t.id, t]));
  const person = new Map(people.map(p => [p.name, p]));

  // 1. Bang phan cong khop ho so noi bo
  const missing = [], mismatch = [];
  for (const t of tasks) {
    if (!PUBLISHED.includes(t.phase)) continue;
    const b = boardById.get(t.id);
    if (!b) missing.push(t.id);
    else if (canon(b) !== canon(publish(t))) mismatch.push(t.id);
  }
  if (missing.length) add('red', missing.length + ' việc đã giao nhưng không có trên Bảng phân công', 'Cán bộ sẽ không thấy các việc này. Bấm "Đồng bộ lại" để ghi lại từ hồ sơ gốc.', missing, 'resync');
  if (mismatch.length) add('red', mismatch.length + ' dòng Bảng phân công lệch hồ sơ gốc', 'Tên, hạn, trạng thái hoặc tiến độ hiển thị khác dữ liệu gốc. Bấm "Đồng bộ lại" để khắc phục.', mismatch, 'resync');
  const orphan = board.filter(b => !PUBLISHED.includes(taskById.get(b.id)?.phase)).map(b => b.id);
  if (orphan.length) add('amber', orphan.length + ' dòng Bảng phân công không còn nhiệm vụ đang hiệu lực', 'Nhiệm vụ đã hủy, chưa giao hoặc không còn hồ sơ gốc. Xóa trong Firebase Console › Firestore › tdcv_bangphancong nếu không dùng.', orphan);

  // 2. Nguoi thuc hien
  const live = tasks.filter(t => isPending(t.phase));
  const noAccount = live.filter(t => t.owner && !person.has(t.owner)).map(t => t.id);
  const lockedOwner = live.filter(t => person.get(t.owner)?.active === false).map(t => t.id);
  const lockedPartner = live.filter(t => (t.partners || []).some(p => person.get(p)?.active === false)).map(t => t.id);
  const renamed = tasks.filter(t => PUBLISHED.includes(t.phase) && person.has(t.owner) && person.get(t.owner).label !== t.ownerLabel).map(t => t.id);
  if (noAccount.length) add('red', noAccount.length + ' việc đang làm có người chủ trì không còn tài khoản', 'Trưởng ban mở nhiệm vụ và giao lại người chủ trì.', noAccount);
  if (lockedOwner.length) add('red', lockedOwner.length + ' việc đang làm giao cho tài khoản đã khóa', 'Người này không còn đăng nhập để báo tiến độ. Trưởng ban giao lại.', lockedOwner);
  if (lockedPartner.length) add('amber', lockedPartner.length + ' việc có người phối hợp đã khóa tài khoản', 'Mở nhiệm vụ, bỏ chọn người phối hợp đã khóa rồi Lưu phân công.', lockedPartner);
  if (renamed.length) add('amber', renamed.length + ' việc còn hiển thị họ tên cũ của người chủ trì', 'Họ tên tài khoản đã đổi sau khi giao việc. Trưởng ban mở nhiệm vụ, bấm Lưu phân công để cập nhật tên.', renamed);

  // 3. Moc thoi gian va noi dung
  const noDeadline = tasks.filter(t => isOpen(t.phase) && !t.deadline).map(t => t.id);
  const badOrder = tasks.filter(t => (t.assigned && t.received && t.assigned < t.received) || (t.finished && t.assigned && t.finished < t.assigned)).map(t => t.id);
  const doneNoOutput = tasks.filter(t => t.phase === 'done' && !(t.output?.number && t.output?.title)).map(t => t.id);
  const future = tasks.filter(t => [t.received, t.finished, t.output?.issued].some(d => d && d > today)).map(t => t.id);
  const stale = tasks.filter(t => t.phase === 'intake' && t.received && t.received < addDays(today, -3)).map(t => t.id);
  const longHistory = tasks.filter(t => (t.history || []).length > 200).map(t => t.id);
  const noHistory = tasks.filter(t => !Array.isArray(t.history) || !t.history.length).map(t => t.id);
  if (noDeadline.length) add('amber', noDeadline.length + ' việc đang làm chưa có hạn nộp', 'Trưởng ban bổ sung hạn để theo dõi tiến độ.', noDeadline);
  if (badOrder.length) add('red', badOrder.length + ' việc có thứ tự ngày không hợp lý', 'Ngày giao trước ngày nhận hoặc ngày hoàn thành trước ngày giao (thường do nhập từ bản cũ).', badOrder);
  if (doneNoOutput.length) add('red', doneNoOutput.length + ' việc hoàn thành nhưng thiếu số hoặc trích yếu văn bản đầu ra', 'Văn thư dùng "Đính chính văn bản đầu ra" để bổ sung.', doneNoOutput);
  if (future.length) add('amber', future.length + ' việc có ngày nhận, hoàn thành hoặc ban hành sau hôm nay', 'Kiểm tra lại ngày đã nhập.', future);
  if (stale.length) add('amber', stale.length + ' hồ sơ chờ giao việc quá 3 ngày', 'Trưởng ban mở hàng chờ để phân công hoặc hủy nếu không thực hiện.', stale);
  if (longHistory.length) add('amber', longHistory.length + ' nhiệm vụ có hơn 200 dòng lịch sử', 'Quy tắc giới hạn 250 dòng mỗi nhiệm vụ; nên kết thúc và tạo nhiệm vụ mới.', longHistory);
  if (noHistory.length) add('amber', noHistory.length + ' nhiệm vụ không có lịch sử xử lý', 'Có thể do nhập dữ liệu ngoài ứng dụng.', noHistory);

  // 4. Trung lap
  const keyOf = t => normalize(String(t.reference || '')) + '|' + normalize(String(t.title || '')).slice(0, 80);
  const groups = new Map();
  for (const t of tasks) if (t.phase !== 'cancelled') { const k = keyOf(t); groups.set(k, [...(groups.get(k) || []), t.id]); }
  const dup = [...groups.values()].filter(ids => ids.length > 1).flat();
  if (dup.length) add('amber', 'Có ' + dup.length + ' nhiệm vụ trùng căn cứ và nội dung', 'Có thể tiếp nhận trùng. Nếu đúng, hủy bản thừa (ghi lý do "Nhập trùng").', dup);

  // 5. Tai khoan
  const active = people.filter(p => p.active);
  const admins = active.filter(p => p.role === 'admin');
  const leaders = active.filter(p => ['leader'].includes(p.role));
  // Văn thư: tài khoản Văn thư, hoặc người cụ thể kiêm Quản trị (vd. Văn thư kiêm Quản trị) – Quản trị làm được việc của Văn thư.
  const clerks = active.filter(p => p.role === 'clerk' || (p.role === 'admin' && !quanTriChung(p)));
  if (admins.length < 1) add('red', 'Không còn tài khoản quản trị đang hoạt động', 'Cấp lại quyền quản trị trong Firebase Console › tdcv_nguoi.');
  if (admins.length === 1) add('blue', 'Chỉ có 1 tài khoản quản trị', 'Nên có thêm 1 tài khoản quản trị dự phòng do lãnh đạo Ban giữ.');
  if (!leaders.length) add('amber', 'Chưa có tài khoản Trưởng ban đang hoạt động', 'Quản trị vẫn phân công được, nhưng nên cấp quyền Trưởng ban.');
  if (!clerks.length) add('amber', 'Chưa có tài khoản Văn thư đang hoạt động', 'Quản trị vẫn tiếp nhận được, nhưng nên cấp quyền Văn thư.');
  const labels = new Map();
  for (const p of active) labels.set(p.label.trim().toLowerCase(), [...(labels.get(p.label.trim().toLowerCase()) || []), p.name]);
  const sameName = [...labels.values()].filter(v => v.length > 1).flat();
  if (sameName.length) add('amber', 'Có ' + sameName.length + ' tài khoản trùng họ tên', 'Thêm chức danh để phân biệt khi phân công.');
  if (hoso) {
    const staff = active.filter(p => !quanTriChung(p));
    const never = staff.filter(p => !hoso[p.name]).map(p => p.label);
    const unchanged = staff.filter(p => hoso[p.name] && !hoso[p.name].changed).map(p => p.label);
    if (unchanged.length) add('red', unchanged.length + ' tài khoản chưa đổi mật khẩu ban đầu hoặc mật khẩu mặc định', unchanged.join(', ') + '. Nhiều người biết các mật khẩu này, cần đổi ngay.');
    if (never.length) add('blue', never.length + ' tài khoản chưa đăng nhập lần nào', never.join(', '));
  }

  const open = tasks.filter(t => isOpen(t.phase)), late = open.filter(t => status(t, today) === 'Quá hạn');
  const stats = [['Nhiệm vụ', tasks.length], ['Dòng bảng phân công', board.length], ['Tài khoản', people.length], ['Đang thực hiện', open.length], ['Quá hạn', late.length], ['Chờ duyệt', tasks.filter(t => t.phase === 'submitted').length]];
  const order = { red: 0, amber: 1, blue: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  return { at: new Date().toISOString(), stats, findings, resyncIds: [...missing, ...mismatch], lateList: late.map(t => t.id + ' (hạn ' + fmt(t.deadline) + ')') };
}
