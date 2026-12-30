'use strict';
const one=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const topBar=one('header'),menu=one('nav'),burger=one('#burger');
function toggleMenu(open){
  menu.classList.toggle('visible',open);
  topBar.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',String(open));
}
burger.onclick=()=>{const open=!menu.classList.contains('visible');toggleMenu(open);if(open) menu.querySelector('a').focus()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('visible')){toggleMenu(false);burger.focus()}});
document.addEventListener('click',e=>{if(!burger.contains(e.target))toggleMenu(false)});
topBar.addEventListener('focusout',e=>{if(e.relatedTarget&&!topBar.contains(e.relatedTarget))toggleMenu(false)});
const anchors=all('nav a');
function trackHeader(){
  topBar.classList.toggle('solid',scrollY>35);
  const sections=anchors.filter(a=>one(a.hash).getBoundingClientRect().top<=150);
  const active=sections.find(a=>a.hash===location.hash && Math.abs(one(a.hash).getBoundingClientRect().top-one(sections[sections.length-1].hash).getBoundingClientRect().top)<5)||sections.pop();
  anchors.forEach(a=>a.classList.toggle('active',a===active));
}
addEventListener('hashchange',trackHeader);
addEventListener('scroll',trackHeader,{passive:true});trackHeader();
const strip=one('.track'),cards=all('.track article'),dots=all('[data-item]'), stage=one('.showcase');
const count=cards.length,mod=n=>((n%count)+count)%count;
const offset=(i,n)=>mod(i-n+count/2)-count/2;
let pos=0, goal=0, active=-1, drag=null, blockUntil=0, fanFrame=0, prevTime=0;
const panel=one('.caseInfo'), readCase=one('.readCase');
const names=cards.map(c=>c.querySelector('.caseTitle').textContent);
const mobile=matchMedia('(max-width:670px)');
cards.forEach((card,i)=>{
  card.querySelector('img').draggable=false;
  card.querySelector('button').removeAttribute('data-modal');
  card.querySelector('button').removeAttribute('aria-haspopup');
  card.querySelector('button').onclick=()=>{
    if(i===active) readCase.click();
    else select(goal+offset(i,goal));
  };
});
function caption(i){
  if(active===i)return;
  active=i;
  panel.querySelector('h3').textContent=names[i];
  panel.querySelector('p').textContent=cards[i].querySelector('p').textContent;
  one('.position').textContent=('0'+(i+1)).slice(-2)+' / 0'+count;
  readCase.dataset.modal='case'+i;
  readCase.setAttribute('aria-label','Смотреть проект '+names[i]);
  if(!reduced.matches)panel.animate([{opacity:.55,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:380,easing:'ease-out'});
  dots.forEach((b,j)=>{b.classList.toggle('on',i===j);b.setAttribute('aria-pressed',String(i===j))});
  cards.forEach((c,j)=>{
    const b=c.querySelector('button');
    b.tabIndex=i===j?0:-1;
    b.setAttribute('aria-label',(i===j?'Открыть проект ':'Показать проект ')+names[j]);
    c.classList.toggle('front',j===i);
  });
}
function paint(){
  const narrow=mobile.matches;
  cards.forEach((card,i)=>{
    const d=offset(i,pos),a=Math.abs(d), f=Math.min(1,a);
    const x=(narrow?27:51)*Math.tanh(1.37*d)+d*(narrow?4:9);
    const scale=1-.145*f-.065*Math.max(0,a-1);
    card.style.transform='translate3d('+x+'%,'+(f*4+Math.max(0,a-1)*3)+'%,0) rotate('+(d*(narrow?5:6))+'deg) scale('+scale+')';
    card.style.zIndex=String(100-Math.round(30*a));
    card.style.opacity=String(Math.max(0,Math.min(1,(2.57-a)*1.8)));
    card.style.pointerEvents=a>2.25?'none':'auto';
    card.style.setProperty('--shade',Math.min(.76,a*.43));
  });
}
function run(t){
  fanFrame=0;
  const dt=prevTime?Math.min(t-prevTime,40):16;prevTime=t;
  pos+=(goal-pos)*(1-Math.exp(-dt/93));
  if(Math.abs(goal-pos)<.001||reduced.matches)pos=goal;
  paint();
  if(pos!==goal)fanFrame=requestAnimationFrame(run);else prevTime=0;
}
function select(n,focus=false){
  goal=n;caption(mod(n));
  if(!fanFrame)fanFrame=requestAnimationFrame(run);
  if(focus)cards[active].querySelector('button').focus({preventScroll:true});
}
caption(0);paint();
dots.forEach((b,i)=>b.onclick=()=>select(goal+offset(i,goal)));
stage.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(!['Home','End','ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  select(e.key==='Home'?goal+offset(0,goal):e.key==='End'?goal+offset(count-1,goal):goal+(e.key==='ArrowRight'?1:-1),true);
});
stage.addEventListener('click',e=>{
  if(e.detail&&performance.now()<blockUntil){e.preventDefault();e.stopImmediatePropagation()}
},true);
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||drag)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,start:performance.now(),moved:false,span:Math.max(160,cards[0].offsetWidth*.57)};
});
stage.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved){
    if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){drag=null;return}
    if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.14)return;
    cancelAnimationFrame(fanFrame);fanFrame=0;prevTime=0;
    drag.moved=true;drag.origin=pos;
    stage.classList.add('grabbing');stage.setPointerCapture(e.pointerId);
  }
  drag.dx=dx;
  if(!reduced.matches){
    pos=drag.origin-Math.max(-1,Math.min(1,dx/drag.span))*.92;
    paint();
  }
});
function release(e){
  if(!drag||drag.id!==e.pointerId)return;
  if(e.type==='lostpointercapture'&&e.target!==stage)return;
  const d=drag;drag=null;
  if(!d.moved)return;
  stage.classList.remove('grabbing');blockUntil=performance.now()+340;
  const dist=Math.abs(d.dx);
  const change=e.type==='pointerup'&&(dist>Math.min(d.span*.19,50)||(dist>16&&dist/(performance.now()-d.start)>.32));
  select(goal-(change?Math.sign(d.dx):0));
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,release);
window.addEventListener('pointerup',release);
let lastWheel=0,travel=0,locked=false;
stage.addEventListener('wheel',e=>{
  const dx=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
  if(drag||e.ctrlKey||!dx||(!e.shiftKey&&Math.abs(dx)<=Math.abs(e.deltaY)*1.25))return;
  if(e.cancelable)e.preventDefault();
  const t=performance.now();
  if(t-lastWheel>145||travel*dx<0){travel=0;locked=false}
  lastWheel=t;travel+=dx*(e.deltaMode===1?16:1);
  if(!locked&&Math.abs(travel)>32){locked=true;select(goal+Math.sign(travel))}
},{passive:false});
addEventListener('resize',()=>{paint();if(innerWidth>800)toggleMenu(false);trackHeader()});

