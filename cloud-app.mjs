import {eyes,changeForm,recovery,avatar,compress,profilePage,personalPage,personalFile,esc} from './personal.mjs?v=13';
let info={},skip=false,dirty=false;
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import {EmailAuthProvider,reauthenticateWithCredential,updatePassword,getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,getDoc,onSnapshot,runTransaction} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import {config} from './firebase-config.mjs?v=10';
import {render} from './view.mjs?v=14';
import {animateArtwork} from './motion.mjs?v=11';
import {applyAction,publish,filterTasks,publicView,manages,today} from './model.mjs?v=14';
import {completion,boardPeriod,withinBoardPeriod,progressOf} from './workflow.mjs';

const area=document.querySelector('#cloud-app');
const catalog=await fetch('./catalog.json').then(r=>r.json());
const app=initializeApp(config,'theo-doi-cong-viec');
const auth=getAuth(app), db=getFirestore(app);
const paths={people:'tdcv_nguoi',tasks:'tdcv_nhiemvu',board:'tdcv_bangphancong'};
let profile=null, people=[], tasks=[], board=[], subscriptions=[], previousAuth=0, banner='', destroyMotion;
const readRows=snapshot=>snapshot.docs.map(d=>d.data());
const ref=(group,id)=>doc(db,paths[group],id);
const route=()=>new URL(location.hash.slice(1) || '/','https://cong-viec.invalid');
const visit=path=>{ if(location.hash==='#'+path) draw(); else location.hash=path; };
const countStatuses=rows=>rows.reduce((out,t)=>(out[t.alert]=(out[t.alert] || 0)+1,out),Object.create(null));
function visibleUpdate() {
  if(dirty)return;const active=document.activeElement;
  if (!active?.matches('input,textarea,select') && !area.querySelector('#preview button,details[open] form')) draw();
}
function listen(group,handler) {
  return onSnapshot(collection(db,paths[group]),snapshot=>{handler(snapshot);visibleUpdate();},()=>{
    banner='Kho công việc chưa cấp quyền đọc. Kiểm tra cấu hình và quy tắc Firebase.';
    visibleUpdate();
  });
}

