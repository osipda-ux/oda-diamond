'use strict';
document.documentElement.classList.add('js');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Contact links open a prepared conversation. The website itself sends no messages.
document.querySelectorAll('[data-intent]').forEach(link => {
  const message = `Дмитрий, здравствуйте! Хочу обсудить ${link.dataset.intent}.`;
  link.href = `https://t.me/osipda?text=${encodeURIComponent(message)}`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
});

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('.navigation');
function closeMenu(returnFocus = false) {
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Открыть меню');
  navigation.classList.remove('open');
  document.body.classList.remove('menu-open');
  if (returnFocus) menuButton.focus();
}
menuButton.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  navigation.classList.toggle('open', open);
  document.body.classList.toggle('menu-open', open);
});
navigation.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', event => {
  if (menuButton.getAttribute('aria-expanded') !== 'true') return;
  if (event.key === 'Escape') closeMenu(true);
  if (event.key === 'Tab') {
    const links = [...navigation.querySelectorAll('a')];
    const first = links[0], last = links[links.length - 1];
    if (!event.shiftKey && document.activeElement === menuButton) { event.preventDefault(); first.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); menuButton.focus(); }
    else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); menuButton.focus(); }
    else if (event.shiftKey && document.activeElement === menuButton) { event.preventDefault(); last.focus(); }
  }
});
window.matchMedia('(min-width: 601px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

// One-time entrances leave the default document visible, even without JavaScript.
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      if (!reduceMotion.matches) entry.target.classList.add('in-view');
      observer.unobserve(entry.target);
    });
  }, { threshold: .12 });
  document.querySelectorAll('.section-heading, .featured-work, .portfolio-project, .about-heading, .contact-section h2').forEach(element => observer.observe(element));
  const navObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    navigation.querySelectorAll('a').forEach(link => {
      if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }), {rootMargin:'-20% 0px -65% 0px',threshold:0});
  document.querySelectorAll('#works, #content, #client-path, #formats, #about').forEach(section => navObserver.observe(section));
}

// The studio is an illustrative, local-only animation. It never publishes content.
const demo = document.querySelector('.motion-studio');
const stage = document.querySelector('.motion-stage');
const status = document.querySelector('.demo-status');
const playButton = document.querySelector('.play-demo');
const sceneTabs = [...document.querySelectorAll('[data-scene-tab]')];
const platforms = [...document.querySelectorAll('[data-platform]')];
const timeInput = document.querySelector('#publish-time');
const sceneNames = ['source', 'materials', 'schedule'];
const layers = {
  source: document.querySelector('.source-scene'),
  materials: document.querySelector('.materials-scene'),
  schedule: document.querySelector('.calendar-scene')
};
const copy = {
  source: ['Сначала — ваш опыт.', 'Запись встречи, интервью или эфира становится основой материалов.'],
  materials: ['Одна запись — три формы.', 'Выделяем фрагмент для видео, собираем главную мысль в пост и готовим обложку.'],
  schedule: ['Дальше работает расписание.', 'Материалы готовы к выходу с нужными заголовками, описаниями и ссылками.']
};
const formatCopy = {
  video: ['Видео с вашим голосом.', 'Короткий фрагмент с субтитрами, заголовком и описанием — под формат площадки.'],
  post: ['Главная мысль — в посте.', 'Понятный текст в вашем тоне, с нужными ссылками и приглашением к разговору.'],
  cover: ['Материал узнают по обложке.', 'Заголовок и изображение в вашем стиле, в размерах выбранной площадки.']
};
let currentScene = 'source';
let selectedPlatform = 'Telegram';
let playing = false, started = false, complete = false, autoPaused = false;
let elapsed = 0, runStart = 0, runId = 0;
let timers = [], pausedAnimations = [];
let transportAnimations = new Set();
const TOTAL = 8500;
const cues = [{at: 2300, scene: 'materials'}, {at: 5500, scene: 'schedule'}];

