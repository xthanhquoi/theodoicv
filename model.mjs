import { completion, phases, isOpen, matchProduct, proposedDeadline, milestone, progressOf } from './workflow.mjs';

export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
const must = (condition,message) => { if (!condition) throw new Error(message); };
function read(form,key,max=2000) {
  const value=String(form.get(key) ?? '').trim();
  must(value.length<=max,'Nội dung vượt giới hạn.');
  return value;
}
function day(form,key) {
  const value=read(form,key,10);
  if (!value) return '';
  must(/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value,'Ngày không hợp lệ.');
  return value;
}
export const manages = profile => profile?.active===true && ['leader','clerk','admin'].includes(profile.role);
export function applyAction({form, previous, user, people, catalog, id, timestamp=new Date().toISOString(), calendarDay=today()}) {
  const action=form.get('action');
  const actor=user.label;
  const revision=previous?.revision || 0;
  must(manages(user) && Number(form.get('revision'))===revision,'Nhiệm vụ đã thay đổi hoặc tài khoản không có quyền sửa.');
  let task, event, detail='';
  if (action==='intake') {
    must(['clerk','admin'].includes(user.role) && !previous && !form.get('id'),'Chỉ Văn thư được tiếp nhận.');
    const title=read(form,'title'), reference=read(form,'reference',300);
    const received=day(form,'received') || calendarDay, externalDue=day(form,'deadline');
    const quantity=Number(form.get('quantity'));
    must(title && reference && received<=calendarDay && (!externalDue || externalDue>=received),'Kiểm tra nội dung, căn cứ, ngày nhận và hạn văn bản.');
    must(Number.isInteger(quantity) && quantity>=1 && quantity<=1000,'Số lượng phải từ 1 đến 1.000.');
    const suggested=matchProduct(title,catalog.products);
    task={id,title,reference,received,externalDue,quantity,suggested:suggested?.code || '',product:'',minutes:null,
      proposed:suggested ? proposedDeadline(received,suggested.minutes*quantity) : '',owner:'',ownerLabel:'',partners:[],partnerLabels:[],
      assigned:'',deadline:externalDue,finished:'',phase:'intake',workflow:'registry',output:null,history:[]};
    event=user.role==='admin'?'Quản trị tiếp nhận':'Văn thư tiếp nhận';
  } else if (action==='assign') {
    must(['leader','admin'].includes(user.role) && previous && (previous.phase==='intake' || isOpen(previous.phase)),'Chỉ Trưởng ban được phân công việc đã tiếp nhận.');
    const owner=read(form,'owner',128), ownerLabel=people.find(p=>p.role!=='admin'&&p.name===owner)?.label;
    const partners=[...new Set(form.getAll('partners'))];
    const partnerLabels=partners.map(key=>people.find(p=>p.role!=='admin'&&p.name===key)?.label);
    const title=read(form,'title'), deadline=day(form,'deadline'), assigned=day(form,'assigned') || calendarDay;
    const product=read(form,'product',40), entry=catalog.products.find(p=>p.code===product);
    const quantity=Number(form.get('quantity'));
    must(title && ownerLabel && partners.length<=20 && !partners.includes(owner) && partnerLabels.every(Boolean),'Chọn chủ trì và phối hợp hợp lệ.');
    must(assigned>=previous.received && deadline && (deadline>=assigned || deadline===previous.externalDue) &&
      (!previous.externalDue || deadline<=previous.externalDue),'Kiểm tra ngày giao và hạn văn bản đến.');
    must(!product || (entry && Number.isInteger(quantity) && quantity>=1 && quantity<=1000),'Kiểm tra mã sản phẩm và số lượng.');
    if (previous.phase!=='intake' && deadline!==previous.deadline) {
      detail=read(form,'reason');
      must(detail,'Nhập lý do thay đổi hạn.');
      detail=previous.deadline+' → '+deadline+' · '+detail;
    }
    task={...previous,title,owner,ownerLabel,partners,partnerLabels,assigned,deadline,product,
      reference:read(form,'reference',300),quantity:product ? quantity : 1,minutes:entry?.minutes ?? null,
      phase:previous.phase==='intake' ? 'assigned' : previous.phase};
    event=previous.phase==='intake' ? 'Giao việc' : 'Cập nhật phân công';
  } else if (action==='update-progress') {
    must(['clerk','admin'].includes(user.role) && previous && isOpen(previous.phase),'Chỉ Văn thư được cập nhật tiến độ.');
    const percent=read(form,'progress',2), note=read(form,'progressNote',1000);
    must(/^\d{1,2}$/.test(percent),'Nhập số nguyên từ 0 đến 99. Để ghi 100%, hãy ghi văn bản hoàn thành.');
    task={...previous,progress:Number(percent),phase:'active'};
    event=user.role==='admin'?'Quản trị cập nhật tiến độ':'Văn thư cập nhật tiến độ';
    detail=task.progress+'%'+(note ? ' · '+note : '');
  } else if (action==='file-output') {
    must(['clerk','admin'].includes(user.role) && previous && isOpen(previous.phase),'Chỉ Văn thư được ghi kết quả việc đã giao.');
    const finished=day(form,'completed'), issued=day(form,'issued');
    const number=read(form,'outputNumber',200), title=read(form,'outputTitle'), url=read(form,'evidence',1000);
    must(finished && finished>=previous.assigned && finished<=calendarDay,'Kiểm tra ngày hoàn thành.');
    must(number && title && issued && issued>=previous.received && issued<=calendarDay,'Kiểm tra số, trích yếu và ngày văn bản.');
    must(!url || /^https?:\/\/[^\s]+$/i.test(url),'Liên kết văn bản phải dùng HTTP hoặc HTTPS.');
    task={...previous,finished,phase:'done',output:{number,title,issued,url,by:actor}};
    event=user.role==='admin'?'Quản trị ghi văn bản đầu ra':'Văn thư ghi văn bản đầu ra';
    detail=number+' · '+title;
  } else {
    throw new Error('Thao tác không hợp lệ.');
  }
  return {...task, revision:revision+1, history:[...task.history,{at:timestamp,actor:user.name,by:actor,event,detail}]};
}

