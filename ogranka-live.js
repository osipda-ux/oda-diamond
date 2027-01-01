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
const strip=one('.track'),gallery=all('.track article'),stage=one('.showcase'),filters=all('[data-group]');
const panel=one('.caseInfo'),readCase=one('.readCase'),mobile=matchMedia('(max-width:670px)');
let pos=0,goal=0,active=-1,drag=null,blockUntil=0,fanFrame=0,prevTime=0;
let cards=[],dots=[],count=0,changing=false,currentGroup='all',outgoing=null;
const mod=n=>((n%count)+count)%count;
const offset=(i,n)=>mod(i-n+count/2)-count/2;
const titleOf=c=>c.querySelector('.caseTitle').textContent;
const pad=n=>String(n).padStart(2,'0');
gallery.forEach(card=>{
  card.querySelector('img').draggable=false;
  const btn=card.querySelector('button');card.dataset.dialog=btn.dataset.modal;
  btn.removeAttribute('data-modal');btn.removeAttribute('aria-haspopup');
});
const slider=one('.project-range');
slider.oninput=()=>{if(!changing)select(goal+offset(Number(slider.value)-1,goal));};
function caption(i){
  if(active===i)return;
  active=i;
  const card=cards[i],name=titleOf(card);
  slider.max=count;slider.value=i+1;
  slider.setAttribute('aria-valuetext',(i+1)+' из '+count+'. '+name);
  slider.style.setProperty('--pos',(100*i/Math.max(1,count-1))+'%');
  panel.querySelector('h3').textContent=name;
  panel.querySelector('p').replaceChildren(...Array.from(card.querySelector('p').childNodes,n=>n.cloneNode(true)));
  one('.position').textContent=pad(i+1)+' / '+pad(count);
  readCase.dataset.modal=card.dataset.dialog;
  readCase.setAttribute('aria-label','Смотреть проект '+name);
  if(!reduced.matches){panel.getAnimations().forEach(a=>a.cancel());panel.animate([{opacity:.54},{opacity:1}],{duration:240,easing:'ease-out'});}
  dots.forEach((b,j)=>{b.classList.toggle('on',i===j);b.setAttribute('aria-pressed',String(i===j))});
  cards.forEach((c,j)=>{
    const b=c.querySelector('button');b.tabIndex=i===j?0:-1;
    b.setAttribute('aria-label',(i===j?'Открыть проект ':'Показать проект ')+titleOf(c));
    c.classList.toggle('front',j===i);
  });
}
function paint(){
  const narrow=mobile.matches;
  cards.forEach((card,i)=>{
    const d=count===2?(i?1:-1)*.5*(1-Math.cos(Math.PI*(pos-i))):offset(i,pos),a=Math.abs(d),f=Math.min(1,a);
    const x=(narrow?27:51)*Math.tanh(1.37*d)+d*(narrow?4:9);
    const scale=1-.145*f-.065*Math.max(0,a-1);
    card.style.transform='translate3d('+x+'%,'+(f*4+Math.max(0,a-1)*3)+'%,0) rotate('+(d*(narrow?5:6))+'deg) scale('+scale+')';
    card.style.zIndex=String(100-Math.round(30*a));
    const opacity=Math.max(0,Math.min(1,(Math.min(2.57,Math.max(1.5,count/2))-a)*2));
    card.style.opacity=String(opacity);
    card.style.pointerEvents=opacity<.15?'none':'auto';
    card.style.setProperty('--shade',Math.min(.76,a*.43));
  });
}
function run(t){
  fanFrame=0;
  const dt=prevTime?Math.min(t-prevTime,40):16;prevTime=t;
  pos+=(goal-pos)*(1-Math.exp(-dt/93));
  if(Math.abs(goal-pos)<.001||reduced.matches)pos=goal;
  paint();if(pos!==goal)fanFrame=requestAnimationFrame(run);else prevTime=0;
}
function select(n,focus=false){
  if(changing)return;
  goal=n;caption(mod(n));
  if(!fanFrame)fanFrame=requestAnimationFrame(run);
  if(focus)cards[active].querySelector('button').focus({preventScroll:true});
}
function applyGroup(group,animate){
  const keep=cards[active];
  currentGroup=group;
  cards=gallery.filter(c=>group==='all'||c.dataset.type.split(' ').includes(group));
  count=cards.length;
  strip.replaceChildren(...cards);
  active=-1;goal=pos=Math.max(0,cards.indexOf(keep));
  dots=cards.map((c,i)=>{
    c.querySelector('button').onclick=()=>{
      if(changing)return;
      if(i===active)readCase.click();
      else select(goal+offset(i,goal));
    };
    const b=document.createElement('button');b.dataset.item=i;
    b.setAttribute('aria-label',titleOf(c));b.onclick=()=>select(goal+offset(i,goal));return b;
  });
  one('.markers').replaceChildren(...dots);
  caption(goal);paint();changing=false;
  if(animate)cards.forEach(c=>{
    if(Number(c.style.opacity)>0)c.animate([{transform:'translateY(6px) scale(.86)',opacity:.12},{transform:c.style.transform,opacity:c.style.opacity}],{duration:520,easing:'cubic-bezier(.18,.8,.24,1)'});
  });
}
function changeGroup(group){
  if(group===currentGroup&&!changing)return;
  cancelAnimationFrame(fanFrame);fanFrame=prevTime=0;
  drag=null;stage.classList.remove('grabbing');
  changing=true;clearTimeout(outgoing);
  filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
  cards.forEach(c=>c.getAnimations().forEach(a=>a.cancel()));
  if(reduced.matches){applyGroup(group,false);return}
  cards.forEach(c=>{
    if(Number(c.style.opacity)>0)c.animate([{transform:c.style.transform,opacity:c.style.opacity},{transform:'translateY(6px) scale(.86)',opacity:.12}],{duration:220,easing:'cubic-bezier(.38,.07,.63,1)'});
  });
  outgoing=setTimeout(()=>applyGroup(group,true),212);
}
filters.forEach(b=>b.onclick=()=>changeGroup(b.dataset.group));
applyGroup('all',false);
all('.fragment').forEach(part=>{
 const buttons=[...part.querySelectorAll('button')],pages=[...part.querySelectorAll('.pages section')];
 buttons.forEach((btn,i)=>btn.onclick=()=>{
  buttons.forEach((b,j)=>{b.setAttribute('aria-pressed',String(i===j));pages[j].setAttribute('aria-hidden',String(i!==j))});
 });
});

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
  if(e.button!==0||!e.isPrimary||drag||changing)return;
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
  if(changing||drag||e.ctrlKey||!dx||(!e.shiftKey&&Math.abs(dx)<=Math.abs(e.deltaY)*1.25))return;
  if(e.cancelable)e.preventDefault();
  const t=performance.now();
  if(t-lastWheel>145||travel*dx<0){travel=0;locked=false}
  lastWheel=t;travel+=dx*(e.deltaMode===1?16:1);
  if(!locked&&Math.abs(travel)>32){locked=true;select(goal+Math.sign(travel))}
},{passive:false});
addEventListener('resize',()=>{paint();if(innerWidth>800)toggleMenu(false);trackHeader()});

