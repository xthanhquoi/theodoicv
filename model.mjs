import { completion, phases, isOpen, isPending, matchProduct, proposedDeadline, milestone, progressOf, timSanPham, SP_DAU } from './workflow.mjs?v=15.5';

export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const must = (condition, message) => { if (!condition) throw new Error(message); };
function read(form, key, max = 2000) {
  const value = String(form.get(key) ?? '').trim();
  must(value.length <= max, 'Nội dung vượt giới hạn ' + max + ' ký tự.');
  return value;
}
function day(form, key) {
  const value = read(form, key, 10);
  if (!value) return '';
  must(/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value, 'Ngày không hợp lệ.');
  return value;
}
const httpUrl = url => !url || /^https?:\/\/[^\s]+$/i.test(url);
export const manages = profile => profile?.active === true && ['leader', 'clerk', 'admin'].includes(profile.role);
export const isOwner = (user, task) => !!user?.name && !!task && task.owner === user.name;
export const isParty = (user, task) => isOwner(user, task) || (!!user?.name && (task?.partners || []).includes(user.name));

// Thao tac duoc phep theo vai tro va trang thai (giao dien dung de hien nut; quy tac Firestore kiem tra lai).
export function actionsFor(user, task) {
  const active = user?.active === true;
  const leader = active && ['leader', 'admin'].includes(user.role);
  const clerk = active && ['clerk', 'admin'].includes(user.role);
  const owner = active && isOwner(user, task);
  const ph = task?.phase;
  return {
    intake: clerk && !task,
    assign: leader && !!task && (ph === 'intake' || isOpen(ph)),
    progress: clerk && isOpen(ph),
    report: owner && isOpen(ph),
    submit: owner && isOpen(ph),
    file: clerk && (isOpen(ph) || ph === 'submitted'),
    correct: clerk && ph === 'done',
    // 07/12/2026: Văn thư xem lại sản phẩm chủ trì đã báo và duyệt (đạt: ghi văn bản; chưa đạt: trả bổ sung), không cần Trưởng ban duyệt.
    ret: clerk && ph === 'submitted',
    reopen: leader && ph === 'done',
    cancel: (leader && ['intake', 'assigned', 'active', 'returned', 'submitted'].includes(ph)) || (clerk && ph === 'intake'),
  };
}

