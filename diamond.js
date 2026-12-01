'use strict';
(() => {
  const canvas = document.querySelector('#diamond');
  if (!canvas) return;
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
    const scale=width/3.1;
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
      vec3 ray=inverseRotation*normalize(vec3(p.x*1.55,p.y*1.55/aspect,-4.8));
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
  const renderer=createOpticalRenderer(canvas);
  if(!renderer){
    const replacement=canvas.cloneNode(false);replacement.dataset.renderer='canvas-fallback';canvas.replaceWith(replacement);
    const fallback=document.createElement('script');fallback.src='diamond-canvas.js';document.head.append(fallback);return;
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
  function resize(){const rect=canvas.getBoundingClientRect();width=rect.width;height=rect.height;dpr=Math.min(devicePixelRatio||1,1.35);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);draw();wake();}
  new ResizeObserver(resize).observe(canvas);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(frame){cancelAnimationFrame(frame);frame=0;}});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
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
