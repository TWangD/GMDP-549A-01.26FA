'use strict';
window.CastaicPieces=(()=>{
 const boxes={west:[0,0,50,59],east:[50,0,110,59],basin:[0,59,110,92],full:[0,0,110,92]};
 const names=['Spring','Summer','Fall','Winter'],colors=['#A8D8B9','#FBE251','#FFB11B','#81C7D4'];
 const sectionAt=(x,y)=>y>=942?'basin':x<800?'west':'east';
 const height=(data,i)=>data.wet[i]?-data.depth[i]*.72:data.land[i]*1.3;
 function parts(group,mode,gap){
  if(mode!=='exploded')return [{id:'full',mesh:'full',label:mode==='bed'?'LAKEBED & MOUNTAINS':'THE LAKE, TOGETHER',subtitle:'All sections · original alignment',dx:0,dy:0,dz:0,scale:1,color:'#A5DEE4'}];
  const t=gap/1200;
  if(group==='sections')return [
   {id:'west',mesh:'west',label:'01 / WESTERN ARM',subtitle:'Upper layer',dx:-150*t,dy:-100*t,dz:180*t,scale:1,color:'#A5DEE4'},
   {id:'east',mesh:'east',label:'02 / EASTERN ARM',subtitle:'Middle layer',dx:150*t,dy:-70*t,dz:90*t,scale:1,color:'#81C7D4'},
   {id:'basin',mesh:'basin',label:'03 / CENTRAL BASIN',subtitle:'Lower layer · route start',dx:0,dy:160*t,dz:0,scale:1,color:'#7DB9DE'}
  ];
  const spacing=.8+.2*t;
  return names.map((name,i)=>({id:name,mesh:'full',label:String(i+1).padStart(2,'0')+' / '+name.toUpperCase(),subtitle:['March — May','June — August','September — November','December — February'][i],season:name,dx:(i%2?560:-560)*spacing,dy:(i<2?-485:485)*spacing,dz:[180,120,60,0][i]*t,scale:.46,color:colors[i]}));
 }
 const transform=(part,x,y,z)=>[890+(x-890)*part.scale+part.dx,710+(y-710)*part.scale+part.dy,z*part.scale+part.dz];
 function clip(poly,box){let result=poly.map(p=>[...p]);for(const [axis,value,sign] of [[0,box[0],1],[0,box[2],-1],[1,box[1],1],[1,box[3],-1]]){const out=[];for(let i=0;i<result.length;i++){const a=result[i],b=result[(i+1)%result.length],aIn=(a[axis]-value)*sign>=0,bIn=(b[axis]-value)*sign>=0;if(aIn)out.push(a);if(aIn!==bIn){const t=(value-a[axis])/(b[axis]-a[axis]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}result=out;}return result;}
 function build(data,bands){
  const meshes={};
  for(const [name,range] of Object.entries(boxes)){
   const [x0,y0,x1,y1]=range,positions=[],colors=[],wetness=[],faces=[],edges=[],grid=[],width=x1-x0+1;
   const depthColor=d=>(bands.find(b=>d>=b.min&&(b.max===null||d<b.max))||bands[0]).color;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*data.cols+x,k=positions.length/3,z=height(data,i),wet=data.wet[i],hex=wet?depthColor(data.depth[i]):'#81C7D4';
    const dx=(height(data,y*data.cols+Math.min(x+1,data.cols-1))-height(data,y*data.cols+Math.max(x-1,0)))/(data.step*2),dy=(height(data,Math.min(y+1,data.rows-1)*data.cols+x)-height(data,Math.max(y-1,0)*data.cols+x))/(data.step*2),light=.7+.3*Math.max(0,(-dx*.5-dy*.4+.75)/Math.hypot(dx,dy,1));
    positions.push(data.x0+x*data.step,data.y0+y*data.step,z);colors.push(...[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)/255*light));wetness.push(wet);grid.push(i);
    if(x<x1)edges.push(k,k+1);if(y<y1)edges.push(k,k+width);if(x<x1&&y<y1)faces.push(k,k+1,k+width,k+1,k+width+1,k+width);
   }
   // Open terrain sheets: only the mountain and lakebed surface, with no extrusion.
   meshes[name]={positions,colors,wetness,faces,edges,grid,range,shore:clip(data.shore,[data.x0+x0*data.step,data.y0+y0*data.step,data.x0+x1*data.step,data.y0+y1*data.step])};
  }return meshes;
 }
 return {parts,sectionAt,transform,height,build,boxes};
})();