export function applyAction({ form, previous, user, people, catalog, id, timestamp = new Date().toISOString(), calendarDay = today() }) {
  const action = form.get('action');
  const actor = user.label;
  const revision = previous?.revision || 0;
  must(user?.active === true, 'Tài khoản chưa được cấp quyền thao tác.');
  must(Number(form.get('revision')) === revision, 'Nhiệm vụ vừa được người khác cập nhật. Hãy mở lại nhiệm vụ rồi thao tác lại.');
  const allowed = actionsFor(user, previous);
  let task, event, detail = '';
  if (action === 'intake') {
    must(allowed.intake && !form.get('id'), 'Chỉ Văn thư được tiếp nhận.');
    const title = read(form, 'title'), reference = read(form, 'reference', 300);
    const received = day(form, 'received') || calendarDay, externalDue = day(form, 'deadline');
    const quantity = Number(form.get('quantity'));
    must(title && reference && received <= calendarDay && (!externalDue || externalDue >= received), 'Kiểm tra nội dung, căn cứ, ngày nhận (không sau hôm nay) và hạn văn bản.');
    must(Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000, 'Số lượng phải từ 1 đến 1.000.');
    const suggested = matchProduct(title, catalog.products);
    task = { id, title, reference, received, externalDue, quantity, suggested: suggested?.code || '', product: '', minutes: null,
      proposed: suggested ? proposedDeadline(received, suggested.minutes * quantity) : '', owner: '', ownerLabel: '', partners: [], partnerLabels: [],
      assigned: '', deadline: externalDue, finished: '', phase: 'intake', workflow: 'registry', output: null, history: [] };
    event = user.role === 'admin' ? 'Quản trị tiếp nhận' : 'Văn thư tiếp nhận';
  } else if (action === 'assign') {
    must(allowed.assign, 'Chỉ Trưởng ban được phân công việc đã tiếp nhận hoặc đang thực hiện.');
    const owner = read(form, 'owner', 128), ownerLabel = people.find(p => p.role !== 'admin' && p.active && p.name === owner)?.label;
    const partners = [...new Set(form.getAll('partners'))];
    const partnerLabels = partners.map(key => people.find(p => p.role !== 'admin' && p.active && p.name === key)?.label);
    const title = read(form, 'title'), deadline = day(form, 'deadline'), assigned = day(form, 'assigned') || calendarDay;
    // Ô sản phẩm cho gõ: mã hoặc "MÃ · Tên" (chọn từ gợi ý theo danh mục 342), hoặc để trống
    const productText = read(form, 'product', 400), entry = timSanPham(productText, catalog.products), product = entry?.code || '';
    must(!productText || entry, 'Không tìm thấy sản phẩm "' + productText.slice(0, 60) + '" trong danh mục 342: chọn một gợi ý trong danh sách hoặc để trống ô sản phẩm.');
    const quantity = Number(form.get('quantity'));
    must(title && ownerLabel && partners.length <= 20 && !partners.includes(owner) && partnerLabels.every(Boolean), 'Chọn người chủ trì và người phối hợp hợp lệ (đang hoạt động, không trùng nhau).');
    must(assigned >= previous.received && deadline && (deadline >= assigned || deadline === previous.externalDue) &&
      (!previous.externalDue || deadline <= previous.externalDue), 'Kiểm tra ngày giao (không trước ngày nhận) và hạn nộp (không sau hạn văn bản đến).');
    must(!product || (Number.isInteger(quantity) && quantity >= 1 && quantity <= 1000), 'Số lượng sản phẩm phải từ 1 đến 1.000.');
    if (previous.phase !== 'intake' && deadline !== previous.deadline) {
      const reason = read(form, 'reason', 1000);
      must(reason, 'Nhập lý do thay đổi hạn.');
      detail = previous.deadline + ' → ' + deadline + ' · ' + reason;
    }
    task = { ...previous, title, owner, ownerLabel, partners, partnerLabels, assigned, deadline, product,
      reference: read(form, 'reference', 300), quantity: product ? quantity : 1, minutes: entry?.minutes ?? null,
      phase: previous.phase === 'intake' ? 'assigned' : previous.phase };
    event = previous.phase === 'intake' ? 'Giao việc' : 'Cập nhật phân công';
  } else if (action === 'update-progress' || action === 'report') {
    const byOwner = action === 'report';
    must(byOwner ? allowed.report : allowed.progress, byOwner ? 'Chỉ người chủ trì báo tiến độ việc đang thực hiện.' : 'Chỉ Văn thư cập nhật tiến độ việc đang thực hiện.');
    const percent = read(form, 'progress', 2), note = read(form, 'progressNote', 1000);
    must(/^\d{1,2}$/.test(percent), 'Nhập số nguyên từ 0 đến 99. Khi xong việc, hãy chọn Báo hoàn thành hoặc ghi văn bản đầu ra.');
    task = { ...previous, progress: Number(percent), phase: 'active' };
    event = byOwner ? 'Chủ trì cập nhật tiến độ' : user.role === 'admin' ? 'Quản trị cập nhật tiến độ' : 'Văn thư cập nhật tiến độ';
    detail = task.progress + '%' + (note ? ' · ' + note : '');
  } else if (action === 'submit') {
    must(allowed.submit, 'Chỉ người chủ trì báo hoàn thành việc đang thực hiện.');
    // Ô "Sản phẩm" nhận chữ (số, tên văn bản) hoặc liên kết, có thể để trống để Văn thư điền số văn bản khi duyệt
    const at = day(form, 'submittedAt') || calendarDay, tomTat = read(form, 'submitNote', 2000), sanPham = read(form, 'submitUrl', 1000);
    must(at >= previous.assigned && at <= calendarDay, 'Ngày hoàn thành phải từ ngày giao đến hôm nay.');
    const laLienKet = !!sanPham && httpUrl(sanPham);
    const url = laLienKet ? sanPham : '';
    const note = laLienKet || !sanPham ? tomTat : (tomTat ? tomTat + '\n' : '') + SP_DAU + sanPham;
    must(note.length <= 2000, 'Tóm tắt và sản phẩm dài quá 2.000 ký tự, hãy rút gọn.');
    must(note || url, 'Ghi tóm tắt kết quả hoặc sản phẩm.');
    task = { ...previous, phase: 'submitted', submission: { at, note, url, by: actor } };
    event = 'Chủ trì báo hoàn thành';
    detail = [note, url].filter(Boolean).join(' · ');
  } else if (action === 'return') {
    must(allowed.ret, 'Chỉ Văn thư trả lại kết quả đang chờ duyệt.');
    const reason = read(form, 'reason', 1000);
    must(reason, 'Ghi nội dung cần bổ sung.');
    task = { ...previous, phase: 'returned' };
    event = 'Trả bổ sung';
    detail = reason;
  } else if (action === 'reopen') {
    must(allowed.reopen, 'Chỉ Trưởng ban mở lại việc đã hoàn thành.');
    const reason = read(form, 'reason', 1000), percent = read(form, 'progress', 2);
    must(reason, 'Ghi lý do mở lại.');
    must(/^\d{1,2}$/.test(percent), 'Tiến độ sau khi mở lại là số nguyên 0–99.');
    const old = previous.output;
    task = { ...previous, phase: 'active', finished: '', output: null, progress: Number(percent) };
    event = 'Mở lại nhiệm vụ';
    detail = reason + (old ? ' · Văn bản trước: ' + old.number + ' (' + old.issued + ') ' + old.title : '');
  } else if (action === 'file-output' || action === 'correct-output') {
    const correcting = action === 'correct-output';
    must(correcting ? allowed.correct : allowed.file, correcting ? 'Chỉ Văn thư đính chính văn bản của việc đã hoàn thành.' : 'Chỉ Văn thư ghi kết quả việc đã giao.');
    const finished = day(form, 'completed'), issued = day(form, 'issued');
    const number = read(form, 'outputNumber', 200), title = read(form, 'outputTitle'), url = read(form, 'evidence', 1000);
    must(finished && finished >= previous.assigned && finished <= calendarDay, 'Ngày hoàn thành phải từ ngày giao đến hôm nay.');
    must(number && title && issued && issued >= previous.received && issued <= calendarDay, 'Kiểm tra số, trích yếu và ngày ban hành (từ ngày nhận đến hôm nay).');
    must(httpUrl(url), 'Liên kết văn bản phải dùng HTTP hoặc HTTPS.');
    task = { ...previous, finished, phase: 'done', output: { number, title, issued, url, by: actor } };
    if (correcting) {
      const reason = read(form, 'reason', 1000);
      must(reason, 'Ghi lý do đính chính.');
      const old = previous.output;
      event = 'Đính chính văn bản đầu ra';
      detail = (old ? old.number + ' → ' : '') + number + ' · ' + reason;
    } else {
      event = (user.role === 'admin' ? 'Quản trị' : 'Văn thư') + (previous.phase === 'submitted' ? ' duyệt kết quả, ghi văn bản đầu ra' : ' ghi văn bản đầu ra');
      detail = number + ' · ' + title;
    }
  } else if (action === 'cancel') {
    must(allowed.cancel, 'Tài khoản không được hủy nhiệm vụ ở trạng thái này.');
    const reason = read(form, 'reason', 1000);
    must(reason, 'Ghi lý do hủy.');
    task = { ...previous, phase: 'cancelled' };
    event = 'Hủy nhiệm vụ';
    detail = reason;
  } else {
    throw new Error('Thao tác không hợp lệ.');
  }
  return { ...task, revision: revision + 1, history: [...task.history, { at: timestamp, actor: user.name, by: actor, event, detail: detail.slice(0, 2400) }] };
}

