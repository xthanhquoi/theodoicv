// Keep the original bitmap as the resting and reduced-motion state.
export function vortexStrength(elapsed) {
  const position=elapsed%7000;
  return position<1100 ? 0 : Math.sin((position-1100)/5900*Math.PI)**2;
}

export function animateArtwork(root) {
  const panel=root.querySelector('.signin-brand');
  const art=panel?.querySelector('.signin-art');
  const canvas=panel?.querySelector('canvas');
  const control=panel?.querySelector('.motion-control');
  const context=canvas?.getContext('2d');
  if (!art || !context || !control) return () => {};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=false, frame=0;
  function settle() {
    cancelAnimationFrame(frame);
    panel.classList.remove('art-in-motion');
  }
  function schedule() {
    settle();
    if (!paused && !document.hidden && art.complete && art.naturalWidth) play();
  }
  function play() {
    const {width,height}=art.getBoundingClientRect();
    if (!width || !height) return;
    const ratio=Math.min(devicePixelRatio || 1,1.5);
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    context.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min(width/art.naturalWidth,height/art.naturalHeight);
    const offsetX=(width-art.naturalWidth*scale)*.5, offsetY=(height-art.naturalHeight*scale)*.5;
    const source=document.createElement('canvas');
    source.width=art.naturalWidth;source.height=art.naturalHeight;
    source.getContext('2d').drawImage(art,0,0);
    const step=Math.max(3,Math.ceil(Math.max(width,height)/98));
    const pieces=[];
    for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
      const seed=Math.sin(x*12.9898+y*78.233)*43758.5453;
      const n=seed-Math.floor(seed),a=n*Math.PI*2;
      pieces.push({x,y,sx:(x-offsetX)/scale,sy:(y-offsetY)/scale,
        vx:Math.cos(a)*width*.24,vy:Math.sin(a)*height*.27-height*.08,delay:.36*n});
    }
    const start=performance.now();let last=-100;
    function draw(time){
      frame=requestAnimationFrame(draw);
      if(time-last<31)return;last=time;
      const elapsed=(time-start)%7000,t=Math.max(0,(elapsed-1100)/5900);
      const wave=vortexStrength(elapsed),turn=t*t*(3-2*t);
      canvas.style.transform='perspective(900px) rotateY('+(360*turn)+'deg)';
      if(!t){panel.classList.remove('art-in-motion');return}
      context.clearRect(0,0,width,height);
      context.globalAlpha=1;
      if(wave<.04)context.drawImage(source,offsetX,offsetY,source.width*scale,source.height*scale);
      else for(const p of pieces){
        const k=Math.max(0,(wave-p.delay)/(1-p.delay)),size=(step+.45)*(1-.88*k);
        context.globalAlpha=(1-k)**1.15;
        context.drawImage(source,p.sx,p.sy,step/scale,step/scale,p.x+p.vx*k,p.y+p.vy*k,size,size);
      }
      panel.classList.add('art-in-motion');
    }
    frame=requestAnimationFrame(draw);
  }
  function sync() {
    control.hidden=false;
    control.setAttribute('aria-pressed',String(paused));
    control.querySelector('span').textContent=paused?'Bật chuyển động':'Tạm dừng chuyển động';
    schedule();
  }
  const toggle=()=>{
    paused=!paused;
    sync();
  };
  const preference=()=>{paused=reduced.matches;sync()};
  control.addEventListener('click',toggle);
  art.addEventListener('load',schedule);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',preference);
  window.addEventListener('resize',schedule);
  sync();
  return ()=>{
    settle();
    control.removeEventListener('click',toggle);
    art.removeEventListener('load',schedule);
    document.removeEventListener('visibilitychange',schedule);
    reduced.removeEventListener('change',preference);
    window.removeEventListener('resize',schedule);
  };
}

