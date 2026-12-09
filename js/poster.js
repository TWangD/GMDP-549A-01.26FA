'use strict';
// Castaic Lake motion poster. Everything is drawn on one 1200 x 1800 canvas sheet.
{
let W=1920,H=1080;const M=64,HB=200; // the sheet stretches to the window; HB = header band height
const INK='#000000',PAPER='#ffffff';
const HEAD='"Big Shoulders Display", "Arial Narrow", sans-serif';
const BODY='"Inter Tight", "Helvetica Neue", Arial, sans-serif';
const canvas=document.getElementById('poster'),sheet=document.getElementById('sheet'),live=document.getElementById('live');
const ctx=canvas.getContext('2d');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- data ----------
const ORDER=['January','February','March','April','May','June','July','August','September','October','November','December'];
const months=[];
for(const s of window.CASTAIC_SEASONS)for(const m of s.months)months.push({...m,season:s.name,range:s.range});
months.sort((a,b)=>ORDER.indexOf(a.name)-ORDER.indexOf(b.name));
const START=[848,1395];
const P=window.CastaicPieces,G=window.CastaicGraphics;

// ---------- seeded random ----------
let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)-1)/2147483646;

// ---------- textures ----------
let DS=1,chromeURL='',K=1,metal,metalDark,grain;
function makeMetal(){
 const c=document.createElement('canvas');c.width=W*K;c.height=H*K;const g=c.getContext('2d');g.scale(K,K);
 const base=g.createLinearGradient(0,0,W,H);
 base.addColorStop(0,'#ffffff');base.addColorStop(.3,'#eceef0');base.addColorStop(.5,'#ffffff');base.addColorStop(.72,'#e4e6e8');base.addColorStop(1,'#fafbfb');
 g.fillStyle=base;g.fillRect(0,0,W,H);
 seed=11;
 for(let i=0;i<14000;i++){
  const x=rnd()*W,y=rnd()*H-200,len=60+rnd()*700,w=.4+rnd()*1.3,light=rnd()<.5;
  g.fillStyle=light?`rgba(255,255,255,${.04+rnd()*.12})`:`rgba(70,74,80,${.012+rnd()*.04})`;
  g.fillRect(x,y,w,len);
 }
 const glow=g.createRadialGradient(W*.7,H*.62,40,W*.7,H*.62,900);
 glow.addColorStop(0,'rgba(255,255,255,.55)');glow.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=glow;g.fillRect(0,0,W,H);
 const d=document.createElement('canvas');d.width=c.width;d.height=c.height;const dg=d.getContext('2d');
 dg.drawImage(c,0,0);dg.fillStyle='rgba(20,20,24,.46)';dg.fillRect(0,0,d.width,d.height);
 metal=ctx.createPattern(c,'no-repeat');metalDark=ctx.createPattern(d,'no-repeat');
 const inv=new DOMMatrix().scale(1/K);metal.setTransform(inv);metalDark.setTransform(inv);
 metal.canvas=c;try{chromeURL=c.toDataURL('image/jpeg',.86);dispatchEvent(new Event('chromeready'));}catch(e){}
 const n=document.createElement('canvas');n.width=n.height=256;const ng=n.getContext('2d'),img=ng.createImageData(256,256);
 for(let i=0;i<img.data.length;i+=4){const v=rnd()<.5?0:255;img.data[i]=img.data[i+1]=img.data[i+2]=v;img.data[i+3]=rnd()*14;}
 ng.putImageData(img,0,0);grain=ctx.createPattern(n,'repeat');
}

// ---------- terrain ----------
let data,bands,secs=[],quads=null,S=1,CX=600,CY=1010;
const ZF=1.25;let relief=1;
function setRelief(r){relief=r;for(const s of secs)for(const p of s.v)p.z=p.h*ZF*r;}
const WATER=['#9a9c9f','#66686b','#343537','#141415','#000000'];
function waterCol(d){const v=Math.round(185*Math.pow(Math.max(0,1-d/270),1.15));return `rgb(${v},${v},${v+4})`;}
function bandOf(d){for(let i=bands.length-1;i>=0;i--)if(d>=bands[i].min)return i;return 0;}
function prepTerrain(){
 const st=1,landL=[];
 const h=i=>P.height(data,i);
 for(const id of ['west','east','basin']){
  const [x0,y0,x1,y1]=P.boxes[id],xs=[],ys=[];
  for(let x=x0;x<=x1;x+=st)xs.push(x);if(xs[xs.length-1]!==x1)xs.push(x1);
  for(let y=y0;y<=y1;y+=st)ys.push(y);if(ys[ys.length-1]!==y1)ys.push(y1);
  const nx=xs.length,ny=ys.length,v=[];
  for(const y of ys)for(const x of xs){
   const i=y*data.cols+x;
   const dx=(h(y*data.cols+Math.min(x+1,data.cols-1))-h(y*data.cols+Math.max(x-1,0)))/(data.step*2);
   const dy=(h(Math.min(y+1,data.rows-1)*data.cols+x)-h(Math.max(y-1,0)*data.cols+x))/(data.step*2);
   const l=(-dx*.5-dy*.4+.75)/Math.hypot(dx,dy,1);
   v.push({x:data.x0+x*data.step,y:data.y0+y*data.step,h:h(i),z:h(i)*ZF,wet:data.wet[i],d:data.depth[i],l});
  }
  const q=[];
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
   const a=j*nx+i,b=a+1,c=a+nx+1,d=a+nx,cs=[v[a],v[b],v[c],v[d]];
   const wet=cs.filter(p=>p.wet).length>=2;
   const wd=wet?cs.reduce((s,p)=>s+(p.wet?p.d:0),0)/Math.max(1,cs.filter(p=>p.wet).length):0;
   const tone=wet?bandOf(cs.reduce((s,p)=>s+(p.wet?p.d:0),0)/Math.max(1,cs.filter(p=>p.wet).length)):-1;
   const l=cs.reduce((s,p)=>s+p.l,0)/4;
   if(!wet)landL.push(l);
   q.push({a,b,c,d,wet,tone,l,col:wet?waterCol(wd):''});
  }
  secs.push({id,v,q,nx,ny,px:new Float32Array(v.length*3)});
 }
 landL.sort((a,b)=>a-b);
 const lo=landL[Math.floor(landL.length*.3)],hi=landL[Math.floor(landL.length*.48)];
 const l0=landL[Math.floor(landL.length*.03)],l1=landL[Math.floor(landL.length*.97)];
 for(const s of secs)for(const q of s.q)if(!q.wet){const k=Math.max(0,Math.min(1,(q.l-l0)/(l1-l0))),v=Math.round(150+105*k);q.col=`rgb(${v},${v},${Math.min(255,v+3)})`;}
 let n=0;for(const s of secs)n+=s.q.length;
 quads={n,key:new Float32Array(n),idx:new Uint32Array(n),ref:[]};
 for(const s of secs)for(const q of s.q)quads.ref.push([s,q]);
}

