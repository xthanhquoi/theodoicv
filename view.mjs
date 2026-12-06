import { phases, isOpen, proposedDeadline, completion, completionLabels, progressOf } from './workflow.mjs';
import { icon, sticker } from './icons.mjs';
const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const attr = (key, value) => value ? ' ' + key : '';
const option = (v, label, selected) => `<option value="${e(v)}"${attr('selected',v===selected)}>${e(label)}</option>`;
const input = (label, name, value, type='text', required=false) => `<label>${label}<input name="${name}" type="${type}" value="${e(value)}"${attr('required',required)}></label>`;
const area = (label, name, value, required=false) => `<label>${label}<textarea name="${name}" rows="3"${attr('required',required)}>${e(value)}</textarea></label>`;
const select = (label, name, options) => `<label>${label}<select name="${name}">${options}</select></label>`;
const hidden = (name,value) => `<input type="hidden" name="${name}" value="${e(value)}">`;
const button = (label, style='', symbol) => `<button class="${style}">${icon(symbol)}${label}</button>`;
const link = (href, label, style='', symbol, current) => `<a class="${style}" href="${e(href)}"${current ? ' aria-current="page"' : ''}>${icon(symbol)}${e(label)}</a>`;
const stamp = date => date ? e(date.slice(0,10).split('-').reverse().join('/')) : '—';
const dayTime = date => new Intl.DateTimeFormat('vi-VN',{dateStyle:'short', timeStyle:'short', timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(date));
const filters = ['Chờ giao việc','Đã giao','Đang thực hiện','Trả bổ sung','Sắp đến hạn','Đến hạn hôm nay','Quá hạn','Chờ duyệt','Chờ ghi văn bản','Cần rà soát','Thiếu hạn',...Object.values(completionLabels)];
const brand = '<img class="flag" src="/co-dang.png" alt="Cờ Đảng"><span>Ban Xây dựng Đảng<small>ĐẢNG ỦY XÃ THẠNH QUỚI</small></span>';
const tone = status => ['Quá hạn',completionLabels.late].includes(status) ? 'red' : ['Cần rà soát','Thiếu hạn','Sắp đến hạn','Đến hạn hôm nay',completionLabels.unknown].includes(status) ? 'amber' : [completionLabels.onTime,completionLabels.early,'Đã hoàn thành'].includes(status) ? 'green' : 'blue';
const badge = status => {
  const color=tone(status);
  const symbol=status===completionLabels.early ? 'spark' : {green:'check',red:'alert',amber:'clock',blue:'list'}[color];
  return `<span class="badge ${color}">${icon(symbol)}${e(status)}</span>`;
};
const elapsed = result => result?.days == null ? '—' : result.days === 0 ? 'Trong ngày' : result.days+' ngày';
const variance = result => result?.difference == null ? '' : result.difference < 0 ? 'Sớm '+(-result.difference)+' ngày' : result.difference > 0 ? 'Muộn '+result.difference+' ngày' : 'Đúng hạn';
const statusCell = (status,result) => badge(status)+(result?.difference ? '<br><small>'+e(variance(result))+'</small>' : '');
const progressCell = task => {
  const value=progressOf(task);
  return value===null ? '—' : `<span class="task-progress"><progress value="${value}" max="100" aria-label="Tiến độ ${value}%">${value}%</progress><strong>${value}%</strong></span>`;
};
const title = (hint, heading, action='') => `<div class="title"><div><div class="eyebrow">${hint}</div><h1>${heading}</h1></div>${action}</div>`;
const empty = (text, symbol='inbox') => `<div class="empty">${sticker(symbol)}<p>${text}</p></div>`;
const table = (head, rows) => `<div class="table-wrap"><table><thead><tr>${head.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const boardStages = [
  ['Chờ giao việc','inbox','blue',t=>t.phase==='intake'],
  ['Đang thực hiện','list','purple',t=>!['intake','done','filing','submitted'].includes(t.phase) && t.alert!=='Quá hạn'],
  ['Quá hạn','alert','red',t=>t.alert==='Quá hạn'],
  ['Chờ ghi kết quả','file','amber',t=>['filing','submitted'].includes(t.phase)],
  ['Đã hoàn thành','check','green',t=>t.phase==='done'],
];
function viewControl(isBoard,href) {
  return `<nav class="view-control" aria-label="Bố cục nhiệm vụ">${link(href('list'),'Danh sách','quick-filter'+(!isBoard?' is-active':''),'list',!isBoard)}
    ${link(href('board'),'Theo giai đoạn','quick-filter'+(isBoard?' is-active':''),'grid',isBoard)}</nav>`;
}
function progressBoard(rows, managed) {
  const stages=boardStages.filter(([label])=>managed || label!=='Chờ giao việc');
  return `<div class="stage-board" aria-label="Nhiệm vụ theo giai đoạn">${stages.map(([label,symbol,color,select])=>{
    const tasks=rows.filter(select);
    return `<section class="stage-column ${color}"><h3>${icon(symbol)}${label}<span>${tasks.length}</span></h3>
    ${tasks.length ? `<ol>${tasks.map(t=>{
      const result=managed ? completion(t) : t.completion;
      const owner=managed ? t.assignee : t.owner;
      return `<li><span class="stage-code">${e(t.id)}</span>
      ${managed ? link('/task?id='+encodeURIComponent(t.id),t.title,'stage-title') : '<strong class="stage-title">'+e(t.title)+'</strong>'}
      <div class="stage-meta">${icon('user')}${e(owner || 'Chưa phân công')}</div>
      ${!managed && t.partners ? `<div class="stage-meta">${icon('layers')}Phối hợp: ${e(t.partners)}</div>` : ''}
      ${t.deadline ? `<div class="stage-meta">${icon('calendar')}Hạn: ${stamp(t.deadline)}</div>` : ''}
      ${statusCell(t.alert,result)}${progressOf(t)!==null ? progressCell(t) : ''}${result ? `<div class="stage-meta">Xong ${stamp(t.finished)} · ${e(elapsed(result))}</div>` : ''}
      ${t.output ? `<div class="stage-meta">${icon('file')}${e(t.output.number)} · ${e(t.output.title)}</div>` : ''}</li>`;
    }).join('')}</ol>` : '<p class="stage-empty">Chưa có nhiệm vụ</p>'}</section>`;
  }).join('')}</div>`;
}
function cockpit(rows,today,internal){
 const done=rows.filter(t=>t.phase==='done').length,open=rows.filter(t=>t.phase!=='done'),late=open.filter(t=>t.deadline&&t.deadline<today),pct=rows.length?Math.round(100*done/rows.length):0;
 const days=Array.from({length:7},(_,i)=>new Date(Date.parse(today)+i*86400000).toISOString().slice(0,10));
 const groups=days.map(d=>open.filter(t=>t.deadline===d)),max=Math.max(1,...groups.map(a=>a.length));
 const item=t=>'<li>'+(internal?link('/task?id='+encodeURIComponent(t.id),t.title):e(t.title))+'<small>'+e(t.assignee||t.owner||'Chờ phân công')+' · '+stamp(t.deadline)+'</small></li>';
 const stats=[['Đã xong',done,'check'],['Còn lại',open.length,'list'],['Quá hạn',late.length,'alert']];
 return '<section class="flight" aria-label="Tiến độ trong bộ lọc"><div class="gauge"><div class="dial"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" stroke="#ffffff28" stroke-width="9" fill="none"/><circle class="sweep" cx="60" cy="60" r="50" stroke="#6ee7c1" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="'+pct+' 100" transform="rotate(-90 60 60)" fill="none"/></svg><b>'+(rows.length?pct+'%':'—')+'</b></div><div><small>TIẾN ĐỘ HOÀN THÀNH</small><h2>'+rows.length+' nhiệm vụ</h2><span>Trong bộ lọc hiện tại</span></div><div class="totals">'+stats.map(([k,n,i])=>'<div>'+icon(i)+' <b>'+n+'</b><small>'+k+'</small></div>').join('')+'</div></div><div class="agenda"><h2>'+icon('calendar')+' Hạn xử lý trong 7 ngày tới</h2><small>Chọn ngày để xem các việc chưa hoàn thành</small><div class="weekline">'+days.map((d,i)=>'<details name="dueDay"><summary aria-label="'+stamp(d)+' · '+groups[i].length+' việc"><span>'+(i?['CN','T2','T3','T4','T5','T6','T7'][new Date(d).getUTCDay()]:'Hôm nay')+'</span><b>'+d.slice(8)+'/'+d.slice(5,7)+'</b><progress value="'+groups[i].length+'" max="'+max+'"></progress><strong>'+groups[i].length+'</strong></summary><div class="dayList"><b>Hạn '+stamp(d)+'</b>'+(groups[i].length?'<ul>'+groups[i].map(item).join('')+'</ul>':' · Không có việc đến hạn')+'</div></details>').join('')+'</div>'+(late.length?'<details class="lateList"><summary>'+late.length+' việc đã quá hạn · Xem chi tiết</summary><ul>'+late.map(item).join('')+'</ul></details>':'')+'</div></section>';
}
function focusPanel(rows, href) {
  const priority=['Quá hạn','Đến hạn hôm nay','Sắp đến hạn'];
  const urgent=rows.filter(t=>priority.includes(t.alert))
    .sort((a,b)=>priority.indexOf(a.alert)-priority.indexOf(b.alert) || a.deadline.localeCompare(b.deadline));
  const intake=rows.filter(t=>t.phase==='intake').sort((a,b)=>a.received.localeCompare(b.received));
  return `<div class="focus-grid">${[
    ['Việc cần chú ý',urgent,'alert','amber','Trong phạm vi đang xem, chưa có việc đến hạn hoặc quá hạn.'],
    ['Hàng chờ phân công',intake,'inbox','blue','Chưa có hồ sơ chờ phân công.'],
  ].map(([name,items,symbol,color,message])=>`<section class="panel focus-panel"><div class="focus-heading">${sticker(symbol,color)}<h2>${name}</h2><b>${items.length}</b></div>
    ${items.length ? `<ul>${items.slice(0,3).map(t=>`<li><div>${link('/task?id='+encodeURIComponent(t.id),t.title,'stage-title')}<small>${e(t.assignee || 'Tiếp nhận '+stamp(t.received))}</small></div>
      ${badge(t.alert)}${t.deadline ? `<time datetime="${e(t.deadline)}">${stamp(t.deadline)}</time>` : ''}</li>`).join('')}</ul>` : `<p class="focus-empty">${e(message)}</p>`}
    ${items.length>3 ? link(href(symbol==='alert'?'board':'list',symbol==='inbox'?'Chờ giao việc':null),'Xem bảng công việc','focus-more') : ''}</section>`).join('')}</div>`;
}
function home(c) {
  const all = c.tasks;
  const scope=c.scope || all;
  const query = new URLSearchParams(c.query);
  query.delete('page');
  const isBoard=query.get('view')==='board';
  const layoutLink=(mode,status=query.get('status'))=>{
    const choice=new URLSearchParams(query);
    if(mode==='board') choice.set('view',mode); else choice.delete('view');
    if(status) choice.set('status',status); else choice.delete('status');
    return '/?'+choice;
  };
  const pageSize = 30;
  const max = Math.max(1, Math.ceil(all.length/pageSize));
  const page = Math.min(max, Math.max(1, Number.parseInt(c.query.get('page') || '1',10) || 1));
  const cards = [['Chờ giao việc','Chờ giao việc','blue','inbox'],['Sắp đến hạn','Sắp đến hạn','amber','clock'],['Đến hạn hôm nay','Đến hạn hôm nay','purple','calendar'],['Quá hạn','Quá hạn','red','alert'],['Đúng hạn','Hoàn thành đúng hạn','green','check']];
  const cardLink = status => {
    const choice = new URLSearchParams(query);
    if (status && choice.get('status') !== status) choice.set('status',status); else choice.delete('status');
    return '/?' + choice;
  };
  const pageLink = n => '/?' + new URLSearchParams([...query,['page',String(n)]]);
  const moves = (c.canIntake ? link('/task?mode=intake','Tiếp nhận nhiệm vụ','button primary','inbox') : '') +
    (c.canAssign ? link('/?status='+encodeURIComponent('Chờ giao việc'),'Mở hàng chờ giao việc','button','list') : '');
  const completed = scope.filter(t=>t.phase==='done').length;
  const pending = scope.filter(t=>['intake','submitted','filing'].includes(t.phase)).length;
  const active = scope.filter(t=>isOpen(t.phase)).length;
  const ratio = scope.length ? Math.round(completed*100/scope.length) : 0;
  return `<section class="hero">${title('ĐIỀU HÀNH NỘI BỘ', c.admin ? 'Theo dõi công việc' : 'Việc của tôi', '<div class="actions">'+moves+'</div>')}
    <div class="hero-meta"><span>${e(c.role)}</span><span>${icon('calendar')}${stamp(c.today)}</span></div></section>` +
    `<div class="cards">${cards.map(([label,status,color,symbol])=>`<a href="${e(cardLink(status))}" class="card ${color}"${query.get('status')===status?' aria-current="true"':''}><div class="metric-top">${sticker(symbol,color)}<strong>${c.counts[status] || 0}</strong></div><span>${label}</span></a>`).join('')}</div>
    ${cockpit(all,c.today,true)}${focusPanel(scope,layoutLink)}
    <section class="panel"><div class="panel-head"><div><h2>${isBoard?'Bảng tiến độ nhiệm vụ':'Danh sách nhiệm vụ'}</h2><span class="muted">${all.length} nhiệm vụ trong phạm vi đang xem</span></div><div class="list-actions">${viewControl(isBoard,layoutLink)}${link('/bao-cao?'+query,'Lập báo cáo','button','download')}</div></div>
    <form class="filters" method="get" action="/">
    ${isBoard ? hidden('view','board') : ''}
    ${input('Tìm công việc','q',query.get('q'))}
    ${select('Trạng thái','status',option('','Tất cả',query.get('status'))+filters.map(v=>option(v,v,query.get('status'))).join(''))}
    ${c.admin ? select('Chủ trì','person',option('','Tất cả',query.get('person'))+c.users.map(u=>option(u.name,u.label,query.get('person'))).join('')) : ''}
    ${select('Mốc báo cáo','by',[['received','Ngày tiếp nhận'],['assigned','Ngày giao'],['deadline','Hạn nộp'],['finished','Ngày hoàn thành']].map(([k,v])=>option(k,v,query.get('by') || 'received')).join(''))}
    ${input('Từ ngày','from',query.get('from'),'date')}${input('Đến ngày','to',query.get('to'),'date')}
    ${button('Lọc','primary','search')}${link('/','Xóa lọc','button')}</form>
    ${isBoard ? progressBoard(all,true) : all.length ? table(['Nhiệm vụ','Chủ trì','Hạn nộp','Trạng thái','Tiến độ','Ngày hoàn thành','Thời gian thực tế'],all.slice((page-1)*pageSize,page*pageSize).map(t=>[
      `<small>${e(t.id)}</small>${link('/task?id='+t.id,t.title,'task-title')}`,
      e(t.assignee || '—'),stamp(t.deadline),statusCell(t.alert,completion(t)),progressCell(t),stamp(t.phase==='done' ? t.finished : ''),elapsed(completion(t)),
    ])) : empty('Không có nhiệm vụ trong phạm vi bộ lọc.')}
    ${!isBoard ? `<div class="pagination">${page>1 ? link(pageLink(page-1),'Trang trước','button') : ''}<span>Trang ${page} / ${max}</span>${page<max ? link(pageLink(page+1),'Trang sau','button') : ''}</div>` : ''}</section>`;
}
function transaction(c, action, content, label, className='primary') {
  return `<form method="post" action="/task" class="stack">${hidden('csrf',c.csrf)}${hidden('action',action)}${hidden('id',c.task?.id || '')}${hidden('revision',c.task?.revision || 0)}${content}<div>${button(label,className)}</div></form>`;
}
const panelIcons = {'Tiến độ':'clock','Ghi văn bản đầu ra':'file','Lịch sử xử lý':'history','Thông tin văn bản đến':'inbox','Thông tin nhiệm vụ':'list','Duyệt kết quả':'check','Phân công và hạn nộp':'list','Cập nhật tiến độ':'clock','Nộp kết quả':'file'};
const panel = (heading, contents) => `<section class="panel inset"><h2>${icon(panelIcons[heading])}${heading}</h2>${contents}</section>`;
function task(c) {
  const t = c.task;
  const submitting = c.draft;
  const value = (form,key,fallback) => submitting?.get('action') === form ? submitting.get(key) : fallback;
  const intake = !t && (c.query?.get('mode') === 'intake' || submitting?.get('action') === 'intake' || !c.canAssign);
  if (intake && c.canIntake) return title('VĂN THƯ','Tiếp nhận nhiệm vụ',link('/','Về danh sách','button'))+
    panel('Thông tin văn bản đến','<p class="muted">Nội dung nhiệm vụ sẽ hiện trên bảng phân công sau khi Trưởng ban giao việc. Chỉ nhập trích yếu được phép chia sẻ.</p>'+transaction(c,'intake',
      input('Số, ký hiệu hoặc căn cứ giao việc','reference',value('intake','reference'), 'text', true)+
      area('Nội dung nhiệm vụ hoặc sản phẩm cần bàn giao','title',value('intake','title'),true)+
      `<div class="pair">${input('Ngày tiếp nhận','received',value('intake','received',c.today),'date',true)}${input('Hạn ghi tại văn bản, nếu có','deadline',value('intake','deadline'),'date')}</div>`+
      input('Số lượng sản phẩm','quantity',value('intake','quantity',1),'number',true),
      'Tiếp nhận và đối chiếu danh mục'));
  const lifecycle = t && (t.phase === 'intake' || isOpen(t.phase));
  const account = id => c.users.find(u=>u.name===id)?.label || id;
  let sections = '';
  if (t) {
    const result = completion(t);
    const p = c.catalog.products.find(p=>p.code===t.product);
    const suggested = c.catalog.products.find(p=>p.code===t.suggested);
    sections += panel('Thông tin nhiệm vụ', `<dl>
      <dt>Trạng thái</dt><dd>${badge(result?.status || phases[t.phase])}</dd>
      <dt>Tiến độ</dt><dd>${progressCell(t)}</dd>
      <dt>Chủ trì</dt><dd>${e(t.owner ? account(t.owner) : t.legacyOwner || '—')}</dd>
      <dt>Phối hợp</dt><dd>${e(t.partners.map(account).join(', ') || t.legacyPartners || '—')}</dd>
      <dt>Ngày giao</dt><dd>${stamp(t.assigned)}</dd><dt>Hạn nộp</dt><dd>${stamp(t.deadline)}</dd>
      <dt>Văn bản giao việc</dt><dd>${e(t.reference || '—')}</dd>
      ${t.received ? `<dt>Ngày tiếp nhận</dt><dd>${stamp(t.received)}</dd><dt>Hạn văn bản đến</dt><dd>${stamp(t.externalDue)}</dd>` : ''}
      ${t.phase === 'intake' ? `<dt>Đối chiếu tự động</dt><dd>${suggested ? e(suggested.code+' · '+suggested.title+' · '+suggested.minutes*t.quantity+' phút') : 'Chờ đối chiếu thủ công'}</dd><dt>Hạn dự kiến</dt><dd>${stamp(t.proposed)}</dd>` : ''}
      <dt>Sản phẩm</dt><dd>${e(p ? p.code+' · '+p.title : 'Chưa gắn mã')}</dd>
      <dt>Phút kế hoạch</dt><dd>${t.minutes != null ? e(t.minutes*t.quantity) : '—'}</dd>
      <dt>Phút thực tế</dt><dd>${e(t.actual ?? '—')}</dd>
      <dt>Ngày hoàn thành</dt><dd>${stamp(t.phase==='done' ? t.finished : '')}</dd>
      ${result ? `<dt>Thời gian thực tế</dt><dd>${e(elapsed(result))}</dd><dt>So với hạn giao</dt><dd>${e(variance(result) || '—')}</dd>` : ''}
      ${t.output ? `<dt>Văn bản đầu ra</dt><dd><strong>${e(t.output.number)}</strong> · ${stamp(t.output.issued)}<br>${e(t.output.title)}${t.output.url ? '<br>'+link(t.output.url,'Mở văn bản') : ''}</dd>` : ''}</dl>`);
  }
  if (c.canAssign && lifecycle) {
    const current = (key,fallback=t?.[key]) => value('assign',key,fallback);
    const suggestion = t?.phase === 'intake' && c.catalog.products.find(p=>p.code===t.suggested);
    const suggestedDue = suggestion ? proposedDeadline(c.today,suggestion.minutes*t.quantity) : '';
    const partners = submitting?.get('action') === 'assign' ? submitting.getAll('partners') : t?.partners ?? [];
    const contents = area('Nội dung công việc','title',current('title'),true) +
      input('Văn bản hoặc nguồn giao','reference',current('reference')) +
      `<div class="pair">${input('Ngày giao','assigned',current('assigned',t?.assigned || c.today),'date')}${input('Hạn nộp','deadline',current('deadline',t?.deadline || suggestedDue),'date')}</div>` +
      select('Người chủ trì','owner',option('','Chọn tài khoản',current('owner'))+c.users.filter(u=>u.role!=='admin'&&u.active!==false&&u.active!==0).map(u=>option(u.name,u.label,current('owner'))).join('')) +
      `<fieldset><legend>Người phối hợp</legend><div class="checklist">${c.users.filter(u=>u.role!=='admin'&&u.active!==false&&u.active!==0).map(u=>`<label><input name="partners" value="${e(u.name)}" type="checkbox"${attr('checked',partners.includes(u.name))}>${e(u.label)}</label>`).join('')}</div></fieldset>` +
      select('Sản phẩm theo phụ lục 342','product',option('','Chưa gắn mã sản phẩm',current('product',t?.product || t?.suggested))+c.catalog.products.map(p=>option(p.code,p.code+' · '+p.title+' · '+p.minutes+' phút',current('product',t?.product || t?.suggested))).join('')) +
      input('Số lượng sản phẩm','quantity',current('quantity') ?? 1,'number') +
      (t && t.phase !== 'intake' ? input('Lý do đổi hạn, nếu đổi','reason',current('reason')) : '');
    sections += panel(t ? 'Phân công và hạn nộp' : 'Thông tin giao việc',transaction(c,'assign',contents,t && t.phase !== 'intake' ? 'Lưu phân công' : 'Giao việc'));
  }
  if (t?.workflow === 'registry' && c.canIntake && (isOpen(t.phase) || ['submitted','filing'].includes(t.phase))) {
    if (isOpen(t.phase)) {
      sections += panel('Cập nhật tiến độ',transaction(c,'update-progress',
        input('Tiến độ thực hiện (0–99%)','progress',value('update-progress','progress',t.progress ?? ''),'number',true)+
        area('Ghi chú nội bộ hoặc vướng mắc','progressNote',value('update-progress','progressNote','')),'Lưu tiến độ'));
    }
    const f=key=>value('file-output',key,['issued','completed'].includes(key) ? c.today : '');
    sections += panel('Ghi văn bản đầu ra',transaction(c,'file-output',input('Số, ký hiệu văn bản','outputNumber',f('outputNumber'),'text',true)+
      area('Trích yếu văn bản','outputTitle',f('outputTitle'),true)+`<div class="pair">${input('Ngày hoàn thành','completed',f('completed'),'date',true)}${input('Ngày ban hành','issued',f('issued'),'date',true)}</div>`+
      input('Liên kết văn bản','evidence',f('evidence'),'url'),'Ghi văn bản và hoàn thành'));
  }
  if (t) sections += panel('Lịch sử xử lý',t.history.length ? `<ol class="timeline">${[...t.history].reverse().map(h=>`<li><strong>${e(h.event)}</strong><small>${e(dayTime(h.at))} · ${e(h.by)}</small>${h.detail ? '<p>'+e(h.detail)+'</p>' : ''}</li>`).join('')}</ol>` : empty('Chưa có thao tác trên website.'));
  return title(t ? e(t.id) : 'PHÂN CÔNG NHIỆM VỤ',t ? e(t.title) : 'Giao việc',link('/','Về danh sách','button')) + `<div class="details">${sections}</div>`;
}
function catalog(c) {
  const q = (c.query.get('q') || '').trim().toLocaleLowerCase('vi');
  const products = c.catalog.products.filter(p=>[p.code,p.title,p.group].some(s=>s.toLocaleLowerCase('vi').includes(q)));
  const supplements = c.catalog.supplements.filter(p=>[p.code,p.title].some(s=>s.toLocaleLowerCase('vi').includes(q)));
  return title('QUYẾT ĐỊNH 342-QĐ/ĐU','Danh mục sản phẩm')+
    `<form class="filters panel inset" action="/catalog">${input('Tìm theo mã, tên hoặc nhóm','q',q)}${button('Tìm','primary')}</form>`+
    panel('Thời gian tham chiếu · '+products.length+' sản phẩm',
      table(['Mã','Sản phẩm','Nhóm áp dụng','Phút/SP','Căn cứ'],products.map(p=>[e(p.code),e(p.title),e(p.group),e(p.minutes),e(p.basis)])))+
    panel('Giờ bổ sung · '+supplements.length+' nhóm',table(['Mã','Nội dung','Đơn vị','Mức tham chiếu','Điều kiện'],supplements.map(p=>[e(p.code),e(p.title),e(p.unit),e(p.range),e(p.condition)])));
}
function publicBoard(c) {
  const q=c.query.get('q');
  const status=c.query.get('status') || '';
  const period=c.period;
  const scoped=period.kind!=='all';
  const isBoard=c.query.get('view')==='board';
  const boardLink=(kind,date,filter=status,term=q,mode=isBoard?'board':'list')=>{
    const params=new URLSearchParams();
    if(kind!=='all') { params.set('period',kind); params.set('date',date); }
    if(term) params.set('q',term);
    if(filter) params.set('status',filter);
    if(mode==='board') params.set('view','board');
    const search=params.toString();
    return '/cong-khai'+(search ? '?'+search : '');
  };
  const periods=[['all','Tất cả'],['week','Tuần'],['month','Tháng'],['year','Năm']];
  const periodLinks=periods.map(([kind,label])=>link(boardLink(kind,period.date),label,'quick-filter'+(period.kind===kind?' is-active':''),null,period.kind===kind)).join('');
  const navigator=scoped ? `<div class="period-nav">${link(boardLink(period.kind,period.previous),'Kỳ trước','button')}<strong>${stamp(period.from)} – ${stamp(period.to)}</strong>${link(boardLink(period.kind,period.next),'Kỳ sau','button')}${link(boardLink(period.kind,c.today),'Kỳ hiện tại','button')}</div>` : '';
  const quick=[['','Tất cả','layers'],['Sắp đến hạn','Sắp đến hạn','clock'],['Đến hạn hôm nay','Đến hạn hôm nay','calendar'],['Quá hạn','Quá hạn','alert'],[completionLabels.early,completionLabels.early,'spark'],[completionLabels.onTime,'Đúng hạn','check'],[completionLabels.late,'Trễ hạn','alert']];
  const statusLinks=quick.map(([key,label,symbol])=>{
    const selected=key===status;
    return `<a class="quick-filter ${selected?'is-active':''}" href="${e(boardLink(period.kind,period.date,key))}"${selected?' aria-current="true"':''}>${icon(symbol)}${label}<small>${key ? c.counts[key] || 0 : c.total}</small></a>`;
  }).join('');
  return `<section class="hero">${title('BAN XÂY DỰNG ĐẢNG','Bảng phân công nhiệm vụ')}<div class="hero-meta"><span>${icon('calendar')}${stamp(c.today)}</span></div></section>
    ${cockpit(c.tasks,c.today,false)}<section class="panel"><div class="panel-head"><div><h2>Nhiệm vụ đã giao</h2><span class="muted">${c.tasks.length} nhiệm vụ</span></div>${viewControl(isBoard,mode=>boardLink(period.kind,period.date,status,q,mode))}</div>
    <div class="period-bar"><nav aria-label="Kỳ theo ngày giao">${periodLinks}</nav>${navigator}</div>
    <div class="quick-filters" aria-label="Lọc nhanh theo trạng thái">${statusLinks}</div>
    <form class="filters" action="/cong-khai">${isBoard ? hidden('view','board') : ''}${status ? hidden('status',status) : ''}${scoped ? hidden('period',period.kind) : ''}${input('Tìm nhiệm vụ, người thực hiện hoặc sản phẩm','q',q)}${scoped ? input('Chọn ngày trong kỳ','date',period.date,'date',true) : ''}${button(scoped?'Áp dụng':'Tìm','primary','search')}${q || status ? link(boardLink(period.kind,period.date,'',''),'Xóa bộ lọc','button') : ''}</form>
    ${isBoard ? progressBoard(c.tasks,false) : c.tasks.length ? table(['Nhiệm vụ','Chủ trì','Phối hợp','Ngày giao','Hạn nộp','Trạng thái','Tiến độ','Hoàn thành','Thời gian thực tế','Sản phẩm đầu ra'],c.tasks.map(t=>[
      '<small>'+e(t.id)+'</small><strong class="task-title">'+e(t.title)+'</strong>',e(t.owner),e(t.partners || '—'),
      stamp(t.assigned),stamp(t.deadline),statusCell(t.alert,t.completion),progressCell(t),stamp(t.finished),elapsed(t.completion),t.output ? e(t.output.number)+'<br>'+e(t.output.title) : '—'
    ])) : empty(q || status ? 'Không tìm thấy nhiệm vụ phù hợp.' : scoped ? 'Chưa có nhiệm vụ đã giao trong kỳ này.' : 'Chưa có nhiệm vụ đã giao.', q || status ? 'search' : 'list')}</section>`;
}
function workload(tasks,query) {
  const people=new Map();
  for (const task of tasks) {
    if (!task.owner) continue;
    const row=people.get(task.owner) || {owner:task.assignee,total:0,open:0,late:0,done:0,minutes:0};
    row.total++;
    if (task.phase==='done') row.done++;
    else row.open++;
    if (task.alert==='Quá hạn') row.late++;
    if (task.minutes != null) row.minutes+=task.minutes*task.quantity;
    people.set(task.owner,row);
  }
  if (!people.size) return '';
  const number=new Intl.NumberFormat('vi-VN');
  return panel('Khối lượng theo người chủ trì',table(['Chủ trì','Tổng việc','Chưa hoàn thành','Đang quá hạn','Đã hoàn thành','Phút tham chiếu'],
    [...people].sort(([,a],[,b])=>b.total-a.total || a.owner.localeCompare(b.owner,'vi')).map(([id,row])=>{
      const filter=new URLSearchParams(query);
      filter.set('person',id);
      return [link('/bao-cao?'+filter,row.owner),row.total,row.open,row.late,row.done,number.format(row.minutes)];
    })));
}
function report(c) {
  const query=new URLSearchParams(c.query);
  query.delete('page');
  const done=c.tasks.filter(t=>t.phase==='done');
  const metrics=[['Tổng số',c.tasks.length],['Đã hoàn thành',done.length],...Object.values(completionLabels).slice(0,3).map(label=>[label,done.filter(t=>t.alert===label).length])];
  const chart=done.length ? `<section class="panel inset report-chart"><h2>${icon('grid')} Kết quả theo hạn giao</h2>
    <div class="chart-bars">${metrics.slice(2).map(([label,count],i)=>{
      const percent=Math.round(count*100/done.length);
      return `<div class="chart-row ${['green','blue','red'][i]}"><strong>${e(label)}</strong><progress value="${count}" max="${done.length}" aria-label="${e(label)}: ${count} trên ${done.length}">${percent}%</progress><span>${count} · ${percent}%</span></div>`;
    }).join('')}</div></section>` : '';
  return title('THỐNG KÊ','Báo cáo công việc','<div class="actions">'+['docx','xlsx','csv'].map((ext,i)=>link('/report.'+ext+'?'+query,['Xuất Word','Xuất Excel','Xuất báo cáo CSV'][i],i===0?'button primary':'button','download')).join('')+'</div>')+
    '<div class="cards">'+metrics.map(([label,count],i)=>`<div class="card"><div class="metric-top">${sticker(['list','file','spark','check','alert'][i],['purple','blue','green','blue','red'][i])}<strong>${count}</strong></div><span>${label}</span></div>`).join('')+'</div>'+chart+workload(c.tasks,query)+
    `<section class="panel"><div class="panel-head"><h2>Biểu mẫu tổng hợp</h2></div><form class="filters" action="/bao-cao">
    ${input('Tìm nhiệm vụ','q',query.get('q'))}
    ${select('Mốc báo cáo','by',[['received','Ngày tiếp nhận'],['assigned','Ngày giao'],['deadline','Hạn nộp'],['finished','Ngày hoàn thành']].map(([k,v])=>option(k,v,query.get('by') || 'received')).join(''))}
    ${input('Từ ngày','from',query.get('from'),'date')}${input('Đến ngày','to',query.get('to'),'date')}
    ${select('Chủ trì','person',option('','Tất cả',query.get('person'))+c.users.map(u=>option(u.name,u.label,query.get('person'))).join(''))}
    ${select('Trạng thái','status',option('','Tất cả',query.get('status'))+filters.map(v=>option(v,v,query.get('status'))).join(''))}
    ${button('Tổng hợp','primary','search')}${link('/bao-cao','Xóa lọc','button')}</form>
    ${c.tasks.length ? table(['Nhiệm vụ','Chủ trì','Hạn nộp','Trạng thái','Tiến độ','Hoàn thành','Thời gian thực tế','Sản phẩm đầu ra'],c.tasks.map(t=>[
      link('/task?id='+t.id,t.title,'task-title'),e(t.assignee || '—'),stamp(t.deadline),statusCell(t.alert,completion(t)),progressCell(t),
      stamp(t.phase==='done' ? t.finished : ''),elapsed(completion(t)),t.output ? e(t.output.number)+'<br>'+e(t.output.title) : '—'
    ])) : empty('Chưa có nhiệm vụ trong phạm vi báo cáo.','file')}</section>`;
}
const rolesUI={staff:'Cán bộ',deputy:'Phó Trưởng ban',clerk:'Văn thư',leader:'Trưởng ban',admin:'Quản trị'};
function administration(c){
 const q=c.query,term=(q.get('q')||'').toLowerCase(),all=c.accounts,active=all.filter(a=>a.active);
 const form=a=>'<form method="post" action="/admin" class="identity">'+hidden('csrf',c.csrf)+hidden('mode',a?'edit':'create')+
 (a?hidden('name',a.name)+hidden('version',a.version||0):input(c.cloud?'Email mới hoặc UID Firebase đã có':'Tên đăng nhập','name','','text',true))+
 input('Họ và tên','label',a?.label,'text',true)+select('Quyền sử dụng','role',Object.entries(rolesUI).map(([k,v])=>option(k,v,a?.role)).join(''))+
 (a?select('Trạng thái','active',option('1','Hoạt động',a.active?'1':'0')+option('0','Khóa',a.active?'1':'0')):'')+
 (!c.cloud?'<label>'+(a?'Mật khẩu mới nếu cần đổi':'Mật khẩu ban đầu')+'<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="200" placeholder="Tối thiểu 12 ký tự" '+(a?'':'required')+'></label>':'')+
 button(a?'Lưu thay đổi':'Cấp tài khoản','primary','check')+'</form>';
 const log=[...c.events,...c.tasks.flatMap(t=>(t.history||[]).map(h=>({...h,id:t.id,target:t.title})))].filter(h=>(!q.get('actor')||h.actor===q.get('actor')||(!h.actor&&h.by===all.find(a=>a.name===q.get('actor'))?.label))&&(!q.get('from')||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(h.at))>=q.get('from'))&&(!q.get('to')||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(h.at))<=q.get('to'))&&[h.by,h.actor,h.target,h.event,h.detail,h.id].join(' ').toLowerCase().includes(term)).sort((a,b)=>b.at.localeCompare(a.at));
 return title('QUẢN TRỊ HỆ THỐNG','Tài khoản và nhật ký',link('/','Về công việc','button','list'))+
 '<div class="adminBand"><strong>'+active.length+' đang hoạt động</strong><span>'+(all.length-active.length)+' đã khóa</span><span>'+active.filter(a=>a.role==='admin').length+' quản trị viên</span></div>'+
 '<section class="panel"><h2>Cấp quyền truy cập</h2><p>Quản trị được xử lý toàn bộ quy trình và quản lý tài khoản. Văn thư tiếp nhận, cập nhật và ghi kết quả. Trưởng ban phân công. Cán bộ và Phó Trưởng ban xem bảng phân công.</p>'+
 (c.cloud?'<p>Email mới sẽ nhận thư đặt mật khẩu. Nếu đã dùng hệ thống nghị quyết, nhập UID hiện có. Khóa chỉ áp dụng cho ứng dụng này.</p>':'')+form(null)+'</section>'+
 '<section class="panel"><h2>Danh sách tài khoản</h2>'+all.map(a=>'<details class="personRow"><summary><b>'+e(a.label)+'</b> · '+e(rolesUI[a.role])+' · '+(a.active?'Hoạt động':'Đã khóa')+'<small>'+e(a.name)+'</small></summary>'+(a.name===c.user.name?'<p>Không thể tự khóa hoặc tự đổi quyền tại đây.</p>':form(a))+'</details>').join('')+'</section>'+
 (c.cloud?'<details class="panel"><summary>Chuyển dữ liệu từ bản offline</summary><form method="post" action="/migrate" class="stack"><label>Tệp dữ liệu riêng (.json)<input id="migration" type="file" accept=".json" required></label><div id="preview" class="stack"></div></form></details>':'')+
 '<section class="panel"><h2>Nhật ký cập nhật · '+log.length+'</h2><form action="/admin" class="identity">'+select('Người thao tác','actor',option('','Tất cả',q.get('actor'))+all.map(a=>option(a.name,a.label,q.get('actor'))).join(''))+input('Từ ngày','from',q.get('from'),'date')+input('Đến ngày','to',q.get('to'),'date')+input('Tìm trong lịch sử','q',term)+button('Lọc nhật ký','primary','search')+link('/admin','Xóa lọc','button')+'</form>'+
 (log.length?table(['Thời điểm','Tài khoản','Thao tác','Đối tượng','Chi tiết'],log.map(h=>[e(dayTime(h.at)),e(h.by)+'<small>'+e(h.actor)+'</small>',e(h.event),h.id?link('/task?id='+encodeURIComponent(h.id),h.id)+' '+e(h.target):e(h.target),e(h.detail)])):'<p>Không có cập nhật phù hợp.</p>')+'</section>';
}


export function render(c) {
  const error = c.error ? `<p role="alert" class="error">${e(c.error)}</p>` : '';
  const manage=c.admin || c.managed;
  const chrome = c.user || c.page==='public' ? `<header><div class="top"><a class="brand" href="/">${brand}</a>
    <nav aria-label="Điều hướng">${link('/cong-khai','Bảng phân công',c.page==='public'?'selected':'','grid',c.page==='public')}${manage ? link('/','Công việc',c.page==='home'?'selected':'','list',c.page==='home')+link('/bao-cao','Báo cáo',c.page==='report'?'selected':'','file',c.page==='report')+link('/catalog','Danh mục 342',c.page==='catalog'?'selected':'','book',c.page==='catalog') : ''}${c.user?.role==='admin'?link('/admin','Quản trị',c.page==='admin'?'selected':'','grid'):''}</nav>
    ${c.user ? `<form method="post" action="/logout" class="session">${hidden('csrf',c.csrf)}<span>${e(c.user.label)}<small>${e(c.role)}</small></span>${button('Đăng xuất','logout','logout')}</form>` : '<div class="session">'+link('/login','Đăng nhập','button','user')+'</div>'}</div></header>` : '';
  const body = c.page==='public' ? publicBoard(c) : c.user ? error+(c.page==='admin'?administration(c):c.page==='home'?home(c):c.page==='task'?task(c):c.page==='catalog'?catalog(c):c.page==='report'?report(c):'') :
    `<div class="signin"><div class="signin-brand"><img class="signin-art" src="/bo-cong-viec.svg" alt="" width="1060" height="830"><canvas class="art-pieces" aria-hidden="true"></canvas><div class="brand">${brand}</div><div class="signin-message"><div class="eyebrow">ĐIỀU HÀNH NỘI BỘ</div><h1>Theo dõi <br><em>công việc</em></h1></div><button type="button" class="motion-control" hidden aria-pressed="false"><span>Tạm dừng chuyển động</span></button></div><div class="signin-body"><div class="signin-form"><h2>Đăng nhập</h2><p class="muted">Sử dụng tài khoản nội bộ đã được cấp.</p>${error}
    <form class="stack" method="post" action="/login">${hidden('loginToken',c.loginToken)}<label>Tài khoản<span class="input-icon">${icon('user')}<input name="name" autocomplete="username" required></span></label><label>Mật khẩu<span class="input-icon">${icon('lock')}<input name="password" type="password" autocomplete="current-password" required></span></label>${button('Đăng nhập','primary')}</form><p>${link('/cong-khai','Xem bảng phân công')}</p></div></div></div>`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#3b1225"><title>Theo dõi công việc | Thạnh Quới</title><link rel="icon" href="/co-dang.png" type="image/png"><link rel="stylesheet" href="/style.css">${chrome?'':'<script type="module" src="/motion.mjs"></script>'}</head><body>${chrome}<main${chrome?'':' class="login"'}>${body}</main></body></html>`;
}
export const stylesheet = `
.signin-brand .signin-art,.signin-brand .art-pieces{inset:15% auto auto 25%;width:55%;height:55%;mask-image:radial-gradient(ellipse closest-side,#000 77%,transparent 126%);mask-composite:intersect;mask-image:linear-gradient(90deg,transparent,#000 11%,#000 89%,transparent),linear-gradient(transparent,#000 11%,#000 88%,transparent)}
@media(max-width:660px){.signin-brand .signin-art,.signin-brand .art-pieces{left:47%;top:23%}}

.pulse{display:flex;align-items:center;flex-wrap:wrap;gap:22px;background:radial-gradient(ellipse at top left,#344c75,#182d4a 60%,#162339);color:white;margin:22px 0;padding:24px;border-radius:20px;box-shadow:0 10px 24px #1624391a}.pulse h2{color:white;margin:7px 0}.pulse small{color:#ffda96;letter-spacing:.13em}.dial{position:relative;width:112px;display:grid;place-items:center}.dial b{position:absolute;font-size:25px}.dial svg{width:100%;height:auto}.segments{flex:1 1 290px;min-width:0}.segments a{display:grid;grid-template-columns:minmax(90px,1fr) 1fr 32px;gap:12px;align-items:center;color:white;padding:6px;border-radius:7px}.segments a:hover{background:#ffffff18}.segments progress{width:100%;accent-color:#71d8be}.segments b{text-align:right}
.adminBand{display:flex;flex-wrap:wrap;gap:18px;padding:24px;background:linear-gradient(115deg,#571228,#96213b 64%,#653145);color:white;border-radius:18px;margin:18px 0}.adminBand strong{color:#ffe29a}.identity{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));align-items:end;gap:14px;margin:20px 0}.personRow{border-bottom:1px solid #e1e6ef;padding:15px 6px}.personRow summary{cursor:pointer;color:#27364c}.personRow small,td small{display:block;color:#53627a;overflow-wrap:anywhere;margin-top:5px}.personRow[open]{background:#f8faff;padding:16px;border-radius:12px}header .top{flex-wrap:wrap}

:root{font-family:"Segoe UI",system-ui,sans-serif;color:#182741;background:#f4f6fa;line-height:1.5;--navy:#132745;--line:#d9e1ed;--muted:#546581;--accent:#195abd}*{box-sizing:border-box}
body{margin:0}main{max-width:1440px;margin:auto;padding:32px 34px 54px}header{background:var(--navy);color:#fff}.top{max-width:1440px;margin:auto;padding:14px 34px;display:flex;align-items:center;gap:40px}.brand{display:inline-flex;align-items:center;gap:10px;color:inherit;font-weight:750;white-space:nowrap}.brand b{display:grid;place-items:center;background:#2a66bf;color:white;border-radius:10px;width:42px;height:42px;font-size:16px}.brand small,.session small{display:block;color:inherit;opacity:.76}.brand small{font-size:11px;letter-spacing:.07em}.session small{font-size:13px}
a{color:#134d9c;text-decoration:none}a:hover{text-decoration:underline}nav{display:flex;gap:5px;flex-wrap:wrap}nav a{color:#dce8fc;padding:8px 12px;border-radius:7px;font-size:14px}nav a.selected{background:#294469;color:#fff}.session{margin-left:auto;display:flex;align-items:center;gap:14px;font-size:14px}.logout{background:transparent;color:white;border-color:#6980a1}
.title,.panel-head,.pagination{display:flex;align-items:center;justify-content:space-between;gap:16px}.title{margin-bottom:22px}.title h1{margin:4px 0 0;font-size:clamp(25px,4vw,36px);line-height:1.2;letter-spacing:-.025em}.eyebrow{font-size:13px;letter-spacing:.08em;color:#405c80;font-weight:750}.muted,small{color:var(--muted)}.panel{background:#fff;border:1px solid var(--line);border-radius:14px;margin-bottom:20px}.panel-head,.inset{padding:20px}.panel h2{margin:0 0 6px;font-size:20px}.cards{display:grid;grid-template-columns:repeat(5,1fr);gap:13px;margin-bottom:20px}.card{background:#fff;border:1px solid var(--line);border-top:3px solid currentColor;border-radius:12px;display:block;padding:13px 16px}.card span,.card strong{display:block}.card span{color:var(--muted);font-size:14px;font-weight:650}.card strong{font-size:30px}.navy{color:#1b385b}.red{color:#9f2631}.amber{color:#825000}.blue{color:#23569d}.purple{color:#634ba1}.green{color:#21694f}
button,.button{font:inherit;font-size:14px;font-weight:650;display:inline-flex;align-items:center;justify-content:center;border:1px solid #becce0;border-radius:8px;padding:8px 12px;color:#234162;background:#fff;cursor:pointer;white-space:nowrap}.primary{background:var(--accent);border-color:var(--accent);color:#fff}button:hover,.button:hover{filter:brightness(.94);text-decoration:none}.logout{background:transparent;color:#fff}
.filters{display:flex;align-items:end;flex-wrap:wrap;gap:10px;padding:0 20px 16px}.filters.inset{padding:20px}.filters label:first-child{flex:1 1 200px}label{display:grid;gap:5px;font-size:14px;font-weight:650}input,select,textarea{width:100%;min-width:0;padding:8px 10px;border:1px solid #aebed4;border-radius:7px;background:#fff;color:#182741;font:inherit;font-weight:400}select{max-width:100%;appearance:none;padding-right:28px;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14'%3E%3Cpath d='m3 5 4 4 4-4' fill='none' stroke='%23364f73' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 8px center}textarea{resize:vertical}
.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px;text-align:left}th,td{padding:11px 15px;vertical-align:top;border-bottom:1px solid #e7ecf4}th{background:#edf2f9;color:#3a5379;font-weight:700;white-space:nowrap}td:first-child{min-width:100px}.task-title{display:block;min-width:225px;font-weight:650;white-space:pre-line}.source{white-space:nowrap}.badge{display:inline-block;border-radius:14px;padding:3px 9px;background:#edf3fd;font-size:13px;font-weight:700;white-space:nowrap}.badge.red{background:#ffecef}.badge.amber{background:#fff3d9}.badge.green{background:#e3f5eb}.pagination{justify-content:center;padding:13px}.empty{margin:16px 20px;color:var(--muted)}
.details{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}.details .panel{margin:0}.stack{display:grid;gap:11px;margin-top:12px}.stack+.stack{border-top:1px solid var(--line);padding-top:12px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}fieldset{border:1px solid var(--line);border-radius:8px}legend{font-size:14px;font-weight:650}.checklist{display:flex;flex-wrap:wrap;gap:10px}.checklist label{display:flex;align-items:center}.checklist input{width:auto}
dl{display:grid;grid-template-columns:minmax(110px,32%) 1fr;gap:9px;margin:12px 0 0;font-size:14px}dt{color:var(--muted);font-weight:650}dd{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}.timeline{padding-left:20px}.timeline li{margin-bottom:12px}.timeline small{display:block}.timeline p{margin:4px 0;white-space:pre-wrap}.error{background:#ffe9ed;color:#8e1928;padding:10px 14px;border-radius:8px}.login{min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at top,#e5edfa,#f4f6fa 65%)}.signin{width:min(100%,435px);padding:32px;background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:0 20px 70px #20375c17}.signin h1{margin:22px 0 4px;line-height:1.2}.signin .muted{margin:0 0 16px}
:focus-visible{outline:3px solid #598ae1;outline-offset:2px}@media(max-width:850px){main,.top{padding-left:16px;padding-right:16px}.top{flex-wrap:wrap;gap:10px}.top nav{order:3;width:100%}.cards{grid-template-columns:repeat(3,1fr)}.details{grid-template-columns:1fr}}@media(max-width:490px){.cards{grid-template-columns:repeat(2,1fr)}.session span{display:none}.panel-head,.title{align-items:flex-start;flex-wrap:wrap}.signin{padding:22px}}
:root{--navy:#161f36;--accent:#a92139;background:#f5f6fa}header{border-bottom:3px solid #c34252}.flag{width:49px;height:auto;display:block}.top{gap:28px}.top nav a.selected{background:#ffffff1c}.primary:hover{background:#90172c}.hero{position:relative;overflow:hidden;padding:26px 29px;background:radial-gradient(ellipse at 100% 0%,#952848,transparent 68%),linear-gradient(120deg,#222343,#432645);color:#fff;border-radius:16px;margin-bottom:18px}.hero .title{margin:0 0 14px}.hero .eyebrow{color:#ffd4a0}.hero h1{font-size:clamp(28px,4vw,43px);letter-spacing:-.035em}.hero-meta,.actions{display:flex;gap:9px;flex-wrap:wrap}.hero-meta span{font-size:13px;padding:3px 8px;border:1px solid #ffffff45;border-radius:5px;color:#f7e9ee}.card{box-shadow:0 4px 15px #2439530a;transition:transform .16s ease,box-shadow .16s ease}.card:hover{transform:translateY(-2px);box-shadow:0 6px 18px #24395317;text-decoration:none}tbody tr:hover{background:#f8faff}.login{background:radial-gradient(ellipse at 80% 15%,#f6e4ea,#f4f6fa 68%)}.signin{width:min(100%,760px);padding:0;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;border-radius:18px}.signin-brand{display:flex;flex-direction:column;justify-content:space-between;min-height:340px;padding:32px;color:white;background:radial-gradient(ellipse at 90% 12%,#952848,transparent 73%),linear-gradient(135deg,#20243d,#432645)}.signin-brand h1{font-size:clamp(34px,5vw,58px);letter-spacing:-.04em;line-height:1.03}.signin-body{padding:35px 30px}.signin-body h2{margin:0 0 6px;font-size:25px}.signin-body button{margin-top:6px}.filters .primary{align-self:end}
@media(max-width:660px){.signin{grid-template-columns:1fr}.signin-brand{min-height:0;gap:14px;padding:22px}.signin-brand h1 br{display:none}.signin-brand h1 br::after{content:" "}.signin-brand h1{font-size:31px}.signin-body{padding:23px}.hero{padding:20px}.flag{width:42px}}
@media(prefers-reduced-motion:reduce){.card{transition:none}}
.icon{display:inline-block;width:1.25em;height:1.25em;flex:none;vertical-align:middle}
.button,button,nav a,.hero-meta span,.inset h2{display:inline-flex;align-items:center;gap:.55em}
.inset h2 .icon{color:#a92139}.inset h2{display:flex}
:root{--navy:#241b29;--line:#e4e0e7;--accent:#a71932;background:#f7f6f9}
header{border-bottom:1px solid #ffffff22}.top nav a.selected{background:#ffffff20}.top nav a:hover{background:#ffffff13;text-decoration:none}
.hero{background:radial-gradient(ellipse at 88% -25%,#972b3e 0%,transparent 64%),linear-gradient(115deg,#321a29,#592034);border:1px solid #ffffff24}
.metric-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px}.card .metric-icon{width:32px;height:32px;display:grid;place-items:center;padding:0;border-radius:8px;color:inherit;background:color-mix(in srgb,currentColor 9%,white)}.metric-icon .icon{width:18px;height:18px}
.card[aria-current=true]{outline:2px solid currentColor;outline-offset:-2px}
.login{max-width:none;padding:0;background:#faf7f6}
.signin{width:100%;min-height:100svh;border:0;border-radius:0;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);box-shadow:none}
.signin-brand{isolation:isolate;position:relative;justify-content:space-between;gap:22px;padding:clamp(22px,4vw,66px);
background:radial-gradient(ellipse at 47% 42%,#a71b32 0%,#7c1026 37%,transparent 72%),linear-gradient(145deg,#760b22,#350b1c 86%);overflow:hidden}
.signin-brand::before{content:"";position:absolute;inset:0;z-index:-1;opacity:.28;background-image:linear-gradient(#f0a47127 1px,transparent 1px),linear-gradient(90deg,#f0a47127 1px,transparent 1px);background-size:38px 38px;mask-image:radial-gradient(ellipse at 45% 50%,black,transparent 82%)}
.signin-brand .brand,.signin-message{position:relative;z-index:1}.signin-brand .brand{align-self:flex-start}.signin-brand .eyebrow{color:#ffce85}.signin-brand h1{font-size:clamp(38px,5.3vw,82px);letter-spacing:-.055em;margin:.16em 0 0}.signin-brand h1 em{font-style:normal;color:#ffd48d}
.login-diagram{position:relative;display:grid;justify-items:center;align-self:center;width:min(100%,440px);padding:32px 12px 20px;color:#ffdfab}
.schema-root,.schema-nodes span{display:grid;place-items:center;border:1px solid #ffc9798a;border-radius:15px;background:#6c102aca;box-shadow:0 4px 22px #3b051e33}
.schema-root{width:70px;height:70px;background:#a42e43;box-shadow:0 0 38px #ffb95c44}.schema-root .icon{width:34px;height:34px}.schema-stem{width:1px;height:40px;background:#efac7d}.schema-nodes{position:relative;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;width:100%;justify-items:center;padding-top:22px}
.schema-nodes::before{position:absolute;content:"";height:1px;left:12.5%;right:12.5%;top:0;background:linear-gradient(90deg,#dd9d76,#ffd289,#dd9d76)}
.schema-nodes span{position:relative;width:50px;height:50px}.schema-nodes span::before{position:absolute;content:"";height:22px;width:1px;bottom:100%;background:#efac7d}.schema-nodes .icon{width:24px;height:24px}
.signin-body{display:grid;place-items:center;background:#faf7f6;padding:28px}.signin-form{width:min(100%,420px);background:white;border:1px solid #e9e0e1;border-radius:16px;box-shadow:0 13px 45px #4d243214;padding:clamp(20px,4vw,38px)}.signin-form h2{font-size:clamp(24px,3vw,32px);letter-spacing:-.02em}.signin-form .stack{gap:16px}.signin-form button{min-height:44px}
.input-icon{position:relative;display:block}.input-icon .icon{position:absolute;top:50%;left:12px;transform:translateY(-50%);color:#8c4c5b;pointer-events:none}.input-icon input{padding:10px 12px 10px 38px}
@media(max-width:660px){.signin{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 1fr}.signin-brand{padding:20px 22px 22px;gap:15px}.signin-brand h1{font-size:34px}.login-diagram{display:none}.signin-body{padding:20px 16px 32px;align-items:start}.signin-form{margin-top:4px}.top nav a{padding:8px}.hero .actions a{white-space:normal}.filters>label{min-width:min(160px,100%);flex:1}.session{min-width:0}.pagination{flex-wrap:wrap}}
.overview{display:grid;grid-template-columns:2fr repeat(3,1fr);padding:16px 20px;gap:13px;align-items:center}.completion>div{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}.completion span{font-size:13px;color:var(--muted)}.completion progress{display:block;width:100%;height:10px;appearance:none;border:0;background:#eaf0ef;margin-top:8px;border-radius:6px;overflow:hidden}.completion progress::-webkit-progress-bar{background:#eaf0ef}.completion progress::-webkit-progress-value{background:#278772}.completion progress::-moz-progress-bar{background:#278772}.summary-item{padding-left:14px;border-left:1px solid var(--line)}.summary-item small,.summary-item b{display:block}.summary-item b{font-size:20px}@media(max-width:750px){.overview{grid-template-columns:repeat(3,1fr)}.completion{grid-column:1/-1}.summary-item{padding-left:8px}} 
.signin-art{position:absolute;z-index:-2;inset:0;width:100%;height:100%;object-fit:cover;object-position:53% 47%}
.signin-brand::before{opacity:1;background:linear-gradient(180deg,#2c0818cc 0%,transparent 26%,transparent 56%,#290918ec 91%);mask-image:none}
.signin-message h1{text-shadow:0 2px 16px #340817ab}
.sticker{--ink:#a71932;--paper:#f9e7eb;position:relative;display:inline-grid;place-items:center;width:42px;height:42px;flex:none}
.sticker-blue{--ink:#275a96;--paper:#dcecff}.sticker-amber{--ink:#8a5712;--paper:#ffebbe}.sticker-red{--ink:#a2283b;--paper:#fbe0e5}.sticker-purple{--ink:#72498a;--paper:#efdef9}.sticker-green{--ink:#21694f;--paper:#dbf0e6}
.sticker .sticker-back,.sticker .sticker-front{position:absolute;inset:4px;display:grid;place-items:center;border-radius:9px}
.sticker .sticker-back{background:var(--paper);transform:rotate(-14deg) translate(-1px,1px)}
.sticker .sticker-front{color:var(--ink);background:#fff;border:1px solid var(--paper);transform:rotate(7deg);box-shadow:0 2px 5px #28203318}
.sticker-front .icon{width:18px;height:18px}.sticker .sticker-spark{position:absolute;right:-1px;top:-2px;color:var(--ink);background:#fff;border-radius:50%;line-height:1;padding:1px}
.sticker-spark .icon{width:10px;height:10px;fill:var(--paper)}.badge{display:inline-flex;align-items:center;gap:5px}
.badge .icon{width:14px;height:14px}.empty{display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px;padding:20px 16px 24px}.empty p{margin:0}.empty .sticker{width:66px;height:66px}.empty .sticker-front .icon{width:28px;height:28px}.empty .sticker-spark .icon{width:14px;height:14px}
@media(max-width:660px){.signin-brand{min-height:240px}.signin-art{object-position:50% 51%}.signin-brand::before{background:linear-gradient(#2c0818bf,transparent 30%,#290918d9 90%)}}
.quick-filters{display:flex;gap:7px;flex-wrap:wrap;padding:0 20px 16px}.quick-filter{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:5px 9px;color:#513746;background:#fcf9fa;font-size:13px;font-weight:650}.quick-filter small{display:grid;min-width:19px;height:19px;place-items:center;padding:0 4px;background:#efe7eb;color:#57394c;border-radius:999px}.quick-filter:hover,.quick-filter.is-active{background:#f9e8ed;border-color:#ba7183;text-decoration:none;color:#84162f}.quick-filter.is-active small{background:#971e37;color:white}
.report-chart{padding-block:16px}.chart-bars{display:grid;gap:9px;max-width:820px;margin-top:11px}.chart-row{display:grid;grid-template-columns:minmax(120px,1fr) minmax(60px,2fr) 72px;gap:10px;align-items:center;font-size:14px}.chart-row span{text-align:right;white-space:nowrap}.chart-row progress{width:100%;height:10px;border:0;border-radius:20px;overflow:hidden;appearance:none;background:#f0e9ed;color:inherit}.chart-row progress::-webkit-progress-bar{background:#f0e9ed}.chart-row progress::-webkit-progress-value{background:currentColor}.chart-row progress::-moz-progress-bar{background:currentColor}
@media(prefers-reduced-motion:no-preference){.sticker-front,.sticker-spark,.quick-filter{transition:transform .18s ease,background-color .18s ease}.card:hover .sticker-front,.card:focus-visible .sticker-front{transform:rotate(0deg) translateY(-2px)}.card:hover .sticker-spark{transform:rotate(18deg)}.signin-art{animation:art-enter .6s ease-out both}.chart-row progress{animation:bar-enter .35s ease-out both;transform-origin:left}@keyframes art-enter{from{opacity:.55;transform:scale(1.025)}to{opacity:1;transform:none}}@keyframes bar-enter{from{opacity:.55;transform:scaleX(.7)}to{opacity:1;transform:none}}}
.signin-art{object-position:50% 50%}.art-pieces{display:none;position:absolute;inset:0;z-index:-2;width:100%;height:100%;pointer-events:none}.art-in-motion .signin-art{visibility:hidden}.art-in-motion .art-pieces{display:block}.motion-control[hidden]{display:none}.motion-control{position:absolute;z-index:2;right:18px;top:18px;background:#2b0e20c9;color:#fff;border-color:#ffffff61;font-size:12px;padding:5px 9px}.motion-control:hover{background:#55142d}.motion-control[aria-pressed=true]{background:#fff;color:#6d1631}
.period-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:0 20px 14px}.period-bar nav{display:flex;flex-wrap:wrap;gap:5px}.period-bar nav .quick-filter{padding:6px 12px;color:#513746}.period-bar nav .quick-filter.is-active{color:#84162f}.period-nav{display:flex;flex-wrap:wrap;align-items:center;gap:7px;font-size:.875rem}.period-nav strong{font-variant-numeric:tabular-nums;color:#35263d}.period-nav .button{padding:4px 8px}
@media(max-width:500px){.motion-control{top:auto;bottom:14px;right:14px}.signin-brand .signin-message h1{font-size:27px}}
.list-actions,.view-control{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.view-control a{color:#513746;padding:6px 10px}.view-control a.is-active{color:#84162f}.focus-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin-bottom:18px}.focus-panel{margin:0;padding:14px 16px 16px}.focus-heading{display:flex;align-items:center;gap:10px}.focus-heading h2{margin:0;flex:1;font-size:18px}.focus-heading>b{font-size:20px;font-variant-numeric:tabular-nums}.focus-panel ul{list-style:none;margin:8px 0 0;padding:0}.focus-panel li{display:flex;align-items:center;gap:8px;padding:9px 0;border-top:1px solid #eee9ed;flex-wrap:wrap}.focus-panel li>div{flex:1 1 135px}.focus-panel li time{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums}.focus-panel .focus-empty,.stage-empty{color:var(--muted);margin:10px 0 0;font-size:14px}.focus-more{display:inline-block;margin-top:4px}.focus-panel .stage-title{font-size:14px}
.stage-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:10px;padding:0 20px 20px}.stage-column{min-width:0;border:1px solid #e6dfe6;border-top:3px solid currentColor;border-radius:12px;background:#f8f6fa;padding:10px}.stage-column h3{display:flex;align-items:center;gap:6px;margin:0 0 8px;font-size:14px}.stage-column h3 span{margin-left:auto;background:#fff;border-radius:12px;padding:2px 6px}.stage-column ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}.stage-column li{padding:10px;background:white;color:#182741;border:1px solid #e9e3e9;border-radius:9px;box-shadow:0 2px 6px #2616240a}.stage-column li:hover{border-color:#cba5b0}.stage-code{font-size:11px;letter-spacing:.04em;color:var(--muted)}.stage-title{display:block;font-weight:700;overflow-wrap:anywhere}.stage-meta{display:flex;gap:5px;align-items:baseline;font-size:13px;color:var(--muted);overflow-wrap:anywhere;margin:4px 0}.stage-meta .icon{align-self:center}
@media(max-width:700px){.focus-grid{grid-template-columns:1fr}.stage-board{grid-template-columns:repeat(auto-fit,minmax(160px,1fr));padding:0 12px 12px}}
@media(max-width:420px){.stage-board{grid-template-columns:1fr}}
.task-progress{display:inline-flex;align-items:center;gap:6px;min-width:76px;color:#285b64}.task-progress progress{width:50px;height:7px;appearance:none;border:none;border-radius:10px;overflow:hidden;background:#e9edf1;color:#2f8c77}.task-progress progress::-webkit-progress-bar{background:#e9edf1}.task-progress progress::-webkit-progress-value{background:#2f8c77}.task-progress progress::-moz-progress-bar{background:#2f8c77}.task-progress strong{font-size:12px;font-variant-numeric:tabular-nums}.stage-column .task-progress{display:flex;margin:6px 0}.timeline{list-style:none;border-left:2px solid #eddce2;margin-left:5px}.timeline li{position:relative}.timeline li::before{position:absolute;left:-25px;top:.55em;content:"";width:8px;height:8px;background:#a71932;border-radius:50%}
.signin-brand .signin-art,.signin-brand .art-pieces{width:55%;height:55%;left:22.5%;top:12%;mask:none;object-fit:contain;filter:drop-shadow(0 14px 18px #21051155)}
@media(max-width:660px){.signin-brand .signin-art,.signin-brand .art-pieces{left:43%;top:20%}}
.flight{display:grid;grid-template-columns:minmax(320px,2fr) minmax(410px,3fr);gap:18px;margin:20px 0;align-items:start}
.gauge,.agenda{border-radius:22px;padding:23px;box-shadow:0 10px 30px #2e18300c;min-height:228px}
.gauge{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:16px;background:radial-gradient(ellipse at 95% 0%,#315676,transparent 65%),linear-gradient(125deg,#121f38,#223148);color:white;position:relative;overflow:hidden}
.gauge:after,.hero:after{content:"";position:absolute;pointer-events:none;width:390px;height:390px;right:-170px;top:-210px;border-radius:50%;background:repeating-radial-gradient(circle,transparent 0 16px,#ffd88918 17px 18px)}
.gauge h2{color:white;font-size:clamp(21px,2vw,30px);margin:5px 0}.gauge small{letter-spacing:.06em;color:#ffda99}.gauge span{font-size:13px;color:#cddaea}.gauge .dial{width:104px}
.totals{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid #ffffff24;padding-top:13px}.totals b{font-size:22px}.totals small,.dayList small,.lateList small{display:block;letter-spacing:0;color:inherit}.totals svg{color:#70e1bc}.totals div:nth-child(2) svg{color:#90c8ff}.totals div:last-child svg{color:#ff9e92}
.agenda{background:white;border:1px solid #e8e4ec;min-width:0}.agenda h2{margin:0 0 4px}.agenda small{color:#596578}.weekline{display:flex;flex-wrap:wrap;gap:6px;margin-top:19px}.weekline details{display:contents}.weekline summary{flex:1;min-width:0;display:grid;gap:6px;text-align:center;background:#f4f6fb;padding:10px 2px;border-radius:12px;cursor:pointer;font-size:13px;color:#30415a}.weekline summary span{font-size:11px}.weekline progress{width:75%;height:6px;margin:auto;accent-color:#ac2242}.weekline details:first-child summary{background:#fff0db;color:#743e07}.weekline details[open] summary,.weekline summary:hover{outline:2px solid #a51e40;background:#fff0f4}.dayList{order:10;flex:0 0 100%;padding:14px;background:#f6f8fc;border-radius:12px;overflow-wrap:anywhere}.agenda li{margin:10px 0}.lateList summary{cursor:pointer;color:#a61633;margin-top:14px;font-weight:700}
.stage-board .stage-column{border-radius:18px;background:linear-gradient(180deg,#fff,#f4f6fb);padding:13px}.stage-column li,.card,.panel{box-shadow:0 5px 20px #27354a0a}.stage-column li{border-radius:15px}.table-wrap tbody tr:hover{background:#fff7ec}.table-wrap thead th{background:#eef2fa;color:#314361}.hero{background:radial-gradient(ellipse at 84% 0%,#b23c4e,transparent 61%),linear-gradient(110deg,#311425,#72142e)}
@keyframes riseTQ{from{opacity:0;transform:translateY(10px)}}@keyframes drawTQ{from{stroke-dasharray:0 100}}@keyframes driftTQ{50%{transform:translate(-14px,12px)}}@keyframes glowTQ{50%{box-shadow:0 0 0 5px #d6912922}}
@media(prefers-reduced-motion:no-preference){.flight,.stage-column,.dayList,.panel,.card{animation:riseTQ .42s ease-out backwards}.stage-column:nth-child(2),.card:nth-child(2){animation-delay:.06s}.stage-column:nth-child(3),.card:nth-child(3){animation-delay:.12s}.stage-column:nth-child(4),.card:nth-child(4){animation-delay:.18s}.sweep{animation:drawTQ 1.15s ease-out}.hero:after,.gauge:after{animation:driftTQ 9s ease-in-out infinite}.weekline details:first-child summary{animation:glowTQ 3s ease-in-out 2}.stage-column li,.weekline summary,.card{transition:transform .2s,box-shadow .2s}.stage-column li:hover,.card:hover,.weekline summary:hover{transform:translateY(-3px);box-shadow:0 10px 23px #17243619}}
@media(max-width:870px){.flight{grid-template-columns:1fr}.agenda,.gauge{min-height:0;padding:16px}}@media(max-width:480px){.weekline{gap:3px}.weekline summary{font-size:11px}.weekline summary span{font-size:9px}.gauge .dial{width:78px}.gauge small{font-size:10px}.agenda{padding:12px}}
.weekline{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.weekline details::details-content,.weekline .dayList{grid-column:1/-1;order:10;min-width:0}.weekline details:not([open])::details-content{display:none}.weekline summary{align-content:start}.weekline summary span{min-height:2.5em}`;