onAuthStateChanged(auth,async user=>{
  const ticket=++previousAuth;
  subscriptions.forEach(stop=>stop());
  subscriptions=[];
  info={};skip=false;profile=null;pending=null;board=[];draw();
  tasks=[];
  people=[];events=[];
  if (user) {
    try {
      const record=await getDoc(ref('people',user.uid));
      if (ticket!==previousAuth) return;
      if(record.data()?.active===true){
        const own=await getDoc(doc(db,'tdcv_hoso',user.uid));
        if(ticket!==previousAuth)return;
        info=own.data()||{};profile={...record.data(),name:user.uid};
      }
      if (!profile) banner='Tài khoản đã đăng nhập nhưng chưa được cấp quyền cho kho công việc.';
      subscriptions.push(onSnapshot(ref('people',user.uid),snap=>{
        const p=snap.data();
        if(!profile&&p?.active){location.reload();return}
        if(profile&&(!p?.active||p.role!==profile.role||p.label!==profile.label)){profile=null;tasks=[];people=[];events=[];board=[];draw();signOut(auth);visit('/login')}
      }));
      if(profile?.role==='admin')subscriptions.push(onSnapshot(collection(db,'tdcv_nhatky'),s=>{events=readRows(s).map(h=>({...h,at:h.at?.toDate().toISOString()||new Date().toISOString()}));visibleUpdate()},()=>notify('Không đọc được nhật ký.')));
      if(profile)subscriptions.push(listen('board',s=>{board=readRows(s);}));
      if (manages(profile)) {
        subscriptions.push(listen('people',s=>{people=s.docs.map(d=>({...d.data(),name:d.id}));}));
        subscriptions.push(listen('tasks',s=>{tasks=readRows(s);}));
      }
    } catch {
      if (ticket!==previousAuth) return;
      banner='Chưa đọc được hồ sơ phân quyền của ứng dụng công việc.';
    }
  }
  if (profile && route().pathname==='/login') visit('/');
  else draw();
});
function draw() {
  dirty=false;
  const url=route(), date=today(), managed=manages(profile);
  const common={user:profile,managed,admin:managed,canAssign:managed && ['leader','admin'].includes(profile.role),canIntake:managed && ['clerk','admin'].includes(profile.role),
    role:profile?.position||({admin:'Quản trị',leader:'Trưởng ban',clerk:'Văn thư',staff:'Cán bộ',deputy:'Phó Trưởng ban'})[profile?.role] || '',users:people,catalog,query:url.searchParams,today:date,error:banner};
  let context;
  if (!profile) context={error:banner};
  else if (url.pathname==='/cong-khai' || !managed) {
    const period=boardPeriod(url.searchParams,date);
    const matches=publicView(board.filter(t=>(!url.searchParams.get('owner')||t.owner===url.searchParams.get('owner'))&&withinBoardPeriod(t.assigned,period)),url.searchParams.get('q') || '',date);
    const status=url.searchParams.get('status');
    context={...common,page:'public',period,total:matches.length,counts:countStatuses(matches),tasks:status ? matches.filter(t=>t.alert===status):matches};
  } else {
    const rows=filterTasks(tasks,url.searchParams,date);
    const status=url.searchParams.get('status');
    const selected=status ? rows.filter(t=>t.alert===status):rows;
    if(url.pathname==='/admin'&&profile.role==='admin')context={...common,cloud:true,page:'admin',accounts:people,events,tasks};
    else if (url.pathname==='/task') {
      const id=url.searchParams.get('id'), task=tasks.find(t=>t.id===id);
      context=(!task && (id || !common.canIntake)) ? {...common,error:banner || 'Không tìm thấy nhiệm vụ hoặc chưa tải xong.'} : {...common,page:'task',task};
    } else if (url.pathname==='/catalog') context={...common,page:'catalog'};
    else if (url.pathname==='/bao-cao') context={...common,page:'report',tasks:selected};
    else context={...common,page:'home',tasks:selected,counts:countStatuses(rows),scope:rows};
  }
  const parsed=new DOMParser().parseFromString(render(context),'text/html');
  for (const node of parsed.querySelectorAll('a[href^="/"]')) node.setAttribute('href','#'+node.getAttribute('href'));
  for (const node of parsed.querySelectorAll('img[src^="/"]')) node.setAttribute('src','.'+node.getAttribute('src'));
  destroyMotion?.();
  area.replaceChildren(...parsed.body.childNodes);if(area.querySelector('[autocomplete=username]'))area.querySelector('[autocomplete=username]').placeholder='Tên đăng nhập hoặc email';
  if (context.page==='public' && banner) {
    const note=document.createElement('p');note.className='error';note.setAttribute('role','status');note.textContent=banner;
    area.querySelector('main').prepend(note);
  }
  if(!profile)area.querySelector('a[href="#/cong-khai"]')?.remove();
  const main=area.querySelector('main');
  if(!profile)area.querySelector('form[action="/login"]')?.insertAdjacentHTML('afterend',recovery);
  else {
    const nav=area.querySelector('nav[aria-label="Điều hướng"]');
    const special=['/mine','/profile'].includes(url.pathname);
    if(special)nav.querySelectorAll('a').forEach(a=>{a.classList.remove('selected');a.removeAttribute('aria-current')});
    for(const [path,label] of [['/mine','Việc của tôi']])
      nav.insertAdjacentHTML('beforeend','<a href="#'+path+'" '+(url.pathname===path?'class="selected" aria-current="page"':'')+'>'+(path==='/profile'?avatar(profile,info.photo):'')+label+'</a>');
    const name=area.querySelector('.session>span'),identity=document.createElement('a');
    identity.href='#/profile';identity.className='identityLink';identity.title='Mở hồ sơ cá nhân';
    identity.innerHTML=avatar(profile,info.photo);
    name.replaceWith(identity);identity.append(name);
    const note=banner?'<p role="status">'+esc(banner)+'</p>':'';
    if(!info.changed&&!skip){
      main.innerHTML='<div class="firstPass">'+note+changeForm(true)+'<button id="later">Để sau trong phiên này</button></div>';
      main.querySelector('#later').onclick=()=>{skip=true;draw()};
    }else if(url.pathname==='/profile')main.innerHTML=note+profilePage(profile,info,auth.currentUser.email,common.role);
    else if(url.pathname==='/mine'){
      main.innerHTML=personalPage(board,profile,url.searchParams,date);
      const form=main.querySelector('form'),sync=()=>{
        const custom=form.elements.period.value==='custom';
        for(const el of form.querySelectorAll('[data-standard],[data-custom]')){
          el.hidden=el.hasAttribute('data-standard')===custom;
          const input=el.querySelector('input');input.disabled=el.hidden;input.required=!el.hidden;
        }
        form.elements.to.min=form.elements.from.value;
      };
      form.oninput=sync;sync();
      main.querySelectorAll('[data-export]').forEach(btn=>btn.onclick=()=>personalFile(btn.dataset.export,board,profile,url.searchParams,date).catch(e=>notify(e.message)));
    }
  }
  if(profile&&url.pathname==='/cong-khai')main.querySelector('.flight')?.insertAdjacentHTML('beforebegin',insights(context.tasks,url));
  eyes(area);
  destroyMotion=animateArtwork(area);
}
function notify(message) {
  const node=document.createElement('p');node.className='error';node.setAttribute('role','alert');
  node.textContent=message;
  const form=area.querySelector('form:focus-within') || area.querySelector('main form');
  (form || area.querySelector('main')).prepend(node);
}
area.addEventListener('input',()=>{dirty=true});
async function save(form) {
  if (!manages(profile)) throw new Error('Tài khoản chưa được cấp quyền thao tác.');
  const id=String(form.get('id') || ('CV-'+crypto.randomUUID().split('-')[0].toUpperCase()));
  const taskRef=ref('tasks',id), publicRef=ref('board',id);
  const task=await runTransaction(db,async transaction=>{
    const doc=await transaction.get(taskRef);
    const next=applyAction({form,previous:doc.data(),user:profile,people:people.filter(p=>p.active),catalog,id});
    transaction.set(taskRef,next);
    if (next.phase!=='intake') transaction.set(publicRef,publish(next));
    return next;
  });
  tasks=[...tasks.filter(t=>t.id!==id),task];
  visit('/task?id='+id);
}
function download(query) {
  if (!manages(profile)) return;
  const date=today(), status=query.get('status');
  const selected=filterTasks(tasks,query,date).filter(t=>!status || t.alert===status);
  const rows=[['Mã','Nhiệm vụ','Chủ trì','Ngày nhận','Ngày giao','Hạn','Ngày hoàn thành','Số ngày thực tế','Lệch hạn','Trạng thái','Tiến độ (%)','Mã sản phẩm','Văn bản đầu ra','Trích yếu'],
    ...selected.map(t=>{const result=completion(t);return [t.id,t.title,t.assignee,t.received,t.assigned,t.deadline,t.finished,result?.days,result?.difference,t.alert,progressOf(t),t.product,t.output?.number,t.output?.title];})];
  const cell=v=>'"'+((typeof v==='string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(v)?"'":'')+String(v ?? '')).replaceAll('"','""')+'"';
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='bao-cao-cong-viec.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
area.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#/report.csv"]');
  if (link) { event.preventDefault(); download(new URL(link.getAttribute('href').slice(1),'https://cong-viec.invalid').searchParams); }
});
area.addEventListener('submit',async event=>{
  event.preventDefault();
  const target=event.target.getAttribute('action'), fields=new FormData(event.target);
  if (event.target.method==='get') return visit(target+'?'+new URLSearchParams(fields));
  const button=event.submitter;
  if (button) button.disabled=true;
  try {
    banner='';
    if(target==='/recover'){
      const name=String(fields.get('login')).trim().toLowerCase(),out=event.target.querySelector('output');
      if(!name)throw Error('Nhập tài khoản cần hỗ trợ.');
      if(button?.value==='help'){
        out.innerHTML='Hãy gửi thư tới <b>ltminh69@gmail.com</b> nếu ứng dụng thư không mở. Quản trị sẽ xác minh danh tính. Không gửi mật khẩu.';
        location.href='mailto:ltminh69@gmail.com?subject='+encodeURIComponent('Hỗ trợ đăng nhập Theo dõi công việc')+'&body='+encodeURIComponent('Nhờ quản trị hỗ trợ tài khoản '+name+'. Họ tên và cách liên hệ: ');
      }else{
        if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(name)||name.endsWith('.local')){out.textContent='Tên nội bộ không nhận được thư. Hãy chọn Soạn email báo quản trị.';return}
        try{await sendPasswordResetEmail(auth,name);out.textContent='Nếu email đã đăng ký, hãy kiểm tra hộp thư và thư rác.'}catch{out.textContent='Chưa gửi được yêu cầu. Thử lại sau hoặc báo quản trị.'}
      }return;
    }
    if(target==='/profile'&&profile){
      const uid=profile.name,file=fields.get('photo'),patch={phone:fields.get('phone').trim(),contact:fields.get('contact').trim()};
      if(button?.value==='remove')patch.photo='';
      else if(file?.size)patch.photo=await compress(file);
      await setDoc(doc(db,'tdcv_hoso',uid),patch,{merge:true});
      if(profile?.name===uid){Object.assign(info,patch);banner='Đã lưu hồ sơ cá nhân.';draw()}return;
    }
    if(target==='/password'){
      const u=auth.currentUser,next=String(fields.get('next'));
      if(!u||!profile||next.length<10||next!==fields.get('repeat')||next===fields.get('current'))throw Error('Chọn mật khẩu mới từ 10 ký tự và nhập lại chính xác.');
      await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,String(fields.get('current'))));
      await updatePassword(u,next);
      try{await setDoc(doc(db,'tdcv_hoso',u.uid),{changed:true},{merge:true})}catch{await signOut(auth);banner='Mật khẩu đã đổi. Chưa lưu được trạng thái lần đầu. Hãy đăng nhập bằng mật khẩu mới.';visit('/login');return}
      await signOut(auth);banner='Đã đổi mật khẩu. Vui lòng đăng nhập lại.';visit('/login');return;
    }
    if (target==='/login') {
      const login=String(fields.get('name')).trim().toLowerCase();
      const email=login.includes('@')?login:login+'@theodoicv.local';
      await signInWithEmailAndPassword(auth,email,String(fields.get('password')));
    } else if (target==='/logout') { await signOut(auth);visit('/cong-khai'); }
    else if(target==='/migrate')await migrate(fields);
    else if(target==='/admin')await account(fields);
    else if (target==='/task') await save(fields);
  } catch (error) {
    notify(error.code?.startsWith('auth/') ? 'Đăng nhập thất bại. Kiểm tra email và mật khẩu.' :
      error.code==='permission-denied' ? 'Firebase từ chối thao tác. Kiểm tra quyền và quy tắc kho công việc.' : error.message);
  } finally { if (button) button.disabled=false; }
});
import {office,types} from './office.mjs';
import {createUserWithEmailAndPassword,sendPasswordResetEmail,inMemoryPersistence,setPersistence} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import {serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
let events=[],secondary;
async function account(f){
 if(profile?.role!=='admin')throw Error('Cần quyền quản trị.');
 const actor=profile.name,by=profile.label,role=f.get('role'),label=f.get('label').trim(),fresh=f.get('mode')==='create',active=fresh||f.get('active')==='1';
 let name=f.get('name').trim(),email='';
 if(!label||label.length>120)throw Error('Kiểm tra họ tên.');
 if(fresh&&name.includes('@')){
   email=name;
   secondary??=getAuth(initializeApp(config,'cap-tai-khoan'));
   await setPersistence(secondary,inMemoryPersistence);
   try{name=(await createUserWithEmailAndPassword(secondary,email,crypto.randomUUID()+'aA9!')).user.uid}
   catch{throw Error('Không tạo được email mới. Nếu đã có tài khoản, dùng UID trong Firebase Authentication.')}
   finally{await signOut(secondary)}
 }
 if(!name||name.includes('/')||name===actor)throw Error('Kiểm tra UID. Không được tự sửa quyền.');
 const target=ref('people',name),log=doc(collection(db,'tdcv_nhatky'));
 try{await runTransaction(db,async tx=>{
   const old=(await tx.get(target)).data();
   if(fresh?!!old:!old||(old.version||0)!==Number(f.get('version')))throw Error('Hồ sơ đã tồn tại hoặc vừa thay đổi.');
   const next={...(old?.position?{position:old.position}:{}),label,role,active,version:(old?.version||0)+1,log:log.id};
   tx.set(target,next,{merge:true});
   const desc=a=>a.label+' · '+a.role+' · '+(a.active?'Hoạt động':'Đã khóa');
   tx.set(log,{actor,by,at:serverTimestamp(),target:name,event:fresh?'Cấp tài khoản':'Cập nhật quyền',detail:(old?desc(old)+' → ':'')+desc(next)});
 })}catch(err){if(email)throw Error('Đã tạo Auth. Cấp quyền lại bằng UID '+name+' rồi gửi thư đặt mật khẩu từ Firebase.');throw err}
 if(email)try{await sendPasswordResetEmail(auth,email)}catch{throw Error('Đã cấp quyền. Cần gửi lại thư đặt mật khẩu từ Firebase Authentication.')}
 banner=email?'Đã cấp quyền và gửi thư đặt mật khẩu.':'Đã lưu quyền truy cập.';draw();
}
async function exportOffice(url){
 if(!manages(profile))return;
 const q=url.searchParams,ext=url.pathname.slice(8),date=today();
 const rows=filterTasks(tasks,q,date).filter(t=>!q.get('status')||q.get('status')===t.alert);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([await office(ext,rows,q,people,date)],{type:types[ext]}));a.download='bao-cao-'+date+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
area.addEventListener('click',e=>{const a=e.target.closest('a[href^="#/report.docx"],a[href^="#/report.xlsx"]');if(a){e.preventDefault();exportOffice(new URL(a.hash.slice(1),location.origin)).catch(err=>notify(err.message))}});


// Read only a file explicitly selected by an administrator. No upload until confirmation.
let pending=null;
area.addEventListener('change',async e=>{
 if(e.target.id!=='migration'||profile?.role!=='admin')return;
 const box=area.querySelector('#preview');box.replaceChildren();pending=null;
 try{
  const data=JSON.parse(await e.target.files[0].text());
  if(data.format!=='TQ-1'||!Array.isArray(data.tasks)||!Array.isArray(data.people)||data.tasks.some(t=>t.workflow!=='registry'||!/^CV-[A-Z0-9]+$/.test(t.id)))throw Error('Tệp không đúng mẫu.');
  const ids=new Set(data.tasks.flatMap(t=>[t.owner,...t.partners]).filter(Boolean));
  const names=new Map(data.people.map(a=>[a.name,a.label]));
  const p=document.createElement('p');p.textContent=data.tasks.length+' nhiệm vụ. Kiểm tra từng người và nội dung sẽ hiện trên bảng nội bộ.';box.append(p);
  for(const id of ids){
   const l=document.createElement('label');l.textContent=names.get(id)||id;
   const s=document.createElement('select');s.name='map-'+id;s.required=true;s.add(new Option('Chọn tài khoản tương ứng',''));
   for(const a of people)s.add(new Option(a.label+' · '+a.name,a.name));l.append(s);box.append(l);
  }
  for(const t of data.tasks){const p=document.createElement('p');p.textContent=[t.id,t.title,t.phase==='intake'?'Chờ phân công':'Bảng nội bộ',t.assigned,t.deadline,t.finished,t.output?.number,t.output?.title].filter(Boolean).join(' · ');box.append(p)}
  const b=document.createElement('button');b.textContent='Xác nhận nhập và hiển thị việc đã giao';box.append(b);pending=data;
 }catch(err){notify(err.message)}
});
async function migrate(fields){
 if(profile?.role!=='admin'||!pending)throw Error('Hãy chọn lại tệp.');
 const who=id=>{const p=people.find(a=>a.name===fields.get('map-'+id));if(!p)throw Error('Thiếu tài khoản tương ứng.');return p};
 const rows=pending.tasks.map(t=>{
  const owner=t.owner?who(t.owner):null,partners=t.partners.map(who);
  if(new Set([owner?.name,...partners.map(a=>a.name)]).size!==partners.length+1)throw Error('Trùng người chủ trì hoặc phối hợp.');
  return {...t,owner:owner?.name||'',ownerLabel:owner?.label||'',partners:partners.map(a=>a.name),partnerLabels:partners.map(a=>a.label),output:t.output||null,importedBy:profile.name,revision:(t.revision||0)+1,history:[...t.history,{actor:profile.name,by:profile.label,at:new Date().toISOString(),event:'Nhập từ bản offline',detail:'Giữ mã và lịch sử gốc'}]};
 });
 if(!rows.length||rows.length>100||new Set(rows.map(t=>t.id)).size!==rows.length)throw Error('Chọn 1–100 nhiệm vụ có mã khác nhau.');
 await runTransaction(db,async tx=>{
  for(const t of rows)for(const group of ['tasks','board'])if((await tx.get(ref(group,t.id))).exists())throw Error('Đã có mã '+t.id+'. Không ghi đè.');
  for(const t of rows){tx.set(ref('tasks',t.id),t);if(t.phase!=='intake')tx.set(ref('board',t.id),publish(t))}
 });
 pending=null;banner='Đã nhập '+rows.length+' nhiệm vụ.';draw();
}


window.addEventListener('hashchange',draw);
draw();
function insights(rows,url){
 const link=(k,v)=>{const q=new URLSearchParams(url.search);q.set(k,v);return esc('#/cong-khai?'+q)};
 const groups=k=>Array.from(rows.reduce((m,t)=>m.set(t[k],(m.get(t[k])||0)+1),new Map())).sort((a,b)=>b[1]-a[1]);
 const states=groups('alert'),owners=groups('owner');
 const bars=(items,key)=>items.map(([label,n],i)=>'<a class="vizBar" href="'+link(key,label)+'" style="--size:'+100*n/rows.length+'%;--ink:'+(key==='owner'?'#396995':/Trễ|Quá/.test(label)?'#bc3348':/Vượt|đúng hạn/.test(label)?'#18816d':'#bf821d')+';--delay:'+Math.min(i*55,400)+'ms"><span>'+esc(label)+'</span><b>'+n+'</b><i></i></a>').join('');
 return '<section class="insights" aria-label="Phân tích phân công"><div class="vizIntro"><div><small>GÓC ĐIỀU HÀNH</small><h2>'+rows.length+' nhiệm vụ</h2><a style="color:#ffdf95" href="#/cong-khai">Xóa bộ lọc</a><p>'+(rows.length?'Chọn một thanh để lọc bảng phía dưới.':'Chọn kỳ khác hoặc chờ Trưởng ban giao nhiệm vụ.')+'</p></div><img alt="" src="./bo-cong-viec.svg"></div><div><h3>Tình hình xử lý</h3>'+bars(states,'status')+(rows.length?'':'<p>Chưa có kết quả trong bộ lọc.</p>')+'</div><div><h3>Khối lượng theo chủ trì</h3>'+bars(owners,'owner')+(rows.length?'':'<p>Biểu đồ sẽ xuất hiện khi có phân công.</p>')+'</div></section>';
}