function updatePlan() {
  const time = timeInput.value || '—';
  document.querySelectorAll('.calendar-row time').forEach(el => {el.textContent = time; el.dateTime = timeInput.value || '';});
  document.querySelector('.calendar-platform').textContent = selectedPlatform;
  status.textContent = `Пример сценария · ${selectedPlatform} · ${time}`;
}
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function cancelFlights() {
  transportAnimations.forEach(a => a.cancel()); transportAnimations.clear();
  stage.querySelector('.flight-layer').replaceChildren();
  stage.querySelectorAll('[data-flight-hidden]').forEach(el => {el.style.visibility = ''; el.removeAttribute('data-flight-hidden');});
}
function copyCaption(scene) {
  document.querySelector('.scene-title').textContent = copy[scene][0];
  document.querySelector('.scene-description').textContent = copy[scene][1];
}
function fly(fromRect, toElement, markup, delay, duration, onLand) {
  if (!fromRect.width || !toElement.getBoundingClientRect().width) { onLand?.(); return; }
  const to = toElement.getBoundingClientRect();
  const root = stage.getBoundingClientRect();
  const piece = document.createElement('div'); piece.className = 'flight-piece';
  Object.assign(piece.style, {left:`${to.left-root.left}px`,top:`${to.top-root.top}px`,width:`${to.width}px`,height:`${to.height}px`});
  piece.innerHTML = markup;
  stage.querySelector('.flight-layer').append(piece);
  toElement.style.visibility = 'hidden'; toElement.dataset.flightHidden = 'true';
  const dx = fromRect.left - to.left, dy = fromRect.top - to.top;
  const sx = fromRect.width / to.width, sy = fromRect.height / to.height;
  const animation = piece.animate([
    {transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,opacity:.85},
    {transform:'translate(0px,0px) scale(1,1)',opacity:1}
  ], {duration,delay,easing:'cubic-bezier(.23,1,.32,1)',fill:'both'});
  transportAnimations.add(animation);
  animation.finished.then(() => {
    toElement.style.visibility = ''; toElement.removeAttribute('data-flight-hidden');
    piece.remove(); transportAnimations.delete(animation); onLand?.();
  }).catch(() => {});
}
function setScene(next, {transport = true, instant = false} = {}) {
  const previous = currentScene;
  const sourceRect = document.querySelector('.master-image').getBoundingClientRect();
  const faces = [...document.querySelectorAll('.material-face')];
  const fromRects = faces.map(el => el.getBoundingClientRect());
  cancelFlights();
  currentScene = next;
  demo.dataset.scene = next;
  demo.dataset.instant = String(instant || reduceMotion.matches);
  sceneTabs.forEach(tab => {const active = tab.dataset.sceneTab===next; tab.setAttribute('aria-selected',String(active)); tab.tabIndex=active?0:-1;});
  Object.entries(layers).forEach(([name,el]) => {el.setAttribute('aria-hidden',String(name!==next)); el.inert = name!==next;});
  stage.setAttribute('aria-labelledby', `scene-${next}`);
  copyCaption(next); updatePlan();
  const rows = [...document.querySelectorAll('.calendar-row')];
  rows.forEach(row=>row.classList.remove('landed'));
  if (instant || reduceMotion.matches || !transport || previous===next) {if(next==='schedule') rows.forEach(row=>row.classList.add('landed'));return;}
  if (previous==='source' && next==='materials') {
    faces.forEach((face,index) => {
      const markup=index===0 ? '<img src="assets/dmitry.jpg" alt="">' : face.outerHTML;
      fly(sourceRect,face,markup,[0,100,175][index],[1050,1100,1170][index]);
    });
  } else if (previous==='materials' && next==='schedule') {
    rows.forEach((row,index) => {
      const thumb = row.querySelector('.calendar-thumb');
      fly(fromRects[index],thumb,faces[index].outerHTML,[0,125,215][index],[1000,1050,1100][index],()=>row.classList.add('landed'));
    });
  } else if (next==='source' && previous==='materials') {
    fly(fromRects[0],document.querySelector('.master-image'),'<img src="assets/dmitry.jpg" alt="">',0,650);
  } else if (next==='schedule') rows.forEach(row=>row.classList.add('landed'));
}
function updatePlayButton() {
  demo.dataset.playing=String(playing);
  playButton.setAttribute('aria-pressed',String(playing));
  const label=playing?'Pause':(started&&!complete?'Resume':'Replay');
  const visible={Pause:'Пауза',Resume:'Продолжить',Replay:started?'Ещё раз':'Смотреть процесс'}[label];
  playButton.querySelector('span').textContent=visible;
  playButton.setAttribute('aria-label',playing?'Приостановить анимацию процесса':(started&&!complete?'Продолжить анимацию процесса':'Воспроизвести анимацию процесса'));
}
function pausePlayback() {
  if (!playing) return;
  elapsed += performance.now()-runStart;
  playing=false; clearTimers();
  pausedAnimations=stage.getAnimations({subtree:true}).filter(a=>a.playState==='running');
  pausedAnimations.forEach(a=>a.pause());
  updatePlayButton();
}
function stopPlayback() {
  playing=false; clearTimers();
  pausedAnimations.forEach(a=>a.cancel()); pausedAnimations=[];
  cancelFlights(); runId++; complete=true; updatePlayButton();
}
function playPlayback() {
  if (!timeInput.value) {timeInput.reportValidity();return;}
  if (reduceMotion.matches) {started=true;complete=true;setScene('schedule',{instant:true});updatePlayButton();return;}
  if (!started || complete) {
    stopPlayback(); started=true;complete=false;elapsed=0;
    setScene('source',{transport:false});
  }
  pausedAnimations.forEach(a=>{if(a.playState==='paused') a.play();}); pausedAnimations=[];
  playing=true;runStart=performance.now();updatePlayButton();
  const thisRun=++runId;
  cues.filter(cue=>cue.at>elapsed).forEach(cue=>timers.push(setTimeout(()=>{
    if(thisRun!==runId||!playing)return;
    setScene(cue.scene);
  },cue.at-elapsed)));
  timers.push(setTimeout(()=>{
    if(thisRun!==runId)return;
    playing=false;complete=true;elapsed=TOTAL;clearTimers();updatePlayButton();
    status.textContent=`Пример готов · ${selectedPlatform} · ${timeInput.value}. Публикации не отправлялись.`;
  },Math.max(0,TOTAL-elapsed)));
}
playButton.addEventListener('click',()=>{autoPaused=false;if(playing)pausePlayback();else playPlayback();});
sceneTabs.forEach((tab,index)=>{
  const choose=(instant=false)=>{stopPlayback();started=true;setScene(tab.dataset.sceneTab,{instant});};
  tab.addEventListener('click',event=>choose(event.detail===0));
  tab.addEventListener('keydown',event=>{
    let target;
    if(event.key==='ArrowRight')target=sceneTabs[(index+1)%3];
    if(event.key==='ArrowLeft')target=sceneTabs[(index+2)%3];
    if(event.key==='Home')target=sceneTabs[0];
    if(event.key==='End')target=sceneTabs[2];
    if(target){event.preventDefault();stopPlayback();started=true;target.focus();setScene(target.dataset.sceneTab,{instant:true});}
  });
});
document.querySelectorAll('[data-format]').forEach(button=>button.addEventListener('click',()=>{
  stopPlayback();
  document.querySelectorAll('[data-format]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
  const [title,description]=formatCopy[button.dataset.format];
  document.querySelector('.scene-title').textContent=title;
  document.querySelector('.scene-description').textContent=description;
}));
platforms.forEach(button=>button.addEventListener('click',()=>{
  selectedPlatform=button.dataset.platform;
  platforms.forEach(el=>{const active=el===button;el.classList.toggle('selected',active);el.setAttribute('aria-pressed',String(active));});
  updatePlan();
}));
timeInput.addEventListener('input',updatePlan);
document.querySelectorAll('[data-watch]').forEach(link=>link.addEventListener('click',()=>{
  stopPlayback(); started=false;complete=false;playPlayback();
}));
if('IntersectionObserver' in window) {
  const studioObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.intersectionRatio>=.38){
      if(!started&&!reduceMotion.matches) playPlayback();
      else if(autoPaused){autoPaused=false;playPlayback();}
    }else if(!entry.isIntersecting&&playing){pausePlayback();autoPaused=true;}
  }),{threshold:[0,.38]});
  studioObserver.observe(demo);
  const method=document.querySelector('.method');
  const methodObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    methodObserver.unobserve(method);
    if(reduceMotion.matches)return;
    method.classList.add('is-choreographed');
    const items=[...method.querySelectorAll('li')];
    [0,950,1770].forEach((delay,index)=>setTimeout(()=>{method.dataset.phase=String(index+1);items[index].classList.add('explained');},delay));
  }),{threshold:.45});
  methodObserver.observe(method);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pausePlayback();autoPaused=true;}});