const reel=one('video');
all('[data-modal]').forEach(b=>b.onclick=()=>{
  const dialog=document.getElementById(b.dataset.modal);
  dialog.querySelectorAll('img').forEach(img=>img.loading='eager');
  dialog.showModal();dialog.scrollTop=0;
  if(dialog.id==='reel')reel.play().catch(()=>{});
});
all('dialog').forEach(d=>{
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
  });
  d.addEventListener('close',()=>{if(d.id==='reel'){reel.pause();reel.currentTime=0}});
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)reel.pause()});
const jewel=one('.jewel'),examples=[
 [one('.example').textContent,one('.seeExample').textContent,0],
 ['Для Натальи я показал на первом экране, что предприниматель узнает о своём бизнесе за одну встречу.','Сайт Натальи Исаковой',2],
 ['Катерина вспоминает Москву. На несколько секунд вместо окна видеосвязи мы видим город её глазами.','Интервью с Катериной',1]
];
all('.facets button').forEach((tab,i)=>tab.onclick=()=>{
  jewel.dataset.choice=i;
  all('.facets button').forEach(b=>b.setAttribute('aria-pressed',String(tab===b)));
  one('.example').textContent=examples[i][0];
  const see=one('.seeExample');
  see.textContent=examples[i][1];see.dataset.modal='case'+examples[i][2];
  if(!reduced.matches){
    [one('.example'),see].forEach(el=>el.animate([{opacity:.1,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:480,easing:'ease-out'}));
    one('.lightbox').animate([{filter:'brightness(1)'},{filter:'brightness(1.24)'},{filter:'brightness(1)'}],{duration:750});
  }
});
jewel.addEventListener('pointermove',e=>{
  if(reduced.matches||e.pointerType!=='mouse')return;
  const r=jewel.getBoundingClientRect();
  jewel.style.setProperty('--mx',((e.clientX-r.left)/r.width-.5)*16+'px');
  jewel.style.setProperty('--my',((e.clientY-r.top)/r.height-.5)*14+'px');
});
jewel.onpointerleave=()=>{jewel.style.removeProperty('--mx');jewel.style.removeProperty('--my')};
if('IntersectionObserver' in window){
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const el=entry.target;
      if(el===jewel)jewel.classList.toggle('sparkle',entry.isIntersecting);
      if(!entry.isIntersecting||el.dataset.shown)continue;
      el.dataset.shown='yes';
      if(el!==jewel)reveal.unobserve(el);
      if(!reduced.matches)el.animate([{opacity:.18,transform:el===jewel?'translateY(24px) scale(.93)':'translateY(18px)'},{opacity:1,transform:'none'}],{duration:el===jewel?1250:720,easing:'cubic-bezier(.15,.7,.2,1)'});
    }
  },{threshold:.04});
  all('.offer,.story>*,.jewel,#faq,.contact').forEach(el=>reveal.observe(el));
}
if(['#content','#client-path'].includes(location.hash))location.replace('studio.html'+location.hash);


all('[data-option]').forEach(b=>b.onclick=()=>{
  const el=document.getElementById(b.dataset.option);
  b.closest('dialog').close();
  el.open=true;
  el.querySelector('summary').focus({preventScroll:true});
  requestAnimationFrame(()=>el.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'}));
});
all('details').forEach(el=>{
  const label=el.querySelector('summary');
  let movement;
  label.addEventListener('click',e=>{
    if(reduced.matches||!el.animate)return;
    e.preventDefault();
    const h=el.getBoundingClientRect().height;
    const opening=movement?!movement.opening:!el.open;
    movement?.cancel();
    el.open=true;
    el.style.overflow='clip';
    const end=opening?el.offsetHeight:label.offsetHeight;
    movement=el.animate([{height:h+'px'},{height:end+'px'}],{duration:opening?420:305,easing:'cubic-bezier(.22,.7,.18,1)'});
    movement.opening=opening;
    movement.onfinish=()=>{el.open=opening;el.style.overflow='';movement=null};
  });
});
