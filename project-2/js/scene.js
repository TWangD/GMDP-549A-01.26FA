// Project 2: the animated scene (WebGL distortion + lens, orbits, baitfish school that follows the pointer).
// The scene is drawn in a 1672 x 941 coordinate space that matches img/portrait.png.
'use strict';
(()=>{
const stage=document.getElementById('stage'),art=document.getElementById('art'),life=document.getElementById('life');
const source=document.getElementById('still'),ctx=life.getContext('2d');
const baitImage=new Image();baitImage.src='img/baitfish.png';
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),TAU=Math.PI*2;
let paused=reduce.matches,t=0,last=0,ready=false,gl=null,program=null,uniforms={};
const pointer={x:836,y:470.5,on:false};
const cursorSchool={x:810,y:300,vx:35,vy:0,heading:0};
const viewport=document.createElement('div');viewport.style.cssText='position:absolute;inset:0;overflow:hidden';stage.prepend(viewport);
const world=document.createElement('div');world.id='world';world.style.cssText='position:absolute;inset:0;';viewport.append(world);world.append(source,art,life);
let seed=413;
function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mantaZone={x:1185,y:642,rx:190,ry:120};
function mantaDistance(x,y){return Math.hypot((x-mantaZone.x)/mantaZone.rx,(y-mantaZone.y)/mantaZone.ry);}
function clearManta(p,margin=1.28){
 const dx=(p.x-mantaZone.x)/mantaZone.rx,dy=(p.y-mantaZone.y)/mantaZone.ry,r=Math.hypot(dx,dy);
 if(r>=2)return p;
 const rr=margin+Math.log1p(Math.exp((r-margin)*12))/12;
 const nx=r>.001?dx/r:0,ny=r>.001?dy/r:-1;
 return{x:mantaZone.x+nx*rr*mantaZone.rx,y:mantaZone.y+ny*rr*mantaZone.ry};
}
function orbitCurve(angle,now,group=0){
 const phase=now*.27,flow=Math.sin(angle*2-phase);
 const rx=(group?410:635)+19*Math.sin(now*.21+group)+flow*12;
 const ry=(group?190:132)+15*Math.sin(now*.25+angle*2+group);
 const rot=(group?-.22:-.43)+.025*Math.sin(now*.17+group);
 const x=Math.cos(angle)*rx+17*Math.sin(angle*3-now*.34);
 const y=Math.sin(angle)*ry+13*Math.sin(angle*3+now*.29+group);
 return clearManta({x:(group?915:765)+x*Math.cos(rot)-y*Math.sin(rot),y:(group?340:365)+x*Math.sin(rot)+y*Math.cos(rot)});
}
function orbitPoint(age,group=0){return orbitCurve(age*(group?.16:.13)+group*2.4,age,group);}
const school=Array.from({length:96},(_,i)=>{
 const group=i<64?i%2:2,offset=(random()-.5)*3.1,p=group===2?cursorSchool:orbitPoint(offset,group);
 return{x:p.x+(random()-.5)*40,y:p.y+(random()-.5)*32,vx:30,vy:0,size:14+random()*12,phase:random()*TAU,group,offset,panic:0};
});
const wakes=Array.from({length:6},()=>({x:1050,y:650,vx:0,vy:0}));
const wakeArray=new Float32Array(24);
const vertex=`attribute vec2 position; varying vec2 uv; void main(){uv=vec2(position.x*.5+.5,.5-position.y*.5);gl_Position=vec4(position,0.,1.);}`;
const fragment=`precision highp float;
varying vec2 uv;
uniform sampler2D image;uniform sampler2D lensImage;uniform float time;uniform vec2 pixel;uniform vec4 wakes[6];
void main(){
 vec2 p=uv;
 float edge=smoothstep(0.,.055,p.x)*smoothstep(0.,.055,1.-p.x);
 // Only the exposed kelp beyond the solid sculpture, and its water reflections, deform.
 float lowerBoundary=.82-.30*smoothstep(.65,.98,p.x);
 float kelp=smoothstep(.66,.79,p.x)*smoothstep(lowerBoundary,lowerBoundary+.07,p.y)*(1.-smoothstep(.86,.92,p.y));
 float water=smoothstep(.87,.92,p.y)*(1.-smoothstep(.965,1.,p.y));
 vec2 mantaDelta=(uv*vec2(1672.,941.)-vec2(1185.,642.))/vec2(190.,120.);
 kelp*=smoothstep(1.10,1.5,length(mantaDelta));
 p.x+=edge*kelp*.004*sin(time*.55+p.y*17.);
 p.y+=edge*kelp*.002*sin(time*.42+p.x*18.);
 for(int i=0;i<6;i++){
  vec2 delta=uv-wakes[i].xy;float dist=length(delta*vec2(1.,.563));
  float wave=exp(-dist*dist/.012),strength=length(wakes[i].zw);
  vec2 push=wakes[i].zw*.000095;
  float oscillation=sin(dist*48.-time*1.7+float(i));
  p+=edge*kelp*wave*(push+vec2(oscillation,-oscillation*.35)*min(.006,strength*.00007));
 }
 p.x+=water*.0024*sin(p.y*160.-time*.9);
 p.y+=water*.0015*sin(p.x*37.-time*.7);
 vec4 c=texture2D(image,clamp(p,vec2(.001),vec2(.999)));
 // Three optical layers: dense core, eccentric outer rings, and registration axes.
 vec2 worldPosition=uv*vec2(1672.,941.);
 vec2 center=vec2(1040.+4.*sin(time*.16),385.+3.*sin(time*.21));
 vec2 local=worldPosition-center;
 float breathing=1.+.035*sin(time*.29);
 float angle=.12*sin(time*.14);
 mat2 turn=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
 vec2 coreUV=(local-vec2(3.*sin(time*.24),2.*cos(time*.18)))/(560.*breathing)+.5;
 vec2 outerUV=turn*local/560.+.5;
 vec2 axesUV=local/560.+.5;
 if(abs(local.x)<275.&&abs(local.y)<275.){
  float clarity=.5+.5*sin(time*.42);
  vec2 softness=vec2((.25+clarity*1.9)/1024.,0.);
  float sharp=texture2D(lensImage,coreUV).r;
  float soft=(texture2D(lensImage,coreUV+softness).r+texture2D(lensImage,coreUV-softness).r+texture2D(lensImage,coreUV+softness.yx).r+texture2D(lensImage,coreUV-softness.yx).r)*.25;
  float core=mix(sharp,soft,clarity*.70);
  float outer=texture2D(lensImage,outerUV).g;
  float axes=texture2D(lensImage,axesUV).b;
  float a=1.-(1.-core)*(1.-outer*.90)*(1.-axes*.78);
  float openness=smoothstep(.83,.98,min(c.r,min(c.g,c.b)));
  c.rgb=mix(c.rgb,vec3(.25,.55,.54),a*openness*.82);
 }
 gl_FragColor=c;
}`;
function shader(type,text){
 const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
}
function init(){
 try{
  gl=art.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl){art.style.display='none';ready=true;resize();return;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,makeLensTexture());
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.uniform1i(gl.getUniformLocation(program,'lensImage'),1);gl.activeTexture(gl.TEXTURE0);
  for(const name of ['time','pixel'])uniforms[name]=gl.getUniformLocation(program,name);
  uniforms.wakes=gl.getUniformLocation(program,'wakes[0]');
  gl.uniform1i(gl.getUniformLocation(program,'image'),0);gl.uniform2f(uniforms.pixel,1/source.naturalWidth,1/source.naturalHeight);
  ready=true;resize();
 }catch(e){console.error(e);gl=null;program=null;art.style.display='none';ready=true;resize();}
}
function resize(){
 const r=stage.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
 const scale=Math.max(r.width/1672,r.height/941);
 const width=1672*scale,height=941*scale;
 world.style.inset='auto';
 world.style.width=width+'px';world.style.height=height+'px';
 world.style.left=(r.width-width)/2+'px';world.style.top=(r.height-height)/2+'px';
 for(const c of [art,life]){c.width=Math.max(1,Math.round(width*dpr));c.height=Math.max(1,Math.round(height*dpr));}
 if(gl)gl.viewport(0,0,art.width,art.height);draw();
}
function steer(f,dx,dy,dt,kind){
 const desiredAngle=Math.atan2(dy,dx);
 const angleError=Math.atan2(Math.sin(desiredAngle-f.heading),Math.cos(desiredAngle-f.heading));
 const turnLimit=1.85;
 const response=3.6;
 const targetTurn=clamp(angleError*response,-turnLimit,turnLimit);
 f.turn+=(targetTurn-f.turn)*(1-Math.exp(-dt*4.2));
 f.heading+=f.turn*dt;
 const min=22;
 const max=kind==='cursor'?240:145;
 const wanted=clamp(Math.hypot(dx,dy),min,max)*(1-.16*Math.min(1,Math.abs(angleError)));
 f.speed+=(wanted-f.speed)*(1-Math.exp(-dt*1.45));
 f.vx=Math.cos(f.heading)*f.speed;f.vy=Math.sin(f.heading)*f.speed;
 f.x+=f.vx*dt;f.y+=f.vy*dt;
 // Integrated phase avoids abrupt tailbeat jumps when a fish accelerates.
 const frequency=5.5+f.speed*.041;
 f.beat+=dt*frequency;
}
for(const f of school){
 const p=orbitPoint(f.offset||0,f.group||0),q=orbitPoint((f.offset||0)+.1,f.group||0);
 f.heading=Math.atan2(q.y-p.y,q.x-p.x);
 f.speed=45;f.turn=0;f.beat=f.phase;
}
function advance(dt){
 // A softly steered school leader follows the pointer; fish keep individual spacing.
 const idle=orbitPoint(t+9,1);
 const goal=clearManta(pointer.on?{x:clamp(pointer.x,100,1570),y:clamp(pointer.y,75,830)}:idle,1.45);
 const response=1-Math.exp(-dt*2.0);
 let gx=(goal.x-cursorSchool.x)*1.35,gy=(goal.y-cursorSchool.y)*1.35;
 const speed=Math.hypot(gx,gy),limit=210;
 if(speed>limit){gx*=limit/speed;gy*=limit/speed;}
 cursorSchool.vx+=(gx-cursorSchool.vx)*response;cursorSchool.vy+=(gy-cursorSchool.vy)*response;
 cursorSchool.x+=cursorSchool.vx*dt;cursorSchool.y+=cursorSchool.vy*dt;
 if(Math.hypot(cursorSchool.vx,cursorSchool.vy)>8){
  const angle=Math.atan2(cursorSchool.vy,cursorSchool.vx)-cursorSchool.heading;
  cursorSchool.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*1.6));
 }

 const before=school.map(f=>({...f}));
 const centers=Array.from({length:3},()=>({x:0,y:0,vx:0,vy:0,n:0}));
 for(const f of before){const c=centers[f.group];c.x+=f.x;c.y+=f.y;c.vx+=f.vx;c.vy+=f.vy;c.n++;}
 for(const c of centers){c.x/=c.n;c.y/=c.n;c.vx/=c.n;c.vy/=c.n;}
 for(let i=0;i<school.length;i++){
  const f=school[i],target=orbitPoint(t+f.offset,f.group),ahead=orbitPoint(t+f.offset+.18,f.group);
  let dx=(ahead.x-target.x)/.18+(target.x-f.x)*.62,dy=(ahead.y-target.y)/.18+(target.y-f.y)*.62;
  if(f.group===2){
   const a=f.phase+t*.38,spread=34+Math.abs(f.offset)*28;
   const sx=Math.cos(a)*spread,sy=Math.sin(a)*spread*.55;
   const h=cursorSchool.heading;
   const tx=cursorSchool.x+sx*Math.cos(h)-sy*Math.sin(h),ty=cursorSchool.y+sx*Math.sin(h)+sy*Math.cos(h);
   dx=(tx-f.x)*1.75+cursorSchool.vx;dy=(ty-f.y)*1.75+cursorSchool.vy;
  }
  let vx=0,vy=0,n=0,panic=0;
  for(let j=0;j<before.length;j++){if(i===j)continue;const o=before[j],sx=f.x-o.x,sy=f.y-o.y,d=Math.hypot(sx,sy);
   if(d<85&&o.group===f.group){vx+=o.vx;vy+=o.vy;n++;}
   if(d<24&&d>.1){dx+=sx/d*(24-d)*1.05;dy+=sy/d*(24-d)*1.05;}
  }
  if(n){dx=dx*.84+vx/n*.16;dy=dy*.84+vy/n*.16;}

  // Individual meanders keep the school cohesive without identical mechanical tracks.
  dx+=Math.cos(t*.65+f.phase)*7;dy+=Math.sin(t*.58+f.phase)*9;
  dx+=Math.max(0,80-f.x)*1.3-Math.max(0,f.x-1580)*1.3;
  dy+=Math.max(0,55-f.y)*1.3-Math.max(0,f.y-845)*1.3;
  f.panic+=(panic-f.panic)*(1-Math.exp(-dt*3));
  const mx=(f.x-mantaZone.x)/mantaZone.rx,my=(f.y-mantaZone.y)/mantaZone.ry,md=Math.hypot(mx,my);
  if(md<1.8&&md>.01){const push=(1.8-md)*95;dx+=mx/md*push;dy+=my/md*push;}
  steer(f,dx,dy,dt,f.group===2?'cursor':'bait');
  if(mantaDistance(f.x,f.y)<1.18){const clear=clearManta(f,1.20);f.x=clear.x;f.y=clear.y;}
 }
 // Only moving baitfish generate wakes; the larger silhouettes are part of the composition.
 const movers=[centers[0],centers[1],centers[2],school[19],school[51],school[80]];
 movers.forEach((m,i)=>{const wake=wakes[i],e=1-Math.exp(-dt*1.8);
  wake.x+=(m.x-wake.x)*e;wake.y+=(m.y-wake.y)*e;wake.vx+=(m.vx-wake.vx)*e;wake.vy+=(m.vy-wake.vy)*e;
 });
}
function spine(f,u,kind){
 const tail=1-u;
 const amp=f.size*(kind==='bait'?.075:.055);
 return amp*tail*tail*Math.sin(f.beat-tail*5.2)+f.turn*f.size*.11*tail*tail;
}
function bait(f){
 if(!baitImage.naturalWidth)return;
 ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.heading);ctx.globalAlpha=.73;
 const sw=baitImage.naturalWidth,sh=baitImage.naturalHeight,dh=f.size*sh/sw,n=12;
 for(let i=0;i<n;i++){
  const u=(i+.5)/n,dy=spine(f,u,'bait');
  const slope=(spine(f,u+.01,'bait')-spine(f,u-.01,'bait'))/(.02*f.size);
  ctx.save();ctx.translate((u-.5)*f.size,dy);ctx.rotate(Math.atan(slope));
  ctx.drawImage(baitImage,i*sw/n,0,sw/n,sh,-f.size/n/2,-dh/2,f.size/n+.24,dh);ctx.restore();
 }ctx.restore();
}
function makeLensTexture(){
 // RGB stores separate masks so each family of marks can move independently.
 const c=document.createElement('canvas');c.width=c.height=1024;
 const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1024,1024);
 x.scale(1024/560,1024/560);x.translate(280,280);x.globalCompositeOperation='lighter';
 const field=x.createRadialGradient(-8,5,4,0,0,148);
 field.addColorStop(0,'rgba(255,0,0,.22)');field.addColorStop(.52,'rgba(255,0,0,.18)');field.addColorStop(1,'rgba(255,0,0,0)');
 x.fillStyle=field;x.beginPath();x.arc(0,0,148,0,TAU);x.fill();
 // Closely spaced rings form the translucent central glass disk.
 for(let i=0;i<58;i++){
  const u=i/57,r=5+145*Math.pow(u,1.55);
  x.strokeStyle='rgba(255,0,0,'+(.23+u*.13)+')';x.lineWidth=.45+u*.16;
  x.beginPath();x.ellipse(-2+u*3,2-u*2,r,r*(.976+u*.02),0,0,TAU);x.stroke();
 }
 // Asymmetry matches the reference: tilted, offset ellipses around the dense center.
 const rings=[
  [0,0,155,149,.02,.43],[-7,-6,164,162,-.10,.37],
  [9,-9,176,166,.18,.35],[-14,-13,185,176,-.19,.40],
  [13,8,201,168,.43,.32],[-18,-12,211,190,.29,.36],
  [7,-13,229,181,-.49,.38],[-10,-20,237,213,.30,.30],
  [22,6,246,170,-.61,.32]
 ];
 for(const [cx,cy,rx,ry,angle,alpha] of rings){
  x.strokeStyle='rgba(0,255,0,'+alpha+')';x.lineWidth=.70;
  x.beginPath();x.ellipse(cx,cy,rx,ry,angle,0,TAU);x.stroke();
 }
 // Fine crossing construction lines extend beyond the inner disk.
 x.strokeStyle='rgba(0,0,255,.43)';x.lineWidth=.65;
 x.beginPath();x.moveTo(-263,0);x.lineTo(263,0);x.moveTo(-7,-262);x.lineTo(-7,262);x.stroke();
 x.strokeStyle='rgba(0,0,255,.23)';x.lineWidth=.45;
 x.beginPath();x.moveTo(-236,-19);x.lineTo(232,-19);x.moveTo(15,-231);x.lineTo(15,240);x.stroke();
 return c;
}
function orbit(){
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 // The protected space is larger than the manta silhouette, including its fine tail.
 ctx.beginPath();ctx.rect(-200,-200,2100,1400);ctx.ellipse(mantaZone.x,mantaZone.y,mantaZone.rx*1.10,mantaZone.ry*1.10,0,0,TAU);ctx.clip('evenodd');
 for(let group=0;group<2;group++){
  const path=[],n=210;
  for(let i=0;i<=n;i++)path.push(orbitCurve(i/n*TAU,t,group));
  ctx.beginPath();ctx.moveTo(path[0].x,path[0].y);
  for(let i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y);
  ctx.strokeStyle=group?'rgba(70,145,144,.23)':'rgba(188,192,10,.47)';ctx.lineWidth=group?.65:.9;ctx.stroke();
  const count=100;
  for(let i=1;i<count;i++){
   const age=(count-i)*.10,a=orbitPoint(t-age,group),b=orbitPoint(t-age+.10,group),u=i/count;
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
   ctx.strokeStyle=group?'rgba(48,140,143,'+(.30*u*u)+')':'rgba(197,198,0,'+(.82*u*u)+')';
   ctx.lineWidth=group?.6+u:.5+2*u*u;ctx.stroke();
  }
  // A fine companion strand separates and gathers again like a moving filament.
  ctx.beginPath();
  for(let i=0;i<=100;i++){
   const a=i/100*TAU,p=orbitCurve(a,t-1.2,group);
   if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
  }
  ctx.strokeStyle=group?'rgba(110,169,160,.09)':'rgba(191,194,21,.15)';ctx.lineWidth=.45;ctx.stroke();
  const head=orbitPoint(t,group);
  ctx.beginPath();ctx.arc(head.x,head.y,group?2.4:3.8,0,TAU);ctx.fillStyle=group?'rgba(62,143,140,.62)':'rgba(194,194,13,.9)';ctx.fill();
 }
 ctx.restore();
}
function ripple(x,y,rx,alpha){
 ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,rx*.12),0,0,TAU);
 ctx.strokeStyle='rgba(56,140,137,'+alpha+')';ctx.lineWidth=.8;ctx.stroke();
}
function draw(){
 if(!ready)return;
 wakes.forEach((p,i)=>{wakeArray[i*4]=p.x/1672;wakeArray[i*4+1]=p.y/941;wakeArray[i*4+2]=p.vx;wakeArray[i*4+3]=p.vy;});
 if(gl&&program){
  gl.useProgram(program);gl.uniform1f(uniforms.time,t);gl.uniform4fv(uniforms.wakes,wakeArray);gl.drawArrays(gl.TRIANGLES,0,6);
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,life.width,life.height);ctx.scale(life.width/1672,life.height/941);
 // The abstract manta is integrated into the background artwork.
 orbit();
 ctx.save();ctx.beginPath();ctx.rect(-200,-200,2100,1400);ctx.ellipse(mantaZone.x,mantaZone.y,mantaZone.rx*1.10,mantaZone.ry*1.10,0,0,TAU);ctx.clip('evenodd');school.forEach(bait);ctx.restore();
 for(let i=0;i<4;i++){const phase=(t*.027+i*.25)%1;ripple(892,857,110+phase*680,Math.sin(phase*Math.PI)*.07);}
}
function frame(now){
 const dt=last?Math.min((now-last)/1000,.045):0;last=now;
 if(!document.hidden){
  if(ready&&!paused){t+=dt;advance(dt);draw();}
 }
 requestAnimationFrame(frame);
}
function move(e){
 const r=world.getBoundingClientRect();pointer.x=clamp((e.clientX-r.left)/r.width*1672,0,1672);pointer.y=clamp((e.clientY-r.top)/r.height*941,0,941);pointer.on=true;
}
stage.addEventListener('pointermove',move);
stage.addEventListener('pointerdown',move);
stage.addEventListener('pointerleave',()=>{pointer.on=false;});
document.addEventListener('keydown',e=>{if(e.target.closest('textarea,input,button,[contenteditable="true"]'))return;if(e.code==='Space'){e.preventDefault();paused=!paused;draw();}});
reduce.addEventListener('change',e=>{paused=e.matches;draw();});
document.addEventListener('visibilitychange',()=>last=0);
art.addEventListener('webglcontextlost',e=>{e.preventDefault();art.style.display='none';gl=null;program=null;});
art.addEventListener('webglcontextrestored',()=>{art.style.display='block';init();});
new ResizeObserver(resize).observe(stage);
baitImage.onload=draw;
if(source.complete&&source.naturalWidth)init();else source.onload=init;
requestAnimationFrame(frame);
})();