// Giu dong bo voi tdcvPublic trong firestore.rules.
export function publish(task) {
  return { id: task.id, title: task.title, ownerId: task.owner, partnerIds: task.partners, received: task.received, product: task.product, minutes: task.minutes, quantity: task.quantity, outputIssued: task.output?.issued || '', owner: task.ownerLabel, partners: task.partnerLabels, assigned: task.assigned,
    deadline: task.deadline, phase: task.phase, finished: task.finished, progress: progressOf(task), outputNumber: task.output?.number || '', outputTitle: task.output?.title || '' };
}
export function status(task, date) {
  if (task.phase === 'done') return completion(task).status;
  if (task.phase === 'submitted' || task.phase === 'cancelled') return phases[task.phase];
  if (!isOpen(task.phase)) return phases[task.phase] || task.phase;
  if (!task.deadline) return 'Thiếu hạn';
  if (task.deadline < date) return 'Quá hạn';
  if (task.deadline === date) return 'Đến hạn hôm nay';
  return task.deadline <= proposedDeadline(proposedDeadline(date, 480), 1440) ? 'Sắp đến hạn' : phases[task.phase];
}
export function filterTasks(tasks, query, date) {
  const q = (query.get('q') || '').trim().toLocaleLowerCase('vi');
  const from = query.get('from'), to = query.get('to'), person = query.get('person'), wanted = query.get('status');
  return tasks.map(task => ({ ...task, alert: status(task, date), assignee: task.ownerLabel || '' })).filter(t => {
    if (t.phase === 'cancelled' && wanted !== 'Đã hủy') return false;
    const selected = milestone(t, query.get('by'));
    return (!q || [t.id, t.title, t.assignee, t.reference, t.output?.number, t.output?.title, ...(t.partnerLabels || [])].some(value => value?.toLocaleLowerCase('vi').includes(q))) &&
      (!(from || to) || (selected && (!from || selected >= from) && (!to || selected <= to))) && (!person || t.owner === person || (t.partners || []).includes(person));
  }).sort((a, b) => (b.assigned || b.received).localeCompare(a.assigned || a.received) || b.id.localeCompare(a.id));
}
export function publicView(rows, q, date) {
  const term = q.trim().toLocaleLowerCase('vi');
  return rows.filter(t => !term || [t.id, t.title, t.owner, ...t.partners, t.outputNumber, t.outputTitle].some(v => String(v ?? '').toLocaleLowerCase('vi').includes(term)))
    .map(t => ({ ...t, partners: t.partners.join(', '), alert: status(t, date), completion: completion(t),
      output: t.outputNumber ? { number: t.outputNumber, title: t.outputTitle, issued: t.outputIssued } : null }))
    .sort((a, b) => b.assigned.localeCompare(a.assigned) || b.id.localeCompare(a.id));
}
export { isPending };
