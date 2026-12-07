// Hiệu ứng tranh minh họa (v15.3–15.4, 07/12/2026): chu kỳ 7 giây – đứng yên 1,1 giây, xoay một vòng quanh trục đứng
// có phối cảnh, vỡ thành hạt rồi tan biến, ghép lại, lặp liên tục. Ảnh gốc luôn là trạng thái nghỉ.
// Phép xoay được vẽ thẳng trên canvas (không dùng CSS 3D) nên trên mọi trình duyệt (Safari iPhone, Chrome Android,
// máy tính) tranh đều xoay tại chỗ như nhau; đổi cỡ khung nhìn mà tranh không đổi cỡ (thanh địa chỉ iPhone ẩn/hiện
// khi cuộn, bàn phím bật lên) thì hiệu ứng chạy tiếp, không khởi động lại.
// v15.4: canvas không mang CSS filter (Safari iPhone có thể không vẽ lại canvas đang có filter): bóng đổ của tranh vẽ ngay
// trên canvas – mỗi nhịp vẽ vào canvas đệm rồi chép sang canvas hiện kèm bóng (shadowBlur) theo đúng bóng của ảnh gốc.
export function vortexStrength(elapsed) {
  const position=elapsed%7000;
  return position<1100 ? 0 : Math.sin((position-1100)/5900*Math.PI)**2;
}

const PHOI_CANH=900;   // tương đương CSS perspective(900px)
const VIEN=.22;        // canvas rộng hơn tranh mỗi phía 22%: phần tranh gần mắt khi xoay và hạt bay ra không bị cắt
const MO_RONG=1+2*VIEN;

const coDo=img=>img.offsetWidth+'x'+img.offsetHeight;

// "drop-shadow(rgba(33, 5, 17, 0.333) 0px 14px 18px)" (màu đứng trước hoặc sau) → bóng tính theo điểm ảnh của canvas
function bocBong(f, ratio) {
  const m=/drop-shadow\(((?:[^()]|\([^()]*\))*)\)/i.exec(f || '');
  if (!m) return null;
  const mau=(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/i.exec(m[1]) || [''])[0];
  const so=(m[1].replace(mau,'').match(/-?[\d.]+px/g) || []).map(parseFloat);
  if (!mau || so.length<2) return null;
  return { mau, x:so[0]*ratio, y:so[1]*ratio, mo:(so[2] || 0)*ratio };
}
// Chuẩn bị canvas cho một tranh (ô bố cục giữ đúng cỡ tranh, phần vẽ phủ rộng hơn quanh tâm tranh).
// Trả về null khi tranh chưa nạp xong hoặc chưa hiện.
function chuanBi(img, canvas) {
  if (!img.complete || !img.naturalWidth) return null;
  const w=img.offsetWidth, h=img.offsetHeight;
  if (!w || !h) return null;
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  const ratio=Math.min(devicePixelRatio || 1,2);
  const W=w*MO_RONG, H=h*MO_RONG;
  canvas.width=Math.round(W*ratio); canvas.height=Math.round(H*ratio);
  canvas.style.width=w+'px'; canvas.style.height=h+'px';
  canvas.style.transform='scale('+MO_RONG+')';
  // không để CSS filter trên canvas; bóng đổ vẽ trên canvas (veKhung) theo bóng CSS của ảnh gốc
  const bong=bocBong(getComputedStyle(img).filter, ratio);
  canvas.style.filter='none'; canvas.style.objectFit='fill';
  const dem=document.createElement('canvas'); dem.width=canvas.width; dem.height=canvas.height;
  const dctx=dem.getContext('2d');
  if (!dctx) return null;
  const nw=img.naturalWidth, nh=img.naturalHeight, scale=Math.min(w/nw,h/nh);
  const iw=nw*scale, ih=nh*scale, ox=(W-iw)/2, oy=(H-ih)/2;
  const source=document.createElement('canvas');
  source.width=nw; source.height=nh;
  const sctx=source.getContext('2d');
  sctx.drawImage(img,0,0);
  let alpha=null; try { alpha=sctx.getImageData(0,0,nw,nh).data; } catch {}
  // máy cảm ứng: giới hạn số hạt (~2.200) để điện thoại chạy mượt
  let step=Math.max(3,Math.ceil(Math.max(w,h)/98));
  if (matchMedia('(pointer: coarse)').matches) step=Math.max(step,Math.ceil(Math.sqrt(iw*ih/2200)));
  const ss=step/scale, pieces=[];
  for (let y=0;y<ih;y+=step) for (let x=0;x<iw;x+=step) {
    const sx=x/scale, sy=y/scale;
    if (alpha) {
      const cx=Math.min(nw-1,Math.round(sx+ss/2)), cy=Math.min(nh-1,Math.round(sy+ss/2));
      if (alpha[(cy*nw+cx)*4+3]<8) continue;
    }
    const seed=Math.sin(x*12.9898+y*78.233)*43758.5453;
    const n=seed-Math.floor(seed), a=n*Math.PI*2;
    pieces.push({x:ox+x, y:oy+y, sx, sy, vx:Math.cos(a)*w*.24, vy:Math.sin(a)*h*.27-h*.08, delay:.36*n});
  }
  return { ctx, dem, dctx, bong, ratio, w, h, W, H, scale, iw, ih, ox, oy, source, step, ss, pieces, co: w+'x'+h };
}

