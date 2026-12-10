export function setupWatch(stage, { loadMore, language, onIndex }) {
  let closed = false, active = null, busy = false, count = 0;
  const watched = new Set(), paused = new WeakSet();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const allowAuto = () => !reduced.matches && !navigator.connection?.saveData && !document.hidden;
  const frames = () => [...stage.querySelectorAll('.reel')];
  function size() {
    if (closed || !stage.isConnected) return;
    const dock = document.getElementById('socialNav');
    const bottom = dock && matchMedia('(max-width:740px)').matches ? dock.getBoundingClientRect().height : 0;
    const height = window.visualViewport?.height || innerHeight;
    const available = Math.floor(height - Math.max(0,stage.getBoundingClientRect().top) - bottom - (bottom ? 0 : 15));
    stage.style.setProperty('--reel-h',Math.max(210,Math.min(850,available))+'px');
  }
  function sync(v) {
    const el = v.closest('.reel'), play = el?.querySelector('.reel-toggle'), sound = el?.querySelector('.reel-sound');
    if (!el || !play || !sound) return;
    el.classList.toggle('playing', !v.paused);play.setAttribute('aria-label',language(v.paused?'startVideo':'pauseVideo'));
    play.setAttribute('aria-pressed',String(!v.paused));sound.setAttribute('aria-label',language(v.muted?'soundOn':'soundOff'));
    sound.setAttribute('aria-pressed',String(!v.muted));sound.classList.toggle('muted',v.muted);
  }
  function activate(el) {
    if (closed || !el) return;
    active = el;
    const all = frames(), index = all.indexOf(el);
    for (const line of all){const v=line.querySelector('video');if(!v)continue;if(line!==el||document.hidden){if(!v.paused)v.pause();}else if(allowAuto()&&!paused.has(v))v.play().catch(()=>sync(v));}
    onIndex(index,all.length);
    if(index>=all.length-2&&!busy){busy=true;Promise.resolve(loadMore()).then(register).catch(()=>{}).finally(()=>busy=false);}
  }
  const observer = new IntersectionObserver(entries=>{if(closed)return;const best=entries.filter(e=>e.isIntersecting&&e.intersectionRatio>=.66).sort((a,b)=>b.intersectionRatio-a.intersectionRatio)[0];
    for(const e of entries){if(!e.isIntersecting){const v=e.target.querySelector('video');if(v&&!v.paused)v.pause();}}
    if(best)activate(best.target);
  },{root:stage,threshold:[0,.66,.88,1]});
  function register() {
    if(closed)return;const all=frames();for(const el of all){if(watched.has(el))continue;watched.add(el);observer.observe(el);const v=el.querySelector('video');if(!v)continue;
      v.muted=true;v.loop=true;v.playsInline=true;
      const play=el.querySelector('.reel-toggle'),sound=el.querySelector('.reel-sound');
      play.onclick=()=>{if(v.paused){paused.delete(v);v.play().catch(()=>sync(v));}else{paused.add(v);v.pause();}};
      sound.onclick=()=>{v.muted=!v.muted;if(!v.muted&&v.paused){paused.delete(v);v.play().catch(()=>{});}sync(v);};
      v.onplay=()=>{for(const row of frames()){const other=row.querySelector('video');if(other&&other!==v&&!other.paused)other.pause();}sync(v);};v.onpause=v.onvolumechange=()=>sync(v);sync(v);
    }count=all.length;onIndex(Math.max(0,all.indexOf(active)),count);
  }
  function step(dir){const all=frames(),h=stage.clientHeight;if(!all.length||!h)return;const i=Math.round(stage.scrollTop/h);stage.scrollTo({top:Math.min(all.length-1,Math.max(0,i+dir))*h,behavior:reduced.matches?'instant':'smooth'});}
  const key=e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest('a,button,input,textarea,select'))return;const d=['ArrowDown','PageDown'].includes(e.key)?1:['ArrowUp','PageUp'].includes(e.key)?-1:0;if(d){e.preventDefault();step(d);}};
  const visibility=()=>{if(document.hidden){for(const v of stage.querySelectorAll('video'))v.pause();}else if(active)activate(active);};
  size();register();stage.addEventListener('keydown',key);window.addEventListener('resize',size);window.visualViewport?.addEventListener('resize',size);document.addEventListener('visibilitychange',visibility);
  return {step,register,dispose(){closed=true;observer.disconnect();for(const v of stage.querySelectorAll('video')){v.onpause=v.onplay=v.onvolumechange=null;v.pause();v.removeAttribute('src');v.load();}stage.removeEventListener('keydown',key);window.removeEventListener('resize',size);window.visualViewport?.removeEventListener('resize',size);document.removeEventListener('visibilitychange',visibility);watched.clear();}};
}