const reel=one('#reel video');
function playAt(sec){
  reel.currentTime=sec;
  reel.play().catch(()=>{});
}
all('[data-modal]').forEach(b=>b.onclick=()=>{
  const dialog=document.getElementById(b.dataset.modal);
  dialog.querySelectorAll('img').forEach(img=>img.loading='eager');
  dialog.showModal();dialog.scrollTop=0;
  if(dialog.id==='reel')playAt(Number(b.dataset.seek||0));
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
const jewel=one('.jewel'),chapters=all('.facets button'),answers=all('.answers>div');
const caseMedia=[one('.mock'),one('.clips')];
all('.threads path').forEach((el,i)=>{
  el.setAttribute('pathLength','1');
  const pin=el.cloneNode(false);pin.classList.add('energy');pin.style.setProperty('--lag',(i%3*.38)+'s');el.after(pin);
});
for(let i=0;i<55;i++){
  const bar=document.createElement('i');
  bar.style.height=(9+78*Math.sin(i/54*Math.PI)*Math.pow(Math.cos(i*13.4),2))+'%';
  bar.style.animationDelay=(-i*.076)+'s';one('.soundlines').append(bar);
}
function chooseCut(i){
  jewel.dataset.choice=i;
  chapters.forEach((b,j)=>{
    b.setAttribute('aria-pressed',String(i===j));answers[j].inert=i!==j;
    answers[j].classList.toggle('active',i===j);
    answers[j].setAttribute('aria-hidden',String(i!==j));
  });
  caseMedia.forEach((el,j)=>el.inert=i!==j+1);
}
chapters.forEach((tab,i)=>{
 tab.onclick=()=>chooseCut(i);
 tab.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3;
  chapters[n].focus();chooseCut(n);
 };
});
chooseCut(0);
let loadedCut=false;
function bootCut(){
  if(loadedCut)return;loadedCut=true;
  'use strict';
(() => {
  const canvas = document.querySelector('#diamond');
  if (!canvas) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = document.querySelector('.diamond-spin');
  
  
  const faces = [], vertices = [];
  const add = (x,y,z) => (vertices.push([x,y,z]),vertices.length-1);
  const ring = (count,radius,y,offset=0) => Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count+offset;
    return add(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
  });
  const table=ring(8,.46,.51);
  const star=ring(16,.73,.265);
  const girdle=ring(16,1,.005);
  const belt=ring(16,1,-.055);
  const lower=ring(8,.45,-.735,Math.PI/8);
  const culet=add(0,-1.13,0);
  function face(ids,kind='facet') {faces.push({ids,kind});}
  face(table,'table');
  for(let k=0;k<8;k++) {
    const n=(k+1)%8,a=k*2,b=(a+1)%16,c=(a+2)%16;
    face([table[k],table[n],star[b]],'star');
    face([table[k],star[a],star[b]],'crown');
    face([table[n],star[b],star[c]],'crown');
    face([belt[a],belt[b],lower[k]],'pavilion');
    face([belt[b],belt[c],lower[k]],'pavilion');
    face([belt[c],lower[n],lower[k]],'main');
    face([lower[k],lower[n],culet],'main');
  }
  for(let i=0;i<16;i++) {
    const n=(i+1)%16;
    face([star[i],star[n],girdle[n]],'crown');
    face([star[i],girdle[n],girdle[i]],'crown');
    face([girdle[i],girdle[n],belt[n],belt[i]],'belt');
  }
  const normalize=v=>{const d=Math.hypot(...v)||1;return v.map(n=>n/d);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  let width=0,height=0,dpr=1,visible=true,frame=0,last=0;
  let yaw=-.45,pitch=.38,velY=0,velX=0,target=null;
  let rotating=!motion.matches,drag=null,hoverFacet=-1;
  let polygons=[];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function rotate(v) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const x=v[0]*cy+v[2]*sy,z=-v[0]*sy+v[2]*cy;
    return [x,v[1]*cx-z*sx,v[1]*sx+z*cx];
  }
  function projection(v) {
    const perspective=4.8/(4.8-v[2]);
    const scale=width/3.45;
    return [width/2+v[0]*scale*perspective,height*.5-(v[1]+.2)*scale*perspective];
  }
  function createOpticalRenderer(canvas) {
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
    if(!gl)return null;
    // Supporting planes of the cut: trace through the complete solid, not alpha-painted faces.
    const planes=[];
    for(let i=0;i<vertices.length-2;i++)for(let j=i+1;j<vertices.length-1;j++)for(let k=j+1;k<vertices.length;k++){
      const a=vertices[i],b=vertices[j],c=vertices[k];
      let n=cross(b.map((v,q)=>v-a[q]),c.map((v,q)=>v-a[q]));
      const len=Math.hypot(...n);if(len<1e-7)continue;n=n.map(v=>v/len);
      let d=dot(n,a),positive=false,negative=false;
      for(const v of vertices){const side=dot(n,v)-d;if(side>1e-5)positive=true;if(side< -1e-5)negative=true;if(positive&&negative)break;}
      if(positive&&negative)continue;
      if(positive){n=n.map(v=>-v);d=-d;}
      if(!planes.some(p=>Math.abs(p[0]-n[0])+Math.abs(p[1]-n[1])+Math.abs(p[2]-n[2])+Math.abs(p[3]-d)<1e-4))planes.push([...n,d]);
    }
    const vertexSource=`#version 300 es
    in vec2 aPosition;
    void main(){gl_Position=vec4(aPosition,0.0,1.0);}`;
    const fragmentSource=`#version 300 es
    precision highp float;
    precision highp sampler2D;
    uniform vec2 uResolution;
    uniform mat3 uRotation;
    uniform sampler2D uPlanes;
    uniform float uHover;
    out vec4 outColor;
    const int PLANE_COUNT=${planes.length};
    const float IOR=2.42;
    const float EPS=.0003;
    vec4 plane(int i){return texelFetch(uPlanes,ivec2(i,0),0);}
    float panel(vec2 p,vec2 center,vec2 size,float feather){vec2 a=abs(p-center);vec2 m=vec2(1.)-smoothstep(size,size+vec2(feather),a);return m.x*m.y;}
    vec3 studio(vec3 direction){
      vec3 d=normalize(direction);
      vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)));
      vec3 light=mix(vec3(.006,.009,.007),vec3(.028,.034,.032),smoothstep(-.5,.8,d.y));
      // Large rectangular studio sources create crisp reflections across the cut.
      light+=vec3(3.2,3.35,3.45)*panel(uv,vec2(-.92,.36),vec2(.17,.73),.035);
      light+=vec3(1.7,1.83,1.93)*panel(uv,vec2(1.23,.29),vec2(.34,.62),.045);
      light+=vec3(2.5,2.4,2.13)*panel(uv,vec2(0.,1.24),vec2(2.8,.16),.055);
      light+=vec3(1.85,1.91,1.90)*panel(uv,vec2(-2.50,.25),vec2(.38,.66),.04);
      light+=vec3(.9,.95,1.02)*panel(uv,vec2(2.52,.04),vec2(.15,.55),.025);
      light+=vec3(.24,.18,.09)*panel(uv,vec2(.2,-.68),vec2(1.2,.10),.07);
      return light;
    }
    bool hitSolid(vec3 ro,vec3 rd,out float enter,out float leave,out vec3 normal){
      enter=-1e5;leave=1e5;normal=vec3(0.);
      for(int i=0;i<PLANE_COUNT;i++){
        vec4 p=plane(i);float denom=dot(p.xyz,rd),distance=p.w-dot(p.xyz,ro);
        if(abs(denom)<1e-7){if(distance<0.)return false;continue;}
        float t=distance/denom;
        if(denom<0.){if(t>enter){enter=t;normal=p.xyz;}}
        else leave=min(leave,t);
        if(leave<enter)return false;
      }
      return leave>max(enter,0.);
    }
    bool nextSurface(vec3 ro,vec3 rd,out float distance,out vec3 normal){
      distance=1e5;normal=vec3(0.);
      for(int i=0;i<PLANE_COUNT;i++){
        vec4 p=plane(i);float denom=dot(p.xyz,rd);
        if(denom>1e-6){float t=(p.w-dot(p.xyz,ro))/denom;if(t>EPS*.1&&t<distance){distance=t;normal=p.xyz;}}
      }
      return distance<1e4;
    }
    float fresnel(float cosine,float n1,float n2){
      float r=(n1-n2)/(n1+n2);r*=r;
      return r+(1.-r)*pow(1.-clamp(cosine,0.,1.),5.);
    }
    vec3 filmic(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
    void main(){
      vec2 p=gl_FragCoord.xy/uResolution*2.-1.;
      float aspect=uResolution.x/uResolution.y;
      mat3 inverseRotation=transpose(uRotation);
      vec3 ray=inverseRotation*normalize(vec3(p.x*1.725,p.y*1.725/aspect,-4.8));
      vec3 origin=inverseRotation*vec3(0.,-.2,4.8);
      float enter,leave;vec3 n;
      if(!hitSolid(origin,ray,enter,leave,n)){outColor=vec4(0.);return;}
      vec3 entry=origin+ray*enter;
      float firstReflection=fresnel(-dot(ray,n),1.,IOR);
      vec3 radiance=studio(uRotation*reflect(ray,n))*firstReflection;
      vec3 throughput=vec3(1.-firstReflection);
      vec3 insideRay=refract(ray,n,1./IOR);
      vec3 insideOrigin=entry-n*EPS;
      for(int bounce=0;bounce<6;bounce++){
        float distance;vec3 normal;
        if(!nextSurface(insideOrigin,insideRay,distance,normal))break;
        vec3 point=insideOrigin+insideRay*distance;
        throughput*=exp(-vec3(.007,.003,.009)*distance);
        vec3 transmitted=refract(insideRay,-normal,IOR);
        if(dot(transmitted,transmitted)>.001){
          float f=fresnel(dot(insideRay,normal),IOR,1.);
          // Small wavelength separation at the exit adds restrained spectral fire.
          vec3 red=refract(insideRay,-normal,2.407);
          vec3 blue=refract(insideRay,-normal,2.451);
          if(dot(red,red)<.001)red=transmitted;
          if(dot(blue,blue)<.001)blue=transmitted;
          vec3 spectral=vec3(studio(uRotation*red).r,studio(uRotation*transmitted).g,studio(uRotation*blue).b);
          radiance+=throughput*(1.-f)*spectral;
          throughput*=f;
        }
        // If refraction is impossible, all energy continues as an internal reflection.
        insideRay=reflect(insideRay,normal);
        insideOrigin=point-normal*EPS;
        if(max(throughput.r,max(throughput.g,throughput.b))<.006)break;
      }
      float edge= smoothstep(0.,.018,leave-enter);
      vec3 color=pow(filmic(radiance*(1.12+uHover*.05)),vec3(1./2.2));
      outColor=vec4(color,edge);
    }`;
    function shader(type,source){const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){console.warn('Gem shader:',gl.getShaderInfoLog(sh));gl.deleteShader(sh);return null;}return sh;}
    const vs=shader(gl.VERTEX_SHADER,vertexSource),fragment=shader(gl.FRAGMENT_SHADER,fragmentSource);
    if(!vs||!fragment)return null;
    const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fragment);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.warn('Gem program:',gl.getProgramInfoLog(program));return null;}
    gl.useProgram(program);
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const attribute=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
    const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,planes.length,1,0,gl.RGBA,gl.FLOAT,new Float32Array(planes.flat()));
    gl.uniform1i(gl.getUniformLocation(program,'uPlanes'),0);
    const resolution=gl.getUniformLocation(program,'uResolution'),rotation=gl.getUniformLocation(program,'uRotation'),hover=gl.getUniformLocation(program,'uHover');
    canvas.dataset.renderer='refractive-webgl2';canvas.dataset.opticalPlanes=String(planes.length);
    return {draw(yaw,pitch,highlight){
      gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
      gl.uniformMatrix3fv(rotation,false,new Float32Array([cy,sx*sy,-cx*sy,0,cx,sx,sy,-sx*cy,cx*cy]));
      gl.uniform2f(resolution,canvas.width,canvas.height);gl.uniform1f(hover,highlight?1:0);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }};
  }
  let renderer;try{renderer=createOpticalRenderer(canvas)}catch(err){console.warn("3D",err)}
  if(!renderer){
    const replacement=canvas.cloneNode(false);replacement.dataset.renderer='canvas-fallback';canvas.replaceWith(replacement);
    'use strict';
(() => {
  const canvas = document.querySelector('#diamond');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = document.querySelector('.diamond-spin');
  
  
  const faces = [], vertices = [];
  const add = (x,y,z) => (vertices.push([x,y,z]),vertices.length-1);
  const ring = (count,radius,y,offset=0) => Array.from({length:count},(_,i)=>{
    const angle=i*Math.PI*2/count+offset;
    return add(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
  });
  const table=ring(8,.46,.51);
  const star=ring(16,.73,.265);
  const girdle=ring(16,1,.005);
  const belt=ring(16,1,-.055);
  const lower=ring(8,.45,-.735,Math.PI/8);
  const culet=add(0,-1.13,0);
  function face(ids,kind='facet') {faces.push({ids,kind});}
  face(table,'table');
  for(let k=0;k<8;k++) {
    const n=(k+1)%8,a=k*2,b=(a+1)%16,c=(a+2)%16;
    face([table[k],table[n],star[b]],'star');
    face([table[k],star[a],star[b]],'crown');
    face([table[n],star[b],star[c]],'crown');
    face([belt[a],belt[b],lower[k]],'pavilion');
    face([belt[b],belt[c],lower[k]],'pavilion');
    face([belt[c],lower[n],lower[k]],'main');
    face([lower[k],lower[n],culet],'main');
  }
  for(let i=0;i<16;i++) {
    const n=(i+1)%16;
    face([star[i],star[n],girdle[n]],'crown');
    face([star[i],girdle[n],girdle[i]],'crown');
    face([girdle[i],girdle[n],belt[n],belt[i]],'belt');
  }
  const normalize=v=>{const d=Math.hypot(...v)||1;return v.map(n=>n/d);};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const light=normalize([-.65,.85,1.15]);
  const second=normalize([.8,-.25,.9]);
  let width=0,height=0,dpr=1,visible=true,frame=0,last=0;
  let yaw=-.45,pitch=.38,velY=0,velX=0,target=null;
  let rotating=!motion.matches,drag=null,hoverFacet=-1;
  let polygons=[];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function rotate(v) {
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch);
    const x=v[0]*cy+v[2]*sy,z=-v[0]*sy+v[2]*cy;
    return [x,v[1]*cx-z*sx,v[1]*sx+z*cx];
  }
  function projection(v) {
    const perspective=4.8/(4.8-v[2]);
    const scale=Math.min(width*.34,height*.46);
    return [width/2+v[0]*scale*perspective,height*.43-v[1]*scale*perspective];
  }
  function draw() {
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const transformed=vertices.map(rotate);
    polygons=faces.map((f,index)=>{
      const points=f.ids.map(id=>transformed[id]);
      const center=points.reduce((a,v)=>a.map((x,i)=>x+v[i]/points.length),[0,0,0]);
      const a=points[1].map((x,i)=>x-points[0][i]),b=points[2].map((x,i)=>x-points[0][i]);
      let normal=normalize(cross(a,b));
      if(dot(normal,center)<0)normal=normal.map(v=>-v);
      return {points:points.map(projection),normal,z:center[2],kind:f.kind,index};
    }).sort((a,b)=>a.z-b.z);
    for(const f of polygons) {
      const n=f.normal,front=n[2]>-.015;
      const diffuse=Math.max(0,dot(n,light)),rim=Math.max(0,dot(n,second));
      const fresnel=Math.pow(1-Math.max(0,n[2]),3);
      const reflection=Math.pow(Math.max(0,Math.sin(n[0]*8+n[1]*4.8)),10);
      const sharp=Math.pow(Math.max(0,dot(n,normalize([-.2,.35,1]))),28);
      let luminance=36+diffuse*142+rim*37+reflection*47+sharp*85;
      const warm=Math.max(0,n[0]*.8+n[1]*.2);
      let r=clamp(luminance+warm*28,0,255),g=clamp(luminance+12,0,255),b=clamp(luminance+14-warm*35,0,255);
      let alpha=front ? .39+diffuse*.35+fresnel*.14 : .12+rim*.09;
      if(f.kind==='belt'){r=213;g=224;b=216;alpha=front?.65:.2;}
      if(f.index===hoverFacet && front){r=Math.min(255,r+35);g=Math.min(255,g+26);b=Math.min(255,b+9);alpha=.9;}
      const p=f.points; ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(v=>ctx.lineTo(v[0],v[1]));ctx.closePath();
      if(front) {
        const minX=Math.min(...p.map(v=>v[0])),maxX=Math.max(...p.map(v=>v[0]));
        const minY=Math.min(...p.map(v=>v[1])),maxY=Math.max(...p.map(v=>v[1]));
        const gradient=ctx.createLinearGradient(minX,minY,maxX+.1,maxY+.1);
        gradient.addColorStop(0,`rgba(${r},${g},${b},${alpha})`);
        gradient.addColorStop(.52,`rgba(${clamp(r+22,0,255)},${clamp(g+20,0,255)},${clamp(b+14,0,255)},${Math.min(1,alpha+.12)})`);
        gradient.addColorStop(1,`rgba(${r*.7},${g*.74},${b*.74},${alpha})`);
        ctx.fillStyle=gradient;
      } else ctx.fillStyle=`rgba(${r},${g},${b},${alpha})`;
      ctx.fill();
      ctx.strokeStyle=front?`rgba(232,237,216,${.09+diffuse*.28+sharp*.35})`:'rgba(196,216,203,.08)';
      ctx.lineWidth=f.kind==='belt'?.9:.65;ctx.stroke();
    }
    // Highlights belong to the geometry, not to an unrelated particle field.
    const highlights=transformed.map((v,i)=>({p:projection(v),z:v[2],i})).filter(v=>v.z>.55&&v.i<40);
    for(const h of highlights) {
      const energy=Math.pow(Math.max(0,Math.sin(yaw*1.6+h.i*.86)),36);
      if(energy<.14)continue;
      const [x,y]=h.p,size=3+energy*6;
      ctx.save();ctx.globalAlpha=energy*.8;
      const glow=ctx.createRadialGradient(x,y,0,x,y,size*2.7);glow.addColorStop(0,'rgba(255,244,206,.65)');glow.addColorStop(1,'rgba(255,244,206,0)');
      ctx.fillStyle=glow;ctx.fillRect(x-size*3,y-size*3,size*6,size*6);
      ctx.strokeStyle='#fff5d5';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(x-size,y);ctx.lineTo(x+size,y);ctx.moveTo(x,y-size*.8);ctx.lineTo(x,y+size*.8);ctx.stroke();ctx.restore();
    }
  }
  function tick(now) {
    frame=0;
    if(!visible||document.hidden||document.querySelector('dialog[open]'))return;
    const dt=Math.min(.033,(now-last)/1000||.016);last=now;
    if(target&&!drag) {
      velY+=(target.y-yaw)*75*dt-velY*18*dt;
      velX+=(target.x-pitch)*75*dt-velX*18*dt;
      yaw+=velY*dt;pitch+=velX*dt;
      if(Math.abs(target.y-yaw)+Math.abs(target.x-pitch)<.0008&&Math.abs(velY)+Math.abs(velX)<.01){yaw=target.y;pitch=target.x;target=null;velY=0;velX=0;}
    } else if(!drag) {
      if(rotating)yaw+=dt*.16;
      yaw+=velY*dt;pitch=clamp(pitch+velX*dt,-.7,.95);
      const decay=Math.exp(-dt*5.2);velY*=decay;velX*=decay;
    }
    draw();
    if(rotating||target||Math.abs(velY)+Math.abs(velX)>.003)frame=requestAnimationFrame(tick);
  }
  function wake(){if(!frame&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}}
  function updateSpin(){spin.setAttribute('aria-pressed',String(!rotating));spin.setAttribute('aria-label',rotating?'Приостановить вращение бриллианта':'Включить вращение бриллианта');}
  function resize(){width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();wake();}
  new ResizeObserver(resize).observe(canvas);
  spin.addEventListener('click',()=>{rotating=!rotating;target=null;updateSpin();wake();});
  function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,time:performance.now(),active:event.pointerType==='mouse',touch:event.pointerType!=='mouse'};
    if(drag.active){canvas.setPointerCapture(event.pointerId);rotating=false;target=null;velY=velX=0;updateSpin();}
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag&&drag.id===event.pointerId){
      if(!drag.active){
        const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
        if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
        if(Math.abs(dx)<8)return;
        drag.active=true;canvas.setPointerCapture(event.pointerId);rotating=false;target=null;updateSpin();
      }
      const now=performance.now(),dt=Math.max(16,now-drag.time)/1000;
      const dyaw=(event.clientX-drag.x)*.009,dpitch=(event.clientY-drag.y)*.006;
      yaw+=dyaw;pitch=clamp(pitch+dpitch,-.7,.95);velY=clamp(dyaw/dt,-4,4);velX=clamp(dpitch/dt,-3,3);
      drag.x=event.clientX;drag.y=event.clientY;drag.time=now;draw();wake();return;
    }
    if(event.pointerType==='mouse'){
      const rect=canvas.getBoundingClientRect(),p=[event.clientX-rect.left,event.clientY-rect.top];
      const hit=[...polygons].reverse().find(f=>f.normal[2]>0&&inside(p,f.points));hoverFacet=hit?.index??-1;wake();if(!rotating)draw();
    }
  });
  function release(event){if(drag?.id===event.pointerId){drag=null;wake();}}
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',event=>{velY=velX=0;release(event);});
  canvas.addEventListener('lostpointercapture',event=>{if(drag?.id===event.pointerId)drag=null;});
  canvas.addEventListener('pointerleave',()=>{hoverFacet=-1;if(!rotating)draw();});
  canvas.addEventListener('keydown',event=>{
    const key=event.key;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Home'].includes(key))return;
    event.preventDefault();target=null;velY=velX=0;
    if(key===' '){rotating=!rotating;}
    else{rotating=false;if(key==='ArrowLeft')yaw-=.18;if(key==='ArrowRight')yaw+=.18;if(key==='ArrowUp')pitch=clamp(pitch+.12,-.7,.95);if(key==='ArrowDown')pitch=clamp(pitch-.12,-.7,.95);if(key==='Home'){yaw=-.45;pitch=.38;}}
    updateSpin();draw();wake();
  });
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)wake();else if(frame){cancelAnimationFrame(frame);frame=0;}},{threshold:0}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}else wake();});
  motion.addEventListener('change',()=>{if(motion.matches){rotating=false;target=null;velY=velX=0;updateSpin();draw();}});
  document.querySelectorAll('dialog').forEach(el=>el.addEventListener('close',wake));
  updateSpin();resize();
})();
return;
  }
  function draw() {
    renderer.draw(yaw,pitch,hoverFacet>=0);
    // Lightweight projected geometry is retained only for pointer hit testing.
    const transformed=vertices.map(rotate);
    polygons=faces.map((f,index)=>{
      const points=f.ids.map(id=>transformed[id]);
      const center=points.reduce((a,v)=>a.map((x,i)=>x+v[i]/points.length),[0,0,0]);
      let normal=normalize(cross(points[1].map((x,i)=>x-points[0][i]),points[2].map((x,i)=>x-points[0][i])));
      if(dot(normal,center)<0)normal=normal.map(v=>-v);
      return {points:points.map(projection),normal,z:center[2],index};
    }).sort((a,b)=>a.z-b.z);
  }
  function tick(now) {
    frame=0;
    if(!visible||document.hidden||document.querySelector('dialog[open]'))return;
    const dt=Math.min(.033,(now-last)/1000||.016);last=now;
    if(target&&!drag) {
      velY+=(target.y-yaw)*75*dt-velY*18*dt;
      velX+=(target.x-pitch)*75*dt-velX*18*dt;
      yaw+=velY*dt;pitch+=velX*dt;
      if(Math.abs(target.y-yaw)+Math.abs(target.x-pitch)<.0008&&Math.abs(velY)+Math.abs(velX)<.01){yaw=target.y;pitch=target.x;target=null;velY=0;velX=0;}
    } else if(!drag) {
      if(rotating)yaw+=dt*.16;
      yaw+=velY*dt;pitch=clamp(pitch+velX*dt,-.7,.95);
      const decay=Math.exp(-dt*5.2);velY*=decay;velX*=decay;
    }
    draw();
    if(rotating||target||Math.abs(velY)+Math.abs(velX)>.003)frame=requestAnimationFrame(tick);
  }
  function wake(){if(!frame&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}}
  function updateSpin(){spin.setAttribute('aria-pressed',String(!rotating));spin.setAttribute('aria-label',rotating?'Приостановить вращение бриллианта':'Включить вращение бриллианта');}
  function resize(){width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return;dpr=Math.min(devicePixelRatio||1,1.5,540/Math.max(1,width));canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();wake();}
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(frame){cancelAnimationFrame(frame);frame=0;}});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  spin.addEventListener('click',()=>{rotating=!rotating;target=null;updateSpin();wake();});
  function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,x:event.clientX,y:event.clientY,time:performance.now(),active:event.pointerType==='mouse',touch:event.pointerType!=='mouse'};
    if(drag.active){canvas.setPointerCapture(event.pointerId);rotating=false;target=null;velY=velX=0;updateSpin();}
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag&&drag.id===event.pointerId){
      if(!drag.active){
        const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
        if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}
        if(Math.abs(dx)<8)return;
        drag.active=true;canvas.setPointerCapture(event.pointerId);rotating=false;target=null;updateSpin();
      }
      const now=performance.now(),dt=Math.max(16,now-drag.time)/1000;
      const dyaw=(event.clientX-drag.x)*.009,dpitch=(event.clientY-drag.y)*.006;
      yaw+=dyaw;pitch=clamp(pitch+dpitch,-.7,.95);velY=clamp(dyaw/dt,-4,4);velX=clamp(dpitch/dt,-3,3);
      drag.x=event.clientX;drag.y=event.clientY;drag.time=now;draw();wake();return;
    }
    if(event.pointerType==='mouse'){
      const rect=canvas.getBoundingClientRect(),p=[event.clientX-rect.left,event.clientY-rect.top];
      const hit=[...polygons].reverse().find(f=>f.normal[2]>0&&inside(p,f.points));hoverFacet=hit?.index??-1;wake();if(!rotating)draw();
    }
  });
  function release(event){if(drag?.id===event.pointerId){drag=null;wake();}}
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',event=>{velY=velX=0;release(event);});
  canvas.addEventListener('lostpointercapture',event=>{if(drag?.id===event.pointerId)drag=null;});
  canvas.addEventListener('pointerleave',()=>{hoverFacet=-1;if(!rotating)draw();});
  canvas.addEventListener('keydown',event=>{
    const key=event.key;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Home'].includes(key))return;
    event.preventDefault();target=null;velY=velX=0;
    if(key===' '){rotating=!rotating;}
    else{rotating=false;if(key==='ArrowLeft')yaw-=.18;if(key==='ArrowRight')yaw+=.18;if(key==='ArrowUp')pitch=clamp(pitch+.12,-.7,.95);if(key==='ArrowDown')pitch=clamp(pitch-.12,-.7,.95);if(key==='Home'){yaw=-.45;pitch=.38;}}
    updateSpin();draw();wake();
  });
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)wake();else if(frame){cancelAnimationFrame(frame);frame=0;}},{threshold:0}).observe(canvas);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}else wake();});
  motion.addEventListener('change',()=>{if(motion.matches){rotating=false;target=null;velY=velX=0;updateSpin();draw();}});
  document.querySelectorAll('dialog').forEach(el=>el.addEventListener('close',wake));
  updateSpin();resize();
})();

}
if('IntersectionObserver' in window){
  const preload=new IntersectionObserver(items=>{
    if(items[0].isIntersecting){preload.disconnect();bootCut()}
  },{rootMargin:'420px'});
  preload.observe(jewel);
  const reveal=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const el=entry.target;
    if(el===jewel)jewel.classList.toggle('inframe',entry.isIntersecting);
    if(!entry.isIntersecting||el.dataset.shown)continue;
    el.dataset.shown='yes';
    if(el!==jewel)reveal.unobserve(el);
    if(!reduced.matches)el.animate([{opacity:.18,transform:el===jewel?'translateY(14px) scale(.96)':'none'},{opacity:1,transform:'none'}],{duration:el===jewel?1160:460,easing:'cubic-bezier(.15,.7,.2,1)'});
   }
  },{threshold:.04});
  all('.offer,.story>*,.jewel,#faq,.contact').forEach(el=>reveal.observe(el));
}else{bootCut();jewel.classList.add('inframe')}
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

/* Shortcuts to the work shown in the film. */
const filmButtons = all('.chapters button');
for (const b of filmButtons) b.addEventListener('click',()=>{
  playAt(Number(b.dataset.start));
});
reel.addEventListener('timeupdate',()=>{
  const sec=reel.currentTime;
  filmButtons.forEach((b,i)=>b.setAttribute('aria-current',String(sec>=+b.dataset.start && (!filmButtons[i+1]||sec<+filmButtons[i+1].dataset.start))));
});
for(const item of filters)item.addEventListener('click',()=>{
  const row=item.parentElement;
  if(row.scrollWidth>row.clientWidth)row.scrollTo({left:row.scrollLeft+item.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-item.clientWidth)/2,behavior:reduced.matches?'instant':'smooth'});
});
