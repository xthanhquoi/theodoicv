import {boardPeriod,completion,progressOf} from './workflow.mjs';
import {status} from './model.mjs';
import {office,types} from './office.mjs';
export const esc=v=>String(v??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const date=v=>v?v.split('-').reverse().join('/'):'—';
const opts=(map,value)=>Object.entries(map).map(([k,v])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+v+'</option>').join('');
const password=(label,name,auto)=>'<label>'+label+'<input type="password" name="'+name+'" autocomplete="'+auto+'" required '+(auto==='new-password'?'minlength="10"':'')+'></label>';
export function changeForm(first){
 return '<section class="panel personal"><h2>'+(first?'Đặt mật khẩu cá nhân khi vào lần đầu':'Đổi mật khẩu')+'</h2><p>Chọn mật khẩu riêng từ 10 ký tự. Sau khi lưu, hãy đăng nhập lại bằng mật khẩu mới.</p><form class="stack" method="post" action="/password">'+password('Mật khẩu hiện tại','current','current-password')+password('Mật khẩu mới','next','new-password')+password('Nhập lại mật khẩu mới','repeat','new-password')+'<button class="primary">Lưu mật khẩu mới</button></form></section>';
}
export function eyes(root){
 for(const input of root.querySelectorAll('input[type=password]')){
  const box=document.createElement('span');box.className='secretBox';input.before(box);box.append(input);
  const btn=document.createElement('button');btn.type='button';btn.className='eye';box.append(btn);
  const sync=()=>{const open=input.type==='text';btn.setAttribute('aria-label',open?'Ẩn mật khẩu':'Hiện mật khẩu');btn.setAttribute('aria-pressed',String(open));btn.title=btn.getAttribute('aria-label');btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(open?'<path d="M3 3l18 18"/>':'')+'</svg>'};
  btn.onclick=()=>{input.type=input.type==='password'?'text':'password';sync()};sync();
 }
}
export const recovery='<details class="recover"><summary>Quên mật khẩu?</summary><p>Nếu đăng nhập bằng email thật, yêu cầu Firebase gửi liên kết đặt lại. Nếu dùng tên ngắn, báo quản trị để được hỗ trợ. Không nhập mật khẩu vào đây.</p><form method="post" action="/recover" class="stack"><label>Tên đăng nhập hoặc email<input name="login" maxlength="150" required autocomplete="username"></label><button value="mail">Gửi liên kết qua email</button><button value="help" class="primary">Soạn email báo quản trị</button><output role="status"></output></form></details>';
export function avatar(person,photo){
 return /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(photo||'')?'<img class="portrait" alt="Ảnh đại diện" src="'+photo+'">':'<span class="portrait">'+esc(person.label.trim().split(/\s+/).slice(-2).map(s=>s[0]).join(''))+'</span>';
}
export async function compress(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>6000000)throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 6 MB.');
 const im=await createImageBitmap(file),size=Math.min(im.width,im.height),cv=document.createElement('canvas');cv.width=cv.height=192;
 const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,192,192);ctx.drawImage(im,(im.width-size)/2,(im.height-size)/2,size,size,0,0,192,192);im.close();
 return cv.toDataURL('image/jpeg',.8);
}
export function profilePage(p,info,email,role){
 return '<div class="personalGrid"><section class="panel personal"><h2>Hồ sơ cá nhân</h2><div class="profileHead">'+avatar(p,info.photo)+'<div><b>'+esc(p.label)+'</b><small>'+esc(role)+'</small><small>'+esc(email.replace(/@theodoicv\.local$/,''))+'</small></div></div><form method="post" action="/profile" class="stack"><label>Ảnh đại diện · JPG, PNG, WebP dưới 6 MB<input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label><label>Số điện thoại liên hệ<input type="tel" maxlength="30" name="phone" value="'+esc(info.phone)+'"></label><label>Email liên hệ<input type="email" maxlength="150" name="contact" value="'+esc(info.contact)+'"></label><p>Thông tin liên hệ chỉ hiển thị trong hồ sơ của bạn. Email liên hệ không thay đổi tài khoản đăng nhập.</p><div class="actions"><button class="primary">Lưu hồ sơ</button>'+(info.photo?'<button value="remove">Gỡ ảnh</button>':'')+'</div></form></section>'+changeForm(false)+'</div>';
}
export function personalRows(board,p,q,today){
 const kind=q.get('period')||'month',day=/^\d{4}-\d\d-\d\d$/.test(q.get('date'))?q.get('date'):today,by=['deadline','finished'].includes(q.get('by'))?q.get('by'):'assigned',role=q.get('role')||'all';
 let {from,to}=boardPeriod(new URLSearchParams({period:kind,date:day}),today);
 if(kind==='quarter'){const y=+day.slice(0,4),m=Math.floor((+day.slice(5,7)-1)/3)*3;from=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);to=new Date(Date.UTC(y,m+3,0)).toISOString().slice(0,10)}
 if(kind==='custom'){from=q.get('from')||today;to=q.get('to')||today;if(![from,to].every(v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v)))||from>to)from=to=today}
 const rows=[];
 for(const t of board){
  const lead=t.ownerId?t.ownerId===p.name:t.owner===p.label,partner=Array.isArray(t.partnerIds)?t.partnerIds.includes(p.name):t.partners.includes(p.label);
  if(!(role==='lead'?lead:role==='partner'?partner:lead||partner))continue;
  const mark=t[by];if(!mark||(from&&mark<from)||(to&&mark>to))continue;
  const alert=status(t,today);
  if(q.get('state')==='done'&&t.phase!=='done'||q.get('state')==='open'&&t.phase==='done'||q.get('state')==='late'&&alert!=='Quá hạn')continue;
  rows.push({...t,assignee:t.owner,partnerLabels:t.partners,alert,part:lead?'Chủ trì':'Phối hợp',output:{number:t.outputNumber,title:t.outputTitle,issued:t.outputIssued}});
 }
 rows.sort((a,b)=>b[by].localeCompare(a[by]));
 return {rows,kind,day,by,role,from,to};
}
export function personalPage(board,p,q,today){
 const {rows,kind,day,by,role,from,to}=personalRows(board,p,q,today);
 const done=rows.filter(t=>t.phase==='done'),lead=rows.filter(t=>t.part==='Chủ trì').length;
 const metrics=[['Tổng việc',rows.length],['Chủ trì',lead],['Phối hợp',rows.length-lead],['Hoàn thành',done.length],['Quá hạn chưa xong',rows.filter(t=>t.alert==='Quá hạn').length]];
 const period={week:'Tuần',month:'Tháng',quarter:'Quý',year:'Năm',custom:'Tùy chọn'};
 return '<section class="hero"><div class="eyebrow">BÁO CÁO CÁ NHÂN</div><h1>'+esc(p.label)+'</h1><p>'+esc(date(from))+' – '+esc(date(to))+'</p></section><section class="panel personal"><form method="get" action="/mine" class="identity"><label>Kỳ báo cáo<select name="period">'+opts(period,kind)+'</select></label><label data-standard>Ngày trong kỳ<input name="date" type="date" value="'+esc(day)+'"></label><label data-custom>Từ ngày<input name="from" type="date" value="'+esc(from)+'"></label><label data-custom>Đến ngày<input name="to" type="date" value="'+esc(to)+'"></label><label>Mốc thống kê<select name="by">'+opts({assigned:'Ngày giao',deadline:'Hạn xử lý',finished:'Ngày hoàn thành'},by)+'</select></label><label>Vai trò<select name="role">'+opts({all:'Tất cả',lead:'Chủ trì',partner:'Phối hợp'},role)+'</select></label><label>Trạng thái<select name="state">'+opts({all:'Tất cả',open:'Chưa xong',done:'Hoàn thành',late:'Quá hạn'},q.get('state'))+'</select></label><button class="primary">Tổng hợp</button></form><div class="actions"><button data-export="docx">Xuất Word</button><button data-export="xlsx">Xuất Excel</button></div><small>Tệp xuất theo kết quả đang hiển thị. Nhấn Tổng hợp sau khi đổi bộ lọc.</small></section><div class="cards">'+metrics.map(([k,n])=>'<div class="card"><strong>'+n+'</strong><span>'+k+'</span></div>').join('')+'</div><section class="panel personal"><h2>Kết quả theo hạn giao</h2><p>'+['Vượt tiến độ','Hoàn thành đúng hạn','Trễ hạn'].map(k=>k+' · '+done.filter(t=>t.alert===k).length).join(' &nbsp; / &nbsp; ')+'</p>'+rows.map(t=>'<article class="myRow"><small>'+esc(t.id)+' · '+t.part+'</small><h3>'+esc(t.title)+'</h3><span>'+esc(t.alert)+' · Hạn '+esc(date(t.deadline))+' · '+(progressOf(t)??0)+'%</span><progress max="100" value="'+(progressOf(t)??0)+'"></progress><small>Giao '+esc(date(t.assigned))+' · Chủ trì '+esc(t.owner)+'</small>'+(t.finished?'<p>Hoàn thành '+esc(date(t.finished))+' · '+esc(completion(t)?.days)+' ngày · '+esc(t.outputNumber)+' '+esc(t.outputTitle)+'</p>':'')+'</article>').join('')+(rows.length?'':'<p>Không có nhiệm vụ phù hợp trong kỳ này.</p>')+'</section>';
}
export async function personalFile(ext,board,p,q,today){
 const {rows,by,from,to,role}=personalRows(board,p,q,today);
 const filters=new URLSearchParams({by,from:from||'',to:to||'',person:p.label,q:({lead:'Chủ trì',partner:'Phối hợp',all:'Mọi vai trò'})[role],status:({open:'Chưa xong',done:'Hoàn thành',late:'Quá hạn'})[q.get('state')]||''});
 const bytes=await office(ext,rows.map(t=>({...t,title:'['+t.part+'] '+t.title})),filters,[],today);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:types[ext]}));a.download='bao-cao-ca-nhan-'+today+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