// Vẽ một khung của hiệu ứng tại thời điểm elapsed (ms trong chu kỳ 7 giây).
function veKhung(s, elapsed) {
  const { dctx:ctx, ratio, W, H, source, iw, ih, ox, oy, step, ss, pieces }=s;
  const t=Math.max(0,(elapsed-1100)/5900), turn=t*t*(3-2*t), wave=vortexStrength(elapsed);
  const goc=turn*Math.PI*2, c=Math.cos(goc), sn=Math.sin(goc), cx=W/2, cy=H/2;
  const k=u=>PHOI_CANH/(PHOI_CANH+u*sn);   // hệ số phối cảnh của đường dọc cách trục u (px)
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.globalAlpha=1;
  if (wave<.04) {
    // cả tranh: cắt thành các dải dọc, mỗi dải co theo phối cảnh (mặt sau hiện ngược như CSS rotateY)
    const n=Math.max(24,Math.min(160,Math.ceil(iw/2.5))), sw=source.width/n;
    for (let i=0;i<n;i++) {
      const u0=ox+iw*i/n-cx, u1=ox+iw*(i+1)/n-cx, km=k((u0+u1)/2);
      const x0=cx+u0*c*k(u0), x1=cx+u1*c*k(u1), d=x1-x0;
      if (Math.abs(d)<.02) continue;
      const dir=d<0?-1:1;
      ctx.setTransform(ratio*dir,0,0,ratio,ratio*x0,0);
      ctx.drawImage(source,sw*i,0,sw,source.height,-.3,cy+(oy-cy)*km,Math.abs(d)+.6,ih*km);
    }
  } else {
    // vỡ hạt: từng hạt bay trên mặt tranh rồi được chiếu theo cùng góc xoay
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const ac=Math.abs(c);
    for (const p of pieces) {
      const q=Math.max(0,(wave-p.delay)/(1-p.delay));
      if (q>=1) continue;
      const size=(step+.45)*(1-.88*q);
      const u=p.x+p.vx*q+size/2-cx, v=p.y+p.vy*q+size/2-cy, kk=k(u);
      const dw=size*ac*kk;
      if (dw<.05) continue;
      const dh=size*kk;
      ctx.globalAlpha=(1-q)**1.15;
      ctx.drawImage(source,p.sx,p.sy,ss,ss,cx+u*c*kk-dw/2,cy+v*kk-dh/2,dw,dh);
    }
    ctx.globalAlpha=1;
  }
  // chép khung vừa vẽ sang canvas đang hiện, kèm bóng đổ
  const hien=s.ctx, b=s.bong;
  hien.setTransform(1,0,0,1,0,0);
  hien.clearRect(0,0,hien.canvas.width,hien.canvas.height);
  if (b) { hien.shadowColor=b.mau; hien.shadowOffsetX=b.x; hien.shadowOffsetY=b.y; hien.shadowBlur=b.mo; }
  hien.drawImage(s.dem,0,0);
  if (b) { hien.shadowColor='rgba(0,0,0,0)'; hien.shadowOffsetX=0; hien.shadowOffsetY=0; hien.shadowBlur=0; }
}