// Cung hieu ung cho moi tranh minh hoa trong trang (06/12/2026): chu ky 7 giay nhu tranh dang nhap,
// dung yen 1,1 giay, xoay quanh truc dung, vo thanh hat roi tan bien, sau do ghep lai, lap lien tuc.
// Khi chuyen dong, anh tam an (display:none) va canvas mang dung lop CSS cua anh hien vao dung cho do.
const ILLUSTRATIONS='.hero-art,.title-art,.empty-art,.vizIntro img';
export function animateIllustrations(root) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const items=[];let frame=0,last=-100;const start=performance.now();
  for (const img of root.querySelectorAll(ILLUSTRATIONS)) {
    if (img.tagName!=='IMG') continue;
    const canvas=document.createElement('canvas');
    canvas.className=img.className+' art-canvas';
    canvas.setAttribute('aria-hidden','true');
    canvas.hidden=true;
    img.after(canvas);
    items.push({img,canvas,ctx:canvas.getContext('2d'),ready:false,motion:false});
  }
  if (!items.length) return () => {};
  function show(it,motion){
    if (it.motion===motion) return;
    it.motion=motion;
    it.img.style.display=motion?'none':'';
    it.canvas.hidden=!motion;
    if (!motion) it.canvas.style.transform='';
  }
  function measure(it){
    const {img,canvas,ctx}=it;
    it.ready=false;
    if (!img.complete || !img.naturalWidth || it.motion) return;
    const width=img.offsetWidth,height=img.offsetHeight;
    if (!width || !height) return;
    const ratio=Math.min(devicePixelRatio || 1,1.5);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min(width/img.naturalWidth,height/img.naturalHeight);
    const offsetX=(width-img.naturalWidth*scale)*.5,offsetY=(height-img.naturalHeight*scale)*.5;
    const source=document.createElement('canvas');
    source.width=img.naturalWidth;source.height=img.naturalHeight;
    const sctx=source.getContext('2d');sctx.drawImage(img,0,0);
    let alpha=null;try{alpha=sctx.getImageData(0,0,source.width,source.height).data}catch{}
    const step=Math.max(3,Math.ceil(Math.max(width,height)/98));
    const pieces=[];
    for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
      const sx=(x-offsetX)/scale,sy=(y-offsetY)/scale;
      if (alpha) {
        const cx=Math.min(source.width-1,Math.max(0,Math.round(sx+step/scale/2))),cy=Math.min(source.height-1,Math.max(0,Math.round(sy+step/scale/2)));
        if (alpha[(cy*source.width+cx)*4+3]<8) continue;
      }
      const seed=Math.sin(x*12.9898+y*78.233)*43758.5453;
      const n=seed-Math.floor(seed),a=n*Math.PI*2;
      pieces.push({x,y,sx,sy,vx:Math.cos(a)*width*.24,vy:Math.sin(a)*height*.27-height*.08,delay:.36*n});
    }
    Object.assign(it,{width,height,scale,offsetX,offsetY,source,step,pieces,ready:true});
  }
  const onScreen=it=>{const r=(it.motion?it.canvas:it.img).getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
  function draw(time){
    frame=requestAnimationFrame(draw);
    if(time-last<31)return;last=time;
    const elapsed=(time-start)%7000,t=Math.max(0,(elapsed-1100)/5900);
    const wave=vortexStrength(elapsed),turn=t*t*(3-2*t);
    for(const it of items){
      if(!it.img.isConnected)continue;
      if(!it.ready){if(!t)measure(it);continue}
      if(!t||!onScreen(it)){show(it,false);continue}
      const {ctx,canvas,source,scale,step}=it;
      canvas.style.transform='perspective(900px) rotateY('+(360*turn)+'deg)';
      ctx.clearRect(0,0,it.width,it.height);
      ctx.globalAlpha=1;
      if(wave<.04)ctx.drawImage(source,it.offsetX,it.offsetY,source.width*scale,source.height*scale);
      else for(const p of it.pieces){
        const k=Math.max(0,(wave-p.delay)/(1-p.delay)),size=(step+.45)*(1-.88*k);
        ctx.globalAlpha=(1-k)**1.15;
        ctx.drawImage(source,p.sx,p.sy,step/scale,step/scale,p.x+p.vx*k,p.y+p.vy*k,size,size);
      }
      show(it,true);
    }
  }
  // Giong tranh dang nhap: luon chuyen dong theo yeu cau cua Ban; chi dung khi nguoi dung bat "giam chuyen dong" trong luc dang mo trang.
  let paused=false;
  function stop(){cancelAnimationFrame(frame);frame=0;for(const it of items)show(it,false)}
  function schedule(){
    stop();
    if(paused||document.hidden)return;
    frame=requestAnimationFrame(draw);
  }
  const preference=()=>{paused=reduced.matches;schedule()};
  const remeasure=()=>{stop();for(const it of items)it.ready=false;schedule()};
  for(const it of items)it.img.addEventListener('load',remeasure);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',preference);
  window.addEventListener('resize',remeasure);
  schedule();
  return ()=>{
    stop();
    for(const it of items){it.img.removeEventListener('load',remeasure);it.canvas.remove()}
    document.removeEventListener('visibilitychange',schedule);
    reduced.removeEventListener('change',preference);
    window.removeEventListener('resize',remeasure);
  };
}

if (typeof document!=='undefined' && !document.querySelector('#cloud-app')) animateArtwork(document);