// Keep this whitelist in sync with rules-cong-viec.txt.
export function publish(task) {
  return {id:task.id,title:task.title,ownerId:task.owner,partnerIds:task.partners,received:task.received,product:task.product,minutes:task.minutes,quantity:task.quantity,outputIssued:task.output?.issued||'',owner:task.ownerLabel,partners:task.partnerLabels,assigned:task.assigned,
    deadline:task.deadline,phase:task.phase,finished:task.finished,progress:progressOf(task),outputNumber:task.output?.number || '',outputTitle:task.output?.title || ''};
}
export function status(task,date) {
  if (task.phase==='done') return completion(task).status;
  if (!isOpen(task.phase)) return phases[task.phase];
  if (!task.deadline) return 'Thiếu hạn';
  if (task.deadline<date) return 'Quá hạn';
  if (task.deadline===date) return 'Đến hạn hôm nay';
  return task.deadline<=proposedDeadline(proposedDeadline(date,480),1440) ? 'Sắp đến hạn' : phases[task.phase];
}
export function filterTasks(tasks,query,date) {
  const q=(query.get('q') || '').trim().toLocaleLowerCase('vi');
  const from=query.get('from'), to=query.get('to'), person=query.get('person');
  return tasks.map(task=>({...task,alert:status(task,date),assignee:task.ownerLabel || ''})).filter(t=>{
    const selected=milestone(t,query.get('by'));
    return (!q || [t.id,t.title,t.assignee,t.reference,t.output?.number,t.output?.title].some(value=>value?.toLocaleLowerCase('vi').includes(q))) &&
      (!(from || to) || (selected && (!from || selected>=from) && (!to || selected<=to))) && (!person || t.owner===person);
  }).sort((a,b)=>(b.assigned || b.received).localeCompare(a.assigned || a.received) || b.id.localeCompare(a.id));
}
export function publicView(rows,q,date) {
  const term=q.trim().toLocaleLowerCase('vi');
  return rows.filter(t=>!term || [t.id,t.title,t.owner,...t.partners,t.outputNumber,t.outputTitle].some(v=>v.toLocaleLowerCase('vi').includes(term)))
    .map(t=>({...t,partners:t.partners.join(', '),alert:status(t,date),completion:completion(t),
      output:t.outputNumber ? {number:t.outputNumber,title:t.outputTitle}:null}))
    .sort((a,b)=>b.assigned.localeCompare(a.assigned) || b.id.localeCompare(a.id));
}
