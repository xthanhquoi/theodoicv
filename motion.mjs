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

if (typeof document!=='undefined' && !document.querySelector('#cloud-app')) animateArtwork(document);