// Tranh màn đăng nhập (ảnh .signin-art + canvas .art-pieces trong .signin-brand) và nút Tạm dừng chuyển động.
export function animateArtwork(root) {
  const panel=root.querySelector('.signin-brand');
  const art=panel?.querySelector('.signin-art');
  const canvas=panel?.querySelector('canvas');
  const control=panel?.querySelector('.motion-control');
  if (!art || !canvas || !canvas.getContext || !control) return () => {};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const start=performance.now();
  let paused=false, frame=0, last=-100, state=null;
  function settle() {
    cancelAnimationFrame(frame); frame=0;
    panel.classList.remove('art-in-motion');
  }
  function draw(time) {
    frame=requestAnimationFrame(draw);
    if (time-last<31) return;
    last=time;
    const elapsed=(time-start)%7000;
    if (elapsed<1100) { panel.classList.remove('art-in-motion'); return; }
    if (!state) { state=chuanBi(art,canvas); if (!state) return; }
    veKhung(state,elapsed);
    panel.classList.add('art-in-motion');
  }
  function schedule() {
    settle();
    if (!paused && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function sync() {
    control.hidden=false;
    control.setAttribute('aria-pressed',String(paused));
    control.querySelector('span').textContent=paused?'Bật chuyển động':'Tạm dừng chuyển động';
    schedule();
  }
  const toggle=()=>{ paused=!paused; sync(); };
  const preference=()=>{ paused=reduced.matches; sync(); };
  const loaded=()=>{ state=null; schedule(); };
  const resized=()=>{ if (state && state.co!==coDo(art)) { state=null; schedule(); } };
  control.addEventListener('click',toggle);
  art.addEventListener('load',loaded);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener?.('change',preference);
  window.addEventListener('resize',resized);
  sync();
  return ()=>{
    settle();
    control.removeEventListener('click',toggle);
    art.removeEventListener('load',loaded);
    document.removeEventListener('visibilitychange',schedule);
    reduced.removeEventListener?.('change',preference);
    window.removeEventListener('resize',resized);
  };
}

// Cùng hiệu ứng cho mọi tranh minh họa trong trang (đầu trang, tiêu đề, khung trống, giới thiệu biểu đồ).
// Khi chuyển động, ảnh tạm ẩn (display:none) và canvas mang đúng lớp CSS của ảnh hiện vào đúng chỗ đó.
const ILLUSTRATIONS='.hero-art,.title-art,.empty-art,.vizIntro img';
export function animateIllustrations(root) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const items=[]; let frame=0, last=-100; const start=performance.now();
  for (const img of root.querySelectorAll(ILLUSTRATIONS)) {
    if (img.tagName!=='IMG') continue;
    const canvas=document.createElement('canvas');
    canvas.className=img.className+' art-canvas';
    canvas.setAttribute('aria-hidden','true');
    canvas.hidden=true;
    img.after(canvas);
    items.push({ img, canvas, state:null, motion:false });
  }
  if (!items.length) return () => {};
  function show(it,motion) {
    if (it.motion===motion) return;
    it.motion=motion;
    it.img.style.display=motion?'none':'';
    it.canvas.hidden=!motion;
  }
  const onScreen=it=>{ const r=(it.motion?it.canvas:it.img).getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth; };
  function draw(time) {
    frame=requestAnimationFrame(draw);
    if (time-last<31) return;
    last=time;
    const elapsed=(time-start)%7000;
    for (const it of items) {
      if (!it.img.isConnected) continue;
      if (elapsed<1100 || !onScreen(it)) { show(it,false); continue; }
      if (!it.state) { show(it,false); it.state=chuanBi(it.img,it.canvas); if (!it.state) continue; }
      veKhung(it.state,elapsed);
      show(it,true);
    }
  }
  // Giống tranh đăng nhập: luôn chuyển động theo yêu cầu của Ban; chỉ dừng khi người dùng bật "giảm chuyển động" trong lúc đang mở trang.
  let paused=false;
  function stop() { cancelAnimationFrame(frame); frame=0; for (const it of items) show(it,false); }
  function schedule() {
    stop();
    if (paused || document.hidden) return;
    frame=requestAnimationFrame(draw);
  }
  const preference=()=>{ paused=reduced.matches; schedule(); };
  // chỉ đo lại tranh thực sự đổi cỡ (ảnh đang ẩn khi chuyển động thì hiện lại để đo)
  const resized=()=>{
    for (const it of items) {
      if (!it.state) continue;
      const dang=it.motion;
      if (dang) show(it,false);
      if (it.state.co!==coDo(it.img)) it.state=null;
      if (dang && it.state) show(it,true);
    }
  };
  const loaded=e=>{ const it=items.find(x=>x.img===e.target); if (it) { show(it,false); it.state=null; } };
  for (const it of items) it.img.addEventListener('load',loaded);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener?.('change',preference);
  window.addEventListener('resize',resized);
  schedule();
  return ()=>{
    stop();
    for (const it of items) { it.img.removeEventListener('load',loaded); it.canvas.remove(); }
    document.removeEventListener('visibilitychange',schedule);
    reduced.removeEventListener?.('change',preference);
    window.removeEventListener('resize',resized);
  };
}

if (typeof document!=='undefined' && !document.querySelector('#cloud-app')) animateArtwork(document);