// projection (same model as the original map)
// Default view matches the original page's wide view: map axis-aligned, seen from a low angle.
const BASE_YAW=0,BASE_TILT=36;
let yaw=BASE_YAW,tilt=BASE_TILT,parts={},Z=1,BCX=0,BCY=0,dragTilt=0,apart=1,apartTarget=1;
function proj(x,y,z,out,o){
 const a=-yaw*Math.PI/180,t=tilt*Math.PI/180,wx=x-890,wy=710-y;
 const rx=Math.cos(a)*wx-Math.sin(a)*wy,ry=Math.sin(a)*wx+Math.cos(a)*wy;
 out[o]=BCX+(CX+rx*S-BCX)*Z;out[o+1]=BCY+(CY+(-ry*Math.sin(t)-z*Math.cos(t))*S-BCY)*Z;out[o+2]=ry*Math.cos(t)-z*Math.sin(t);
}
const tmp=new Float32Array(3);
function screen(x,y,z=0){const part=parts[P.sectionAt(x,y)],[tx,ty,tz]=P.transform(part,x,y,z);proj(tx,ty,tz,tmp,0);return [tmp[0],tmp[1]];}
function setParts(gap){for(const p of P.parts('sections','exploded',gap))parts[p.id]=p;}
function fit(){
 // Fit the turning, exploded lake into its box for every yaw it will reach.
 const keepZ=Z;S=1;CX=0;CY=0;Z=1;BCX=BCY=0;tilt=BASE_TILT;setParts(1300);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
 for(const yw of [-8,-4,0,4,8].map(d=>BASE_YAW+d)){yaw=yw;
  for(const s of secs)for(let i=0;i<s.v.length;i+=3){const p=s.v[i],[tx,ty,tz]=P.transform(parts[s.id],p.x,p.y,p.z);proj(tx,ty,tz,tmp,0);
   x0=Math.min(x0,tmp[0]);x1=Math.max(x1,tmp[0]);y0=Math.min(y0,tmp[1]);y1=Math.max(y1,tmp[1]);}}
 const bx=[10,W-10],by=[HB+20,H-150];BCX=(bx[0]+bx[1])/2;BCY=(by[0]+by[1])/2;
 S=Math.min((bx[1]-bx[0])/(x1-x0),(by[1]-by[0])/(y1-y0))*1.12;
 CX=(bx[0]+bx[1])/2-(x0+x1)/2*S;CY=(by[0]+by[1])/2-(y0+y1)/2*S;Z=keepZ;
}
function drawTerrain(){
 for(const s of secs){const part=parts[s.id],px=s.px;
  for(let i=0;i<s.v.length;i++){const p=s.v[i],[tx,ty,tz]=P.transform(part,p.x,p.y,p.z);proj(tx,ty,tz,px,i*3);}}
 // hard ink shadow under each piece, cast onto the metal
 // soft shadow: each piece's clean rectangular footprint, blurred, cast a little down and right
 ctx.save();ctx.fillStyle='#000';ctx.shadowColor='rgba(0,0,0,.2)';ctx.shadowBlur=46*DS;ctx.shadowOffsetX=(20000+26)*DS;ctx.shadowOffsetY=40*DS;
 ctx.beginPath();for(const s of secs){const {nx,ny}=s,c=[0,nx-1,nx*ny-1,nx*(ny-1)].map(i=>{const p=s.v[i],[tx,ty,tz]=P.transform(parts[s.id],p.x,p.y,-260*ZF*relief);proj(tx,ty,tz,tmp,0);return [tmp[0]-20000,tmp[1]];});
  c.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}ctx.fill();ctx.restore();
 const {key,idx,ref,n}=quads;
 for(let i=0;i<n;i++){const [s,q]=ref[i],p=s.px;key[i]=p[q.a*3+2]+p[q.b*3+2]+p[q.c*3+2]+p[q.d*3+2];idx[i]=i;}
 idx.sort((a,b)=>key[b]-key[a]);
 ctx.lineJoin='round';
 for(let k=0;k<n;k++){const [s,q]=ref[idx[k]],p=s.px;
  ctx.beginPath();ctx.moveTo(p[q.a*3],p[q.a*3+1]);ctx.lineTo(p[q.b*3],p[q.b*3+1]);ctx.lineTo(p[q.c*3],p[q.c*3+1]);ctx.lineTo(p[q.d*3],p[q.d*3+1]);ctx.closePath();
  if(q.wet){ctx.fillStyle=ctx.strokeStyle=q.col;ctx.lineWidth=.9;ctx.fill();ctx.stroke();}
  else{ctx.fillStyle=q.col;ctx.fill();ctx.strokeStyle='rgba(0,0,0,.34)';ctx.lineWidth=.55;ctx.stroke();}
 }
}
function perimeter(s,flat){
 const out=[],{nx,ny,v,px}=s,pt=i=>{if(!flat)return [px[i*3],px[i*3+1]];const p=v[i],[tx,ty,tz]=P.transform(parts[s.id],p.x,p.y,Math.min(0,p.z));proj(tx,ty,tz,tmp,0);return [tmp[0],tmp[1]];};
 for(let i=0;i<nx;i++)out.push(pt(i));for(let j=1;j<ny;j++)out.push(pt(j*nx+nx-1));
 for(let i=nx-2;i>=0;i--)out.push(pt((ny-1)*nx+i));for(let j=ny-2;j>0;j--)out.push(pt(j*nx));return out;
}
function drawOutlines(){
 ctx.strokeStyle=`rgba(0,0,0,${.7*Math.min(1,apart*1.5)})`;ctx.lineWidth=1;ctx.lineJoin='round';
 for(const s of secs){const ring=perimeter(s,false);ctx.beginPath();ring.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.stroke();}
}
function drawShore(){
 ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1;ctx.lineJoin='round';ctx.beginPath();
 let prev=null;const sh=data.shore;
 for(let i=0;i<=sh.length;i++){const [x,y]=sh[i%sh.length],sec=P.sectionAt(x,y),[sx,sy]=screen(x,y,0);
  if(sec!==prev)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);prev=sec;}
 ctx.stroke();
}