reduceMotion.addEventListener('change',()=>{if(reduceMotion.matches){stopPlayback();setScene('schedule',{instant:true});}});
window.addEventListener('resize',()=>{if(transportAnimations.size){cancelFlights();document.querySelectorAll('.calendar-row').forEach(el=>el.classList.add('landed'));}});
updatePlan();

document.querySelectorAll('details').forEach(details=>details.addEventListener('toggle',()=>{
  if(!details.open||reduceMotion.matches)return;
  const content=details.querySelector('.details-copy, .more-work-links, .video-grid');
  if(content){content.classList.remove('opening');void content.offsetWidth;content.classList.add('opening');}
}));

// A client path example: change the first step and where the request arrives.
const journey=document.querySelector('.client-journey');
if(journey){
  let lead='free',destination='dm';
  const leadOptions={free:['Полезный материал','Чек-лист, практика или мини-урок помогает познакомиться с вашим подходом на деле.'],paid:['Небольшой платный продукт','Мини-курс, практикум или запись: человек пробует ваш подход в небольшом формате и может выбрать следующий шаг.']};
  const updateJourney=()=>{
    const description=leadOptions[lead];
    journey.querySelector('.lead-heading').textContent=description[0];
    journey.querySelector('.lead-description').textContent=description[1];
    journey.querySelector('.journey-result').textContent=`Пример: ${lead==='free'?'полезный материал':'мини-продукт'} → заявка ${destination==='dm'?'в личные сообщения':'в CRM'}.`;
    if(!reduceMotion.matches){journey.classList.remove('delivering');void journey.offsetWidth;journey.classList.add('delivering');}
  };
  journey.querySelectorAll('[data-lead]').forEach(button=>button.addEventListener('click',()=>{lead=button.dataset.lead;journey.querySelectorAll('[data-lead]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));updateJourney();}));
  journey.querySelectorAll('[data-destination]').forEach(button=>button.addEventListener('click',()=>{destination=button.dataset.destination;journey.querySelectorAll('[data-destination]').forEach(el=>el.setAttribute('aria-pressed',String(el===button)));updateJourney();}));
  if('IntersectionObserver' in window)new IntersectionObserver((entries,observer)=>entries.forEach(entry=>{if(entry.isIntersecting){journey.classList.add('path-visible');observer.unobserve(journey);}}),{threshold:.3}).observe(journey);
}
