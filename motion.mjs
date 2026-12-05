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
    const columns=Math.min(30,Math.max(12,Math.ceil(width/28))), rows=Math.min(30,Math.max(8,Math.ceil(height/28)));
    const w=width/columns, h=height/rows;
    const centerX=width/2,centerY=height/2,radius=Math.hypot(centerX,centerY);
    const pieces=Array.from({length:columns*rows},(_,i)=>{
      const x=i%columns*w, y=Math.floor(i/columns)*h;
      const dx=x+w/2-centerX,dy=y+h/2-centerY;
      const distance=Math.hypot(dx,dy);
      return {dx,dy,sx:(x-offsetX)/scale,sy:(y-offsetY)/scale,delay:.15*distance/radius};
    });
    const start=performance.now();
    function draw(time) {
      const wave=vortexStrength(time-start);
      if (!wave) {
        panel.classList.remove('art-in-motion');
        frame=requestAnimationFrame(draw);
        return;
      }
      context.clearRect(0,0,width,height);
      for (const p of pieces) {
        const spread=Math.max(0,(wave-p.delay)/(1-p.delay));
        const angle=spread*(Math.PI*2-p.delay*3);
        const pull=1-.53*spread;
        const cx=centerX+(p.dx*Math.cos(angle)-p.dy*Math.sin(angle))*pull;
        const cy=centerY+(p.dx*Math.sin(angle)+p.dy*Math.cos(angle))*pull;
        context.globalAlpha=(1-spread)**1.35;
        const shrink=1-.42*spread;
        context.drawImage(source,p.sx,p.sy,(w+.8)/scale,(h+.8)/scale,
          cx-w*shrink/2,cy-h*shrink/2,(w+.8)*shrink,(h+.8)*shrink);
      }
      context.globalAlpha=1;
      panel.classList.add('art-in-motion');
      frame=requestAnimationFrame(draw);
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
