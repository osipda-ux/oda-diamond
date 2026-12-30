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
const strip=one('.track'),cards=all('article'),dots=all('[data-item]');
const step=()=>cards[1].offsetLeft-cards[0].offsetLeft;
const current=()=>Math.round(strip.scrollLeft/step());
function select(i){
  const max=Math.round((strip.scrollWidth-strip.clientWidth)/step());
  const target=i<0?max:i>max?0:i;
  strip.scrollTo({left:step()*target,behavior:reduced.matches?'auto':'smooth'});
}
function mark(){
  const index=current(),count=strip.clientWidth>step()*1.5?2:1;
  dots.forEach((b,i)=>{const on=i>=index&&i<index+count;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
}
strip.addEventListener('scroll',mark,{passive:true});
addEventListener('resize',()=>{mark();if(innerWidth>800)toggleMenu(false);trackHeader()});mark();
all('[data-direction]').forEach(b=>b.onclick=()=>select(current()+Number(b.dataset.direction)));
dots.forEach((b,i)=>b.onclick=()=>select(Math.min(i,Math.round((strip.scrollWidth-strip.clientWidth)/step()))));
strip.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();strip.focus({preventScroll:true});select(current()+(e.key==='ArrowRight'?1:-1));
});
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
function loadDiamond(){
  const js=document.createElement('script');js.src='diamond.js';document.head.append(js);
}
if('IntersectionObserver' in window){
  const obs=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      obs.unobserve(entry.target);
      if(entry.target.id==='diamond')loadDiamond();
      else if(!reduced.matches)entry.target.animate([{opacity:.32,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:570,easing:'cubic-bezier(.15,.7,.2,1)'});
    }
  },{rootMargin:'0px 0px 55px'});
  all('#diamond,.offer,.bottom section,.contact').forEach(el=>obs.observe(el));
}else loadDiamond();
if(['#content','#client-path'].includes(location.hash))location.replace('studio.html'+location.hash);