// ---------- overlay geometry ----------
function sampleRoute(d){
 const nums=d.match(/-?\d+(\.\d+)?/g).map(Number),pts=[[nums[0],nums[1]]];
 for(let i=2;i+5<nums.length;i+=6){const [x0,y0]=pts[pts.length-1],[a,b,c,e,f,g]=nums.slice(i,i+6);
  for(let k=1;k<=28;k++){const t=k/28,u=1-t;pts.push([u*u*u*x0+3*u*u*t*a+3*u*t*t*c+t*t*t*f,u*u*u*y0+3*u*u*t*b+3*u*t*t*e+t*t*t*g]);}}
 return pts;
}
for(const m of months)m.route=sampleRoute(G.routeFor(m,m.season));
function polyScreen(pts){ // break the line where it crosses into another piece of the lake
 const runs=[];let prev=null,run=null;
 for(const [x,y] of pts){const sec=P.sectionAt(x,y),p=screen(x,y,0);if(sec!==prev){run=[];runs.push(run);}run.push(p);prev=sec;}
 return runs;
}
function strokeRuns(runs,frac){
 let total=0;const lens=runs.map(r=>{let l=0;for(let i=1;i<r.length;i++)l+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);total+=l;return l;});
 let left=total*frac;ctx.beginPath();
 runs.forEach((r,ri)=>{if(left<=0)return;ctx.moveTo(r[0][0],r[0][1]);
  for(let i=1;i<r.length&&left>0;i++){const sl=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);
   if(sl<=left){ctx.lineTo(r[i][0],r[i][1]);left-=sl;}else{const t=left/sl;ctx.lineTo(r[i-1][0]+(r[i][0]-r[i-1][0])*t,r[i-1][1]+(r[i][1]-r[i-1][1])*t);left=0;}}});
 ctx.stroke();return runs.length?runs[runs.length-1][runs[runs.length-1].length-1]:null;
}
function shapeScreen(m,r,a0,a1,n=40){const out=[];for(let k=0;k<=n;k++){const a=(a0+(a1-a0)*k/n)*Math.PI/180;out.push(screen(m.x+r*Math.cos(a),m.y+r*Math.sin(a),0));}return out;}
function drawSpot(m,t,reveal){
 ctx.save();ctx.globalAlpha=reveal;
 const c=screen(m.x,m.y,0);
 if(m.type==='ring'){
  for(const [f,w,al] of [[1,3,.9],[.63,2,.6]]){const pts=shapeScreen(m,m.r*f,0,360,48);ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
   if(f===1){ctx.fillStyle='rgba(255,255,255,.16)';ctx.fill();}ctx.strokeStyle=`rgba(255,255,255,${al})`;ctx.lineWidth=w;ctx.stroke();}
  const ph=(t/2.4)%1,pts=shapeScreen(m,m.r*(.3+.9*ph),0,360,48);ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();
  ctx.strokeStyle=`rgba(255,255,255,${.8*(1-ph)})`;ctx.lineWidth=2.5;ctx.stroke();
 }else{
  const arc=shapeScreen(m,m.r,m.a,m.b);
  ctx.beginPath();ctx.moveTo(...c);arc.forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle='rgba(255,255,255,.2)';ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();arc.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle=PAPER;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke();
  ctx.setLineDash([5,8]);ctx.beginPath();shapeScreen(m,m.r*.58,m.a,m.b).forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([]);
  const sw=m.a+(m.b-m.a)*(.5-.5*Math.cos(t*2*Math.PI/6)),ar=sw*Math.PI/180,e=screen(m.x+m.r*Math.cos(ar),m.y+m.r*Math.sin(ar),0);
  ctx.beginPath();ctx.moveTo(...c);ctx.lineTo(...e);ctx.lineWidth=3.5;ctx.stroke();
 }
 ctx.restore();
}
function badge(x,y,n,r=24){ // number only, no circle
 ctx.fillStyle=INK;ctx.font=`700 ${r*1.4}px ${HEAD}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n,x,y+1);
 ctx.textAlign='left';ctx.textBaseline='alphabetic';
}
function tag(text,x,y,inv){
 ctx.font=`600 15px ${BODY}`;const w=ctx.measureText(text).width+14;
 ctx.fillStyle=inv?PAPER:INK;ctx.fillRect(x,y-15,w,22);ctx.fillStyle=inv?INK:PAPER;ctx.fillText(text,x+7,y+1);
}
const SECT={west:['01 · WESTERN ARM',330,430],east:['02 · EASTERN ARM',1390,420],basin:['03 · CENTRAL BASIN',560,1330]};
const dots=[];let hover=-1;
function drawOverlay(t,cur,grow){
 // other months: quiet dots (bigger when hovered)
 months.forEach((m,i)=>{const [x,y]=screen(m.x,m.y,0);dots[i]=[x,y];if(i===cur)return;const r=i===hover?9:4.5;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fillStyle=PAPER;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=INK;ctx.stroke();});
 const m=months[cur],ease=1-Math.pow(1-grow,3);
 const runs=polyScreen(m.route);
 ctx.lineCap='round';ctx.lineJoin='round';
 ctx.strokeStyle=INK;ctx.lineWidth=3;strokeRuns(runs,ease);
 ctx.strokeStyle=PAPER;ctx.lineWidth=1.4;ctx.setLineDash([8,7]);ctx.lineDashOffset=reduce?0:-t*36;strokeRuns(runs,ease);ctx.setLineDash([]);
 drawSpot(m,t,Math.max(0,(grow-.6)/.4));
 // start point
 const [sx,sy]=screen(...START,0);
 ctx.beginPath();ctx.arc(sx,sy,6,0,7);ctx.fillStyle=PAPER;ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle=INK;ctx.stroke();
 // raised pin with the month number
 const [bx,by]=screen(m.x,m.y,0),[,ty]=screen(m.x,m.y,150),py=by+(ty-by)*ease;
 if(py+22<by){ctx.strokeStyle=PAPER;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx,py+22);ctx.stroke();}
 badge(bx,py,String(cur+1).padStart(2,'0'));
 if(hover>=0&&hover!==cur){const h=months[hover],[hx,hy]=dots[hover],txt=`${String(hover+1).padStart(2,'0')} ${h.name.toUpperCase()} · ${h.area.toUpperCase()}`;
  ctx.font=`600 15px ${BODY}`;const w=ctx.measureText(txt).width+14;tag(txt,Math.min(W-M-w,Math.max(M,hx-w/2)),hy-22,true);}
}

// ---------- type ----------
function fitSize(text,font,maxW,max){ctx.font=`600 ${max}px ${font}`;return Math.min(max,max*maxW/ctx.measureText(text).width);}
let titleSize,subSize;
function drawHeader(t){
 // no band: the header sits straight on the aluminum, marked only by a fine tick ruler
 ctx.fillStyle='rgba(0,0,0,.45)';for(let x=M,i=0;x<=W-M;x+=16,i++)ctx.fillRect(x,HB,1.5,i%10===0?16:i%5===0?10:5);
 ctx.fillStyle=INK;ctx.font=`500 112px ${HEAD}`;ctx.fillText('CASTAIC LAKE',M-3,158);
 // black rule that sweeps in under the title and stays
 // thin underline matched to the ink of the title (no overshoot), sweeping in on load
 const tm=ctx.measureText('CASTAIC LAKE'),ux0=M-3-tm.actualBoundingBoxLeft,ux1=M-3+tm.actualBoundingBoxRight;
 ctx.fillRect(ux0,170,(ux1-ux0)*(reduce?1:Math.min(1,t/1.2)),2.5);
}
function drawLegend(){
 const y=H-118,x0=W-M-676;
 ctx.fillStyle=INK;ctx.font=`600 11px ${BODY}`;ctx.fillText('DEPTH, FT',x0+50,y+17);
 const gx=x0+118,gw=W-M-gx-24,gr=ctx.createLinearGradient(gx,0,gx+gw,0);
 for(let k=0;k<=10;k++)gr.addColorStop(k/10,waterCol(k*29));
 ctx.fillStyle=gr;ctx.fillRect(gx,y+12,gw,3); // slim key: a 3px gradient line, no box
 ctx.fillStyle='rgba(0,0,0,.6)';ctx.font=`400 11px ${BODY}`;ctx.textAlign='center';
 for(const d of [0,30,75,150,250,290]){const x=gx+gw*d/290;ctx.fillRect(x-.5,y+15,1,4);ctx.fillText(d,x,y+31);}ctx.textAlign='left';
}
function wrap(text,x,y,maxW,lh){const words=text.split(' ');let line='';for(const w of words){const test=line?line+' '+w:w;if(ctx.measureText(test).width>maxW&&line){ctx.fillText(line,x,y);y+=lh;line=w;}else line=test;}ctx.fillText(line,x,y);}
const TX=M+190,TH=140;let TOP=930,TR=1130;
function drawNumber(i,dy){ctx.fillStyle=INK;ctx.font=`600 148px ${HEAD}`;ctx.fillText(String(i+1).padStart(2,'0'),M-6,TOP+124+dy);}
function drawTicker(i){
 const m=months[i];ctx.fillStyle=INK;
 ctx.font=`600 ${fitSize(m.name.toUpperCase(),HEAD,TR-TX,70)}px ${HEAD}`;ctx.fillText(m.name.toUpperCase(),TX,TOP+58);
 ctx.font=`600 21px ${BODY}`;ctx.fillText(`${m.area} · ${m.season}`,TX,TOP+94);
 ctx.font=`400 21px ${BODY}`;ctx.fillText(m.detail,TX,TOP+124);
}
const PB={x0:760,x1:1856,y:150};
// month bar with an ALL stop first: ALL fills while the landing (all routes) gives way to January
function drawProgress(cur,frac,land){
 const n=13,gap=6,w=(PB.x1-PB.x0-gap*(n-1))/n,y=PB.y;ctx.font=`600 14px ${BODY}`;ctx.textAlign='center';
 for(let k=0;k<n;k++){const x=PB.x0+k*(w+gap),i=k-1,onAll=land>0;
  ctx.fillStyle='rgba(0,0,0,.12)';ctx.fillRect(x,y,w,4);ctx.fillStyle=INK;
  if(k===0){ctx.fillRect(x,y,w*(onAll?Math.max(.08,1-land):1),4);}
  else if(!onAll){if(i<cur)ctx.fillRect(x,y,w,4);if(i===cur)ctx.fillRect(x,y,w*Math.max(.08,frac),4);}
  const active=k===0?onAll:(!onAll&&i===cur);
  ctx.fillStyle=active?INK:'rgba(0,0,0,.45)';ctx.fillText(k===0?'ALL':ORDER[i].slice(0,3).toUpperCase(),x+w/2,y-12);}
 ctx.textAlign='left';
}

// ---------- scroll-driven loop ----------
// Scroll position drives the poster: the first stretch assembles the lake, then each month gets an equal stretch.
const INTRO=.1,LOOP=43.2;
// Default view when the page opens (Tian's chosen setting): rotation 1°, tilt 12°, height 1.1×, spread 0% (together), zoom 250%
const DEF={yaw:1,tilt:12,relief:1.1,spread:0,zoom:2.5};
let cur=0,shown=0,changedAt=-9,dir=1,idleAt=0,clock=0,last=null,sp=0,target=0,dragYaw=DEF.yaw,S2=1,kickS=0,kickLt=null;
const capture=location.hash==='#capture';
function announce(){const m=months[cur];live.textContent=`${m.name}: ${m.area}. ${m.detail}. ${m.season}.`;}
const track=document.getElementById('track');
const trackTop=()=>track.getBoundingClientRect().top+scrollY,trackLen=()=>Math.max(1,track.offsetHeight-innerHeight);
const pinned=()=>{const t=trackTop();return scrollY>=t-4&&scrollY<=t+trackLen()+4;};
const onScreen=()=>{const r=track.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;};
function readScroll(){target=Math.min(1,Math.max(0,(scrollY-trackTop())/trackLen()));}
function monthProg(i){return INTRO+(i+.55)/12*(1-INTRO);}
// loop: past December the poster wraps to January (and before January back to December), with the normal month transition
function scrollToLanding(){scrollTo({top:trackTop(),behavior:reduce?'auto':'smooth'});}
function jumpToLanding(){scrollTo({top:trackTop(),behavior:'instant'});readScroll();sp=target;}
function jumpToMonth(i){scrollTo({top:trackTop()+monthProg(i)*trackLen(),behavior:'instant'});readScroll();sp=target;}
let wrapAcc=0;
addEventListener('wheel',e=>{if(!pinned()||e.ctrlKey)return;
 if(target>=.999&&e.deltaY>0){wrapAcc+=e.deltaY;if(wrapAcc>120){wrapAcc=0;jumpToLanding();}}
 else wrapAcc=0;},{passive:true});
function scrollToMonth(i){i=Math.max(0,Math.min(11,i));scrollTo({top:trackTop()+monthProg(i)*trackLen(),behavior:reduce?'auto':'smooth'});}
function state(p){
 if(p<INTRO)return {ie:p/INTRO,cur:0,f:0};
 const u=Math.min(11.999,(p-INTRO)/(1-INTRO)*12),c=Math.floor(u);return {ie:1,cur:c,f:u-c};
}
function frame(now){
 const dt=last===null?0:Math.min(.1,(now-last)/1000);last=now;clock+=dt;
 sp+=(target-sp)*(reduce?1:Math.min(1,dt*7));if(Math.abs(target-sp)<1e-5)sp=target;
 if(capture||onScreen())draw(clock,sp);
 // plays itself: after 5 s without input, move on to the next month (and wrap round)
 // auto-advance to the next month turned off: months change only when the viewer scrolls or clicks
 requestAnimationFrame(frame);
}
// Video export hook: open the page with #capture and call renderAt(seconds) for each frame.
window.renderAt=t=>{clock=t;draw(t,(t%LOOP)/LOOP);};
// 40-ish second film: all routes, Jan..Dec, then wrap back to all routes
// eased film: hold on ALL, then glide between months (hold, then a smooth move to the next month)
window.renderFilmEased=(t,hold=2.2,move=1.1)=>{clock=t;const stops=[.02,...months.map((_,i)=>monthProg(i))],seg=hold+move;
 const k=Math.min(stops.length-1,Math.floor(t/seg)),u=t-k*seg;let p=stops[k];
 if(k<stops.length-1&&u>hold){const q=(u-hold)/move,e=q*q*q*(q*(q*6-15)+10);p=stops[k]+(stops[k+1]-stops[k])*e;}
 draw(t,p);};
window.renderFilm=(t,body=40.5)=>{clock=t;const hold=3,u=Math.max(0,t-hold)/(body-hold),p=t<body?Math.min(.9999,u):0; /* hold on all routes for 3 s first */draw(t,p);};
const FLOAT={west:0,east:2.1,basin:4.2};
let seasonAt=-9,rip={x:960,y:640,tx:960,ty:640},swingOff={x:0,y:0},swingRest=null;
function drawRipple(t,dt){
 // concentric ripples pressed into the aluminum; the centre drifts slowly toward the pointer
 const f=reduce?1:Math.min(1,dt*.5);rip.x+=(rip.tx-rip.x)*f;rip.y+=(rip.ty-rip.y)*f;
 // ride the lake's swing: offset the centre by how far the lake has moved from its resting position
 const rx0=rip.x,ry0=rip.y;rip.x+=swingOff.x;rip.y+=swingOff.y;
 ctx.save();
 // very tight, fine grooves (like turned metal): one dark hairline and one light hairline per ring
 const gap=9,ph=reduce?0:(t*5)%gap;ctx.lineWidth=1;
 const dark=new Path2D(),light=new Path2D();
 for(let r=ph+4;r<2300;r+=gap){dark.moveTo(rip.x+r,rip.y);dark.arc(rip.x,rip.y,r,0,7);light.moveTo(rip.x+r+2,rip.y);light.arc(rip.x,rip.y,r+2,0,7);}
 const fall=ctx.createRadialGradient(rip.x,rip.y,0,rip.x,rip.y,1500);
 fall.addColorStop(0,'rgba(70,74,82,.1)');fall.addColorStop(1,'rgba(70,74,82,0)');ctx.strokeStyle=fall;ctx.stroke(dark);
 const fl=ctx.createRadialGradient(rip.x,rip.y,0,rip.x,rip.y,1500);
 fl.addColorStop(0,'rgba(255,255,255,.45)');fl.addColorStop(1,'rgba(255,255,255,0)');ctx.strokeStyle=fl;ctx.stroke(light);
 ctx.restore();
 rip.x=rx0;rip.y=ry0;
}
addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();rip.tx=(e.clientX-r.left)/S2;rip.ty=(e.clientY-r.top)/S2;},{passive:true});
function drawSeasonWipe(t){
 // a soft veil settles over the lake and the season's name surfaces through it, then both dissolve
 const D=2.6,q=(t-seasonAt)/D;if(q<0||q>=1)return;
 const sm=v=>v*v*(3-2*v),a=q<.35?sm(q/.35):q>.65?sm((1-q)/.35):1,rise=(1-sm(Math.min(1,q/.5)))*18,m=months[cur];
 const y0=HB,y1=H-160,cy=y0+(y1-y0)/2;
 ctx.save();
 const veil=ctx.createRadialGradient(W/2,cy,60,W/2,cy,Math.max(W,H)*.6);
 veil.addColorStop(0,`rgba(250,251,252,${.78*a})`);veil.addColorStop(1,`rgba(250,251,252,${.35*a})`);
 ctx.fillStyle=veil;ctx.fillRect(0,y0,W,y1-y0);
 const top=ctx.createLinearGradient(0,y0-90,0,y0);top.addColorStop(0,'rgba(250,251,252,0)');top.addColorStop(1,`rgba(250,251,252,${.35*a})`);
 ctx.fillStyle=top;ctx.fillRect(0,y0-90,W,90);
 const fade=ctx.createLinearGradient(0,y1,0,y1+110);fade.addColorStop(0,`rgba(250,251,252,${.4*a})`);fade.addColorStop(1,'rgba(250,251,252,0)');
 ctx.fillStyle=fade;ctx.fillRect(0,y1,W,110);
 ctx.globalAlpha=a;ctx.fillStyle=INK;ctx.textAlign='center';
 ctx.font=`500 190px ${HEAD}`;ctx.fillText(m.season.toUpperCase(),W/2,cy+60+rise);
 ctx.font=`400 22px ${BODY}`;const rt=m.range,rw=ctx.measureText(rt).width;ctx.fillText(rt,W/2,cy+112+rise);
 const lw=160*sm(Math.min(1,q/.45));ctx.fillRect(W/2-rw/2-24-lw,cy+104+rise,lw,1);ctx.fillRect(W/2+rw/2+24,cy+104+rise,lw,1);
 ctx.textAlign='left';ctx.restore();
}
const glints=Array.from({length:7},(_,i)=>({born:-i*.7,x:0,y:0,life:1.6}));
function drawGlints(t){
 for(const g of glints){let a=(t-g.born)/g.life;if(a>1||a<0){g.born=t+rnd()*1.5;g.x=60+rnd()*(W-120);g.y=HB+40+rnd()*(H-HB-260);g.life=1+rnd()*1.2;continue;}
  const r=(4+18*Math.sin(Math.PI*a))*(g.life/1.6);ctx.fillStyle=`rgba(255,255,255,${Math.sin(Math.PI*a)})`;
  ctx.beginPath();ctx.moveTo(g.x,g.y-r);ctx.quadraticCurveTo(g.x,g.y,g.x+r*.9,g.y);ctx.quadraticCurveTo(g.x,g.y,g.x,g.y+r);ctx.quadraticCurveTo(g.x,g.y,g.x-r*.9,g.y);ctx.quadraticCurveTo(g.x,g.y,g.x,g.y-r);ctx.fill();}
}
// faint ghosts of the shoreline scattered over the aluminum, each turning very slowly
const GHOSTS=[[.12,.38,.55,-.3],[.42,.2,.38,.5],[.8,.3,.5,.2],[.25,.78,.45,.9],[.62,.66,.6,-.7],[.92,.82,.36,1.3],[.05,.08,.3,2.1]];
function drawGhosts(t){
 if(!data)return;
 if(!drawGhosts.p){const g=new Path2D();data.shore.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();drawGhosts.p=g;}
 ctx.save();ctx.strokeStyle='rgba(0,0,0,.035)';
 GHOSTS.forEach(([fx,fy,sc,r],i)=>{ctx.save();ctx.translate(fx*W,HB+fy*(H-HB));ctx.rotate(r+(reduce?0:.06*Math.sin(t*.04+i)));ctx.scale(sc,sc);ctx.translate(-890,-760);ctx.lineWidth=2/sc;ctx.stroke(drawGhosts.p);ctx.restore();});
 ctx.restore();
}
// three hairline strings per piece, from above the sheet down to the highest ground in each third of the piece (drawn in front, tied off with a small knot)
let anchors=null;
function drawStrings(sway,ie){
 if(!secs.length)return;
 if(!anchors){anchors={};for(const s of secs){let lo=1e9,hi=-1e9;for(const p of s.v){lo=Math.min(lo,p.x);hi=Math.max(hi,p.x);}const best=[null,null,null];
  for(const p of s.v){const k=Math.min(2,Math.floor((p.x-lo)/(hi-lo+1e-6)*3));if(!best[k]||p.h>best[k].h)best[k]=p;}anchors[s.id]=best.filter(Boolean);}}
 ctx.save();ctx.globalAlpha=.25+.6*ie;ctx.lineWidth=1;
 for(const s of secs){const part=parts[s.id],sw=sway[s.id]||0;
  for(const p of anchors[s.id]){const [tx,ty,tz]=P.transform(part,p.x,p.y,p.z);proj(tx,ty,tz,tmp,0);const bx=tmp[0],by=tmp[1];proj(tx-sw,ty,tz,tmp,0);const topX=tmp[0];
   const g=ctx.createLinearGradient(0,0,0,Math.max(1,by));g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.3,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,.75)');
   ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(topX,0);ctx.lineTo(bx,by);ctx.stroke();
   ctx.fillStyle='rgba(0,0,0,.8)';ctx.beginPath();ctx.arc(bx,by,2,0,7);ctx.fill();}}
 ctx.restore();
}
function draw(t,p){
 const st=state(p),ie=1-Math.pow(1-st.ie,3);
 if(st.cur!==cur){dir=st.cur>cur?1:-1;if(months[st.cur].season!==months[cur].season&&!reduce)seasonAt=t;shown=cur;cur=st.cur;changedAt=t;announce();}
 // month-change swing: a soft bell (no sudden start or stop), smoothed so fast scrolling through several months never snaps
 const q=Math.min(1,(t-changedAt)/1.6),raw=reduce?0:dir*Math.pow(Math.sin(Math.PI*q),2);
 const kdt=kickLt===null?0:Math.max(0,Math.min(.1,t-kickLt));kickLt=t;kickS+=(raw-kickS)*(capture?1:Math.min(1,kdt*4));const kick=kickS;
 // the lake keeps drifting; each month change swings it and pushes the pieces apart for a beat
 yaw=BASE_YAW+(reduce?0:2.5*Math.sin(t*2*Math.PI/26)+3*Math.sin(p*2*Math.PI)+2.5*kick)+dragYaw;tilt=Math.max(12,Math.min(85,BASE_TILT+dragTilt));
 apart+=(apartTarget-apart)*.08;
 setParts((2600-(2600-1200)*ie)*apart+(reduce?0:(15*Math.sin(t*2*Math.PI/9)+90*Math.abs(kick))*ie*apart));
 // puppet on strings: each piece hangs from two strings, with a slow controlled bob and a small pendulum sway;
 // a month change lifts the pieces slightly, as if the strings were pulled
 const sway={};
 if(!reduce)for(const id in FLOAT){const ph=FLOAT[id]*Math.min(1,apart); // together: one shared phase, so the pieces move as a single object
 sway[id]=5*Math.sin(t*2*Math.PI/6+ph);parts[id].dx+=sway[id];parts[id].dz+=4*Math.sin(t*2*Math.PI/7.5+ph*.6)+10*Math.abs(kick);}
 // lake swing for the ripple: compare the lake centre on screen with a slowly-following rest point
 {const c=screen(890,900,0),sdt=Math.max(0,Math.min(.1,t-(draw.st??t)));draw.st=t;
  if(!swingRest)swingRest={x:c[0],y:c[1]};const k=capture?.02:Math.min(1,sdt*.35);swingRest.x+=(c[0]-swingRest.x)*k;swingRest.y+=(c[1]-swingRest.y)*k;
  swingOff.x=reduce?0:(c[0]-swingRest.x)*1.6;swingOff.y=reduce?0:(c[1]-swingRest.y)*1.6;}
 ctx.fillStyle=metal;ctx.fillRect(0,0,W,H);
 drawGhosts(t);
 drawRipple(t,t-(draw.lt??t));draw.lt=t;
 drawHeader(t);
 // landing weight: holds at 1 through most of the ALL stop, then a quick crossfade into January (no muddled overlap)
 const lq=Math.min(1,Math.max(0,(st.ie-.7)/.25)),L=st.ie<1?1-lq*lq*(3-2*lq):0;
 ctx.save();ctx.globalAlpha=Math.max(.3+.7*ie,L>0?1:0);drawTerrain();drawOutlines();drawShore();ctx.restore();
 drawStrings(sway,ie);
 const grow=st.ie<1?0:reduce?1:Math.min(1,Math.max(0,(t-changedAt-.25)/1.3));
 if(L>0)drawAllRoutes(t,L);
 ctx.save();ctx.globalAlpha=1-L;drawOverlay(t,cur,grow);ctx.restore();
 // big chevron scroll cue removed: the landing copy carries a small bobbing arrow instead
 drawSeasonWipe(t);
 drawLegend();
 // ticker with a wipe between months
 const w=reduce?1:Math.min(1,(t-changedAt)/.6),we=1-Math.pow(1-w,3),wx=TX+(TR-TX)*we;
 // number rolls, words wipe in behind a black bar
 if(L>0)drawLanding(L,t);
 ctx.save();ctx.globalAlpha=1-L;ctx.beginPath();ctx.rect(0,TOP,TX-14,TH+6);ctx.clip();
 if(w<1){drawNumber(shown,-dir*160*we);drawNumber(cur,dir*160*(1-we));}else drawNumber(cur,0);ctx.restore();
 ctx.save();ctx.globalAlpha=1-L;ctx.beginPath();ctx.rect(TX,TOP,wx-TX,TH);ctx.clip();drawTicker(cur);ctx.restore();
 if(w<1&&L===0){ctx.save();ctx.beginPath();ctx.rect(wx,TOP,TR-wx,TH);ctx.clip();drawTicker(shown);ctx.restore();ctx.fillStyle=INK;ctx.fillRect(wx-5,TOP,10,TH);}
 drawProgress(cur,st.ie<1?0:st.f,L);
 // light passing over the metal, then film grain
 if(!reduce){const ph=((t%9)/9)*2.4-.7,g=ctx.createLinearGradient(W*ph-500,0,W*ph+200,H*.55);
  g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.save();ctx.globalCompositeOperation='overlay';ctx.fillStyle=g;ctx.fillRect(0,0,W,H);ctx.restore();}
 // glints (sparkle stars) removed at Tian's request
 ctx.save();ctx.globalCompositeOperation='soft-light';const gx=reduce?0:Math.floor(rnd()*256),gy=reduce?0:Math.floor(rnd()*256);
 ctx.translate(-gx,-gy);ctx.fillStyle=grain;ctx.fillRect(gx,gy,W,H);ctx.restore();
}
// landing page: every month's route at once, each ending at its fishing spot
function drawAllRoutes(t,a){
 ctx.save();ctx.globalAlpha=a;ctx.lineCap='round';ctx.lineJoin='round';
 for(const m of months){const runs=polyScreen(m.route);
  ctx.strokeStyle='rgba(0,0,0,.55)';ctx.lineWidth=2.2;strokeRuns(runs,1);
  ctx.strokeStyle=PAPER;ctx.lineWidth=1;ctx.setLineDash([6,6]);ctx.lineDashOffset=reduce?0:-t*24;strokeRuns(runs,1);ctx.setLineDash([]);}
 ctx.font=`600 13px ${BODY}`;
 months.forEach((m,i)=>{const [x,y]=screen(m.x,m.y,0);ctx.beginPath();ctx.arc(x,y,4.5,0,7);ctx.fillStyle=PAPER;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=INK;ctx.stroke();
  ctx.fillStyle=INK;ctx.fillText(String(i+1).padStart(2,'0'),x+8,y-7);});
 const [sx,sy]=screen(...START,0);ctx.beginPath();ctx.arc(sx,sy,6,0,7);ctx.fillStyle=PAPER;ctx.fill();ctx.lineWidth=1.2;ctx.strokeStyle=INK;ctx.stroke();
 ctx.restore();
}
function drawLanding(a,t){
 ctx.save();ctx.globalAlpha=a;ctx.fillStyle=INK;
 ctx.font=`600 148px ${HEAD}`;ctx.fillText('12',M-6,TOP+124);
 ctx.font=`600 ${fitSize('ALL ROUTES',HEAD,TR-TX,70)}px ${HEAD}`;ctx.fillText('ALL ROUTES',TX,TOP+58);
 ctx.font=`600 21px ${BODY}`;ctx.fillText('A year of fishing · one launch point',TX,TOP+94);
 ctx.font=`400 21px ${BODY}`;const cue='Scroll to follow the routes month by month';ctx.fillText(cue,TX,TOP+124);
 // small hairline arrow after the line, bobbing gently
 const ax=TX+ctx.measureText(cue).width+18,ay=TOP+106+(reduce?0:3*Math.sin(t*2.4));
 ctx.strokeStyle=INK;ctx.lineWidth=1.5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax,ay+16);ctx.moveTo(ax-5,ay+11);ctx.lineTo(ax,ay+16);ctx.lineTo(ax+5,ay+11);ctx.stroke();
 ctx.restore();
}
function drawScrollCue(t,a){
 ctx.save();ctx.globalAlpha=Math.min(1,a*1.4);const y=H-230+(reduce?0:Math.abs(Math.sin(t*2.2))*-14);
 ctx.fillStyle=INK;for(let k=0;k<2;k++){const yy=y+k*26;ctx.beginPath();ctx.moveTo(W/2-34,yy);ctx.lineTo(W/2,yy+24);ctx.lineTo(W/2+34,yy);ctx.lineTo(W/2+34,yy+12);ctx.lineTo(W/2,yy+36);ctx.lineTo(W/2-34,yy+12);ctx.closePath();ctx.fill();}
 ctx.restore();
}
function resize(){
 // stretch the sheet to the window: width stays 1920 units unless the window is very wide
 const aspect=innerWidth/innerHeight,oldW=W,oldH=H;
 if(capture){W=1920;H=1080;}else if(1920/aspect>=900){W=1920;H=Math.round(Math.min(2400,1920/aspect));}else{H=900;W=Math.round(900*aspect);}
 const s=capture?innerWidth/W:Math.min(innerWidth/W,innerHeight/H),dpr=Math.min(2,devicePixelRatio||1);S2=s;
 TOP=H-150;TR=Math.min(1130,W-M-700);PB.x1=W-M;
 sheet.style.width=W*s+'px';sheet.style.height=H*s+'px';sheet.style.top=Math.max(0,(innerHeight-H*s)/2)+'px';
 if(W!==oldW||H!==oldH||!S)fit();
 canvas.width=Math.round(W*s*dpr);canvas.height=Math.round(H*s*dpr);ctx.setTransform(s*dpr,0,0,s*dpr,0,0);DS=s*dpr;
 const k=Math.min(2,Math.max(1,s*dpr));if(k!==K||!metal||W!==oldW||H!==oldH){K=k;makeMetal();}
 readScroll();
}
// ---------- interaction ----------
const toSheet=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/S2,(e.clientY-r.top)/S2];};
const nearDot=(x,y)=>{let best=-1,bd=24;dots.forEach(([dx,dy],i)=>{const d=Math.hypot(dx-x,dy-y);if(d<bd){bd=d;best=i;}});return best;};
// slot under the pointer: 0 = ALL, 1..12 = Jan..Dec, -1 = none
const barMonth=(x,y)=>y>118&&y<168&&x>PB.x0&&x<PB.x1?Math.min(12,Math.floor((x-PB.x0)/((PB.x1-PB.x0)/13))):-1;
const onLake=y=>y>HB+10&&y<H-160;
let drag=null,moved=0;
canvas.addEventListener('pointermove',e=>{
 const [x,y]=toSheet(e);
 if(drag){const dx=x-drag[0],dy=y-drag[1];drag=[x,y];moved+=Math.abs(dx)+Math.abs(dy);dragYaw=((dragYaw-dx*.2+540)%360)-180;syncPanel();dragTilt=Math.max(-24,Math.min(49,dragTilt+dy*.15));syncPanel();return;}
 hover=nearDot(x,y);const onBar=barMonth(x,y)>=0;
 canvas.style.cursor=hover>=0||onBar?'pointer':onLake(y)?'grab':'default';
});
canvas.addEventListener('pointerleave',()=>{hover=-1;drag=null;});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')return;const [x,y]=toSheet(e);moved=0;if(onLake(y)&&nearDot(x,y)<0){drag=[x,y];canvas.style.cursor='grabbing';canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('pointerup',()=>{drag=null;});
canvas.addEventListener('click',e=>{if(moved>4){moved=0;return;}const [x,y]=toSheet(e),d=nearDot(x,y),b=barMonth(x,y);if(d>=0)scrollToMonth(d);else if(b===0)scrollToLanding();else if(b>0)scrollToMonth(b-1);});
function resetView(){dragYaw=DEF.yaw;dragTilt=DEF.tilt-BASE_TILT;Z=DEF.zoom;setRelief(DEF.relief);apartTarget=DEF.spread;syncPanel();}
const panel=document.getElementById('panel');
const knob=k=>panel&&panel.querySelector(`[name=${k}]`);
function syncPanel(){if(!panel)return;const set=(k,v,txt)=>{const i=knob(k);if(!i)return;i.value=v;i.nextElementSibling.textContent=txt;};
 set('yaw',Math.round(dragYaw),Math.round(BASE_YAW+dragYaw)+'°');set('tilt',Math.round(BASE_TILT+dragTilt),Math.round(BASE_TILT+dragTilt)+'°');
 set('relief',relief,relief.toFixed(1)+'×');set('spread',apartTarget,Math.round(apartTarget*100)+'%');set('zoom',Z,Math.round(Z*100)+'%');
 document.querySelectorAll('[data-a=apart],[data-a=together]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.a==='apart')===(apartTarget>.5)));}
if(panel)panel.addEventListener('input',e=>{const v=+e.target.value;switch(e.target.name){
 case 'yaw':dragYaw=v;break;case 'tilt':dragTilt=v-BASE_TILT;break;case 'relief':setRelief(v);break;case 'spread':apartTarget=v;break;case 'zoom':Z=v;break;}syncPanel();});
canvas.addEventListener('dblclick',resetView);
canvas.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();Z=Math.max(.6,Math.min(3,Z*Math.exp(-e.deltaY*.002)));syncPanel();},{passive:false});
const ctl=document.getElementById('controls');
if(ctl)ctl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
 if(a==='apart'||a==='together'){apartTarget=a==='apart'?1:0;ctl.querySelectorAll('[data-a=apart],[data-a=together]').forEach(x=>x.setAttribute('aria-pressed',x===b));}
 else if(a==='in')Z=Math.min(3,Z*1.15);else if(a==='out')Z=Math.max(.6,Z/1.15);else if(a==='reset')resetView();
 else if(a==='adjust'){const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',open);panel.hidden=!open;}syncPanel();});
addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')Z=Math.min(3,Z*1.15);else if(e.key==='-')Z=Math.max(.6,Z/1.15);else if(e.key==='0')resetView();else if(!pinned())return;else if(e.key==='ArrowRight'){if(cur===11&&target>=INTRO){jumpToLanding();e.preventDefault();return;}scrollToMonth(target<INTRO?0:cur+1);e.preventDefault();}else if(e.key==='ArrowLeft'){if(target<INTRO){jumpToMonth(11);e.preventDefault();return;}if(cur===0){scrollToLanding();e.preventDefault();return;}scrollToMonth(cur-1);e.preventDefault();}});
addEventListener('scroll',readScroll,{passive:true});
for(const ev of ['wheel','touchstart','pointerdown','keydown'])addEventListener(ev,()=>{idleAt=clock;},{passive:true});
addEventListener('resize',resize);
window.CastaicPoster={scrollToMonth,months,chrome:()=>chromeURL};
(async()=>{
 const j=u=>fetch(u).then(r=>r.json());
 const fonts=Promise.all([`500 100px "Big Shoulders Display"`,`600 100px "Big Shoulders Display"`,`400 20px "Inter Tight"`,`600 20px "Inter Tight"`].map(f=>document.fonts.load(f))).catch(()=>{});
 [data,bands]=await Promise.all([j('assets/perspective-terrain.json'),j('assets/depth-bands.json').then(d=>d.bands)]);
 await Promise.race([fonts,new Promise(r=>setTimeout(r,2500))]);
 prepTerrain();S=0;resize();resetView();apart=apartTarget;sp=target;announce(); // resetView: open on the default view
 if(capture){document.body.classList.add('capture');document.getElementById('controls').hidden=true;document.getElementById('track').style.height='auto';window.posterReady=true;}else requestAnimationFrame(frame);
})();
}
