(function(){
const root=document.documentElement;
try{const preference=localStorage.getItem("aleksura-site-theme");root.dataset.theme=preference|| (matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");}catch{}
const theme=document.querySelector("#theme");
function themeLabel(){if(theme){const light=root.dataset.theme==="light";theme.setAttribute("aria-label",light?"Включить тёмную тему":"Включить светлую тему");theme.title=theme.getAttribute("aria-label");theme.textContent=light?"☾":"☀";}}
themeLabel();theme?.addEventListener("click",()=>{root.dataset.theme=root.dataset.theme==="light"?"dark":"light";try{localStorage.setItem("aleksura-site-theme",root.dataset.theme);}catch{}themeLabel()});
const status=document.querySelector("#copy-status");
document.querySelectorAll("[data-copy]").forEach(btn=>btn.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(btn.dataset.copy);if(status)status.textContent="SHA-256 скопирован";btn.textContent="Скопировано";setTimeout(()=>btn.textContent="Копировать SHA-256",1700);}catch{if(status)status.textContent="Не удалось скопировать. Выделите код вручную.";}}));
document.querySelectorAll("[data-filter]").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll("[data-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));document.querySelectorAll("[data-release]").forEach(c=>c.hidden=btn.dataset.filter!=="all"&&btn.dataset.filter!==c.dataset.release);}));
})();
(function(){
const preview=document.querySelector('.studio-preview');
if(preview){
  const selection=preview.querySelectorAll('[data-view]'), panes=preview.querySelectorAll('[data-pane]');
  selection.forEach(b=>b.addEventListener('click',()=>{
    preview.dataset.demo=b.dataset.view;
    selection.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    panes.forEach(x=>x.hidden=x.dataset.pane!==b.dataset.view);
  }));
  const toggle=preview.querySelector('.demo-toggle'), time=preview.querySelector('#demo-time');
  let seconds=36, stamp=performance.now(), running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function setPlaying(value){
    running=value; preview.dataset.playing=String(value); stamp=performance.now();
    toggle.setAttribute('aria-pressed',String(value));toggle.setAttribute('aria-label',value?'Приостановить анимацию':'Продолжить анимацию');
  }
  setPlaying(running);
  toggle.addEventListener('click',()=>setPlaying(!running));
  const tick=()=>{if(running && !document.hidden && preview.dataset.demo==='player'){const now=performance.now();seconds=Math.min(228,seconds+(now-stamp)/1000);const t=Math.floor(seconds);time.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');if(seconds>=228)setPlaying(false);}stamp=performance.now();};
  setInterval(tick,500);
  document.addEventListener('visibilitychange',()=>stamp=performance.now());
}
if('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches){
 const elements=[...document.querySelectorAll('[data-reveal]')];
 document.documentElement.classList.add('motion-ready');
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('shown');observer.unobserve(e.target)}}),{rootMargin:'0px 0px -28px 0px',threshold:.03});
 elements.forEach(e=>observer.observe(e));
}
})();
(function(){
 const canvas=document.querySelector('#spectral-field');
 if(!canvas)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let w=0,h=0,scale=1,visible=true,frame=0,pointX=.5,pointY=.5,tx=.5,ty=.5,t0=performance.now();
 const isLight=()=>document.documentElement.dataset.theme==='light';
 const resize=()=>{const r=canvas.getBoundingClientRect();w=r.width;h=r.height;scale=Math.min(1.5,devicePixelRatio||1);canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);ctx.setTransform(scale,0,0,scale,0,0);render(0);};
 function render(t){
   ctx.clearRect(0,0,w,h);
   const light=isLight(), mid=h*.6, amp=Math.min(h*.26,240), len=76;
   pointX+=(tx-pointX)*.035;pointY+=(ty-pointY)*.035;
   const palette=light?['#007f83','#2e72ab','#3086a0']:['#47e6c3','#579dec','#747eff'];
   // Multi-layer vector paths. Purely decorative visual rhythm, never represented as live audio.
   for(let layer=0;layer<8;layer++){
     ctx.beginPath();const phase=layer*.42;
     for(let i=0;i<=len;i++){
       const u=i/len,x=u*w;const envelope=Math.pow(Math.sin(Math.PI*u),.9);
       const y=mid+Math.sin(u*13+phase+t*.00013)*amp*envelope*.35+Math.sin(u*28-phase-t*.00019)*amp*.20*envelope+(layer-3.5)*13+Math.sin(u*6+phase)*amp*.26*(pointY-.5);
       if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
     }
     const color=palette[layer%3];ctx.strokeStyle=color;ctx.globalAlpha=light?.20:.27;ctx.lineWidth=layer===3?2.0:1;ctx.shadowBlur=light?0:16;ctx.shadowColor=color;ctx.stroke();
   }
   ctx.shadowBlur=0;
   const n=Math.max(32,Math.min(100,Math.round(w/12)));
   for(let i=0;i<n;i++){
     const u=i/(n-1),x=u*w;const envelope=Math.pow(Math.sin(Math.PI*u),.55);const value=Math.abs(Math.sin(u*45+t*.00055)+Math.sin(u*73-t*.00046))*.5;
     const ht=10+amp*.72*value*envelope;const y=mid+(Math.sin(u*10+t*.00011)*amp*.1);
     const g=ctx.createLinearGradient(x,y-ht,x,y+ht);g.addColorStop(0,light?'#009c9000':'#8bffe500');g.addColorStop(.5,palette[i%3]);g.addColorStop(1,light?'#009c9000':'#8bffe500');
     ctx.globalAlpha=light?.22:.34;ctx.fillStyle=g;ctx.fillRect(x-1.1,y-ht,2.2,ht*2);
   }
   // Deterministic particles avoid random flicker and preserve low CPU use.
   for(let i=0;i<44;i++){
      const x=((i*131.37+t*.013*(1+i%3))%Math.max(w,1)),y=(i*89.13%Math.max(h,1)) + Math.sin(t*.001+i)*10;
      const d=Math.abs(x-w*pointX)/w;ctx.globalAlpha=light?.15:.20+(.2*(1-d));ctx.fillStyle=palette[i%3];ctx.beginPath();ctx.arc(x,y,(i%4===0?1.8:.8),0,Math.PI*2);ctx.fill();
   }
   ctx.globalAlpha=1;
 }
 function loop(t){frame=0;render(t-t0);if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(loop)}
 function sync(){if(frame)cancelAnimationFrame(frame);frame=0;if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(loop);else render(0)}
 resize();window.addEventListener('resize',resize,{passive:true});canvas.parentElement.addEventListener('pointermove',e=>{if(motion.matches)return;let b=canvas.getBoundingClientRect();tx=(e.clientX-b.left)/w;ty=(e.clientY-b.top)/h},{passive:true});
 if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()},{threshold:.01}).observe(canvas);
 document.addEventListener('visibilitychange',sync);motion.addEventListener('change',sync);document.querySelector('#theme')?.addEventListener('click',()=>render(0));sync();
 const tabs=[...document.querySelectorAll('[data-view]')];
 function select(name){tabs.find(t=>t.dataset.view===name)?.click()}
 document.querySelectorAll('[data-story-select]').forEach(b=>b.addEventListener('click',()=>{select(b.dataset.storySelect);if(innerWidth<=730)document.querySelector('.experience-stage').scrollIntoView({behavior:motion.matches?'auto':'smooth',block:'start'})}));
 if('IntersectionObserver'in window){
    const observer=new IntersectionObserver(es=>{if(innerWidth>730)es.forEach(e=>{if(e.isIntersecting)select(e.target.dataset.story)})},{rootMargin:'-32% 0px -38% 0px'});
    document.querySelectorAll('[data-story]').forEach(e=>observer.observe(e));
 }
})();
