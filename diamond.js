'use strict';
(() => {
  const canvas = document.querySelector('#diamond');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', {alpha:true});
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const spin = document.querySelector('.diamond-spin');
  const picker = [...document.querySelectorAll('[data-facet]')];
  const explanation = document.querySelector('.facet-explanation');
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
    if(!visible||document.hidden)return;
    const dt=Math.min(.033,(now-last)/1000||.016);last=now;
    if(target&&!drag) {
      velY+=(target.y-yaw)*75*dt-velY*18*dt;
      velX+=(target.x-pitch)*75*dt-velX*18*dt;
      yaw+=velY*dt;pitch+=velX*dt;
      if(Math.abs(target.y-yaw)+Math.abs(target.x-pitch)<.0008&&Math.abs(velY)+Math.abs(velX)<.01){yaw=target.y;pitch=target.x;target=null;velY=0;velX=0;}
    } else if(!drag) {
      if(rotating)yaw+=dt*.24;
      yaw+=velY*dt;pitch=clamp(pitch+velX*dt,-.7,.95);
      const decay=Math.exp(-dt*5.2);velY*=decay;velX*=decay;
    }
    draw();
    if(rotating||drag||target||Math.abs(velY)+Math.abs(velX)>.003)frame=requestAnimationFrame(tick);
  }
  function wake(){if(!frame&&visible&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick);}}
  function updateSpin(){spin.setAttribute('aria-pressed',String(!rotating));spin.setAttribute('aria-label',rotating?'Приостановить вращение бриллианта':'Включить вращение бриллианта');}
  function resize(){const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();wake();}
  new ResizeObserver(resize).observe(canvas);
  spin.addEventListener('click',()=>{rotating=!rotating;target=null;updateSpin();wake();});
  const facets={
    product:{angle:.12,pitch:.39,text:'Ваш подход обретает структуру,<br>цену и понятное предложение.'},
    site:{angle:2.25,pitch:.25,text:'Вашу ценность видно с первого экрана.<br>Клиент понимает, с чем к вам прийти.'},
    content:{angle:4.35,pitch:.52,text:'Ваши мысли становятся видео и постами.<br>И выходят по согласованному расписанию.'}
  };
  picker.forEach(button=>button.addEventListener('click',event=>{
    const facet=facets[button.dataset.facet];
    rotating=false;updateSpin();
    const turns=Math.round((yaw-facet.angle)/(Math.PI*2));
    const nextYaw=facet.angle+turns*Math.PI*2;
    if(motion.matches||event.detail===0){yaw=nextYaw;pitch=facet.pitch;velY=velX=0;target=null;draw();}
    else{target={y:nextYaw,x:facet.pitch};wake();}
    picker.forEach(el=>el.setAttribute('aria-pressed',String(el===button)));
    explanation.innerHTML=facet.text;
    if(!motion.matches)explanation.animate([{opacity:.25,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.23,1,.32,1)'});
  }));
  function inside(p,poly){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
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
  updateSpin();resize();
})();
