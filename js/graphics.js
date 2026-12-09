'use strict';
window.CastaicGraphics=(()=>{
 const NS='http://www.w3.org/2000/svg';
 const el=(tag,attrs={},text)=>{const n=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!==undefined)n.textContent=text;return n;};
 const point=(r,a)=>[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)];
 const arc=(r,a,b)=>`M${point(r,a).join(' ')} A${r} ${r} 0 ${b-a>180?1:0} 1 ${point(r,b).join(' ')}`;
 const sector=(r,a,b)=>`M0 0 L${point(r,a).join(' ')} A${r} ${r} 0 ${b-a>180?1:0} 1 ${point(r,b).join(' ')} Z`;
 // Stable monthly timing keeps each fan independent across all three views.
 const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
 const sweepDurations=[19.1,16.7,21.3,18.9,24.1,17.5,22.7,20.3,25.9,23.3,18.1,21.9];
 const sweepPhases=[.17,.63,.28,.81,.46,.12,.72,.39,.91,.55,.34,.67];
 const sweepEasing=['cubic-bezier(.37,0,.55,1)','cubic-bezier(.45,0,.28,1)','cubic-bezier(.28,0,.62,1)'];
 function sweepTiming(m){const i=Math.max(0,monthNames.indexOf(m.name));return '--sweep-duration:'+sweepDurations[i]+'s;--sweep-delay:'+(-sweepDurations[i]*sweepPhases[i]).toFixed(3)+'s;--sweep-pattern:fanSweep'+(i%3)+';--sweep-direction:'+(i%2?'reverse':'normal')+';--sweep-ease:'+sweepEasing[i%3]+';';}
 function fishingShape(m){
  const g=el('g',{transform:`translate(${m.x} ${m.y})`,class:'refined-shape','aria-hidden':'true'});
  if(m.type==='ring'){
   g.append(el('circle',{r:m.r,fill:m.color,'fill-opacity':'.09',stroke:m.color,'stroke-width':3,'stroke-opacity':'.7'}));
   g.append(el('circle',{r:m.r*.63,fill:'none',stroke:m.color,'stroke-width':2.5,'stroke-opacity':'.52'}));
   g.append(el('circle',{r:m.r*.9,fill:'none',stroke:m.color,'stroke-width':3,class:'spot-ripple motion','stroke-opacity':'.45'}));
   g.append(el('circle',{r:16,fill:'#FFFFFB',stroke:m.color,'stroke-width':2.5}),el('circle',{r:7,fill:m.color}));
  }else{
   g.append(el('path',{d:sector(m.r,m.a,m.b),fill:m.color,'fill-opacity':'.19',stroke:m.color,'stroke-width':2,'stroke-opacity':'.6','stroke-linejoin':'round'}));
   g.append(el('path',{d:arc(m.r,m.a,m.b),fill:'none',stroke:m.color,'stroke-width':4,'stroke-linecap':'round','stroke-opacity':'.85'}));
   g.append(el('path',{d:arc(m.r*.58,m.a,m.b),fill:'none',stroke:m.color,'stroke-width':2,'stroke-opacity':'.45','stroke-dasharray':'5 8'}));
   const mid=point(m.r,(m.a+m.b)/2);
   g.append(el('path',{d:`M0 0 L${mid.join(' ')}`,fill:'none',stroke:m.color,'stroke-width':1.5,'stroke-opacity':'.3'}));
   g.append(el('path',{d:`M0 0 L${m.r} 0`,fill:'none',stroke:m.color,'stroke-width':4,'stroke-opacity':'.65','stroke-linecap':'round',class:'fan-sweep motion',style:`${sweepTiming(m)}--sweep-start:${m.a}deg;--sweep-end:${m.b}deg;transform:rotate(${m.a}deg)`}));
   g.append(el('circle',{r:10,fill:'#FFFFFB',stroke:m.color,'stroke-width':3}),el('circle',{r:4,fill:m.color}));
  }
  return g;
 }
 function routeFor(m,season){const start='M848 1395 C831 1349 795 1282 808 1243 ';
  if(season==='Winter'&&m.side==='west')return start+'C741 1188 594 1192 538 1084';
  if(season==='Winter'&&m.side==='east')return start+'C862 1189 1028 1124 1129 1038';
  if(m.side==='west')return start+`C747 1189 635 1210 557 1131 C440 1015 ${m.x+15} ${m.y+165} ${m.x} ${m.y}`;
  if(m.side==='east')return start+`C883 1160 1089 1110 1197 970 C1274 872 ${m.x-12} ${m.y+155} ${m.x} ${m.y}`;
  return start+`C856 1162 924 1147 960 1132 C989 1114 ${m.x} ${m.y+55} ${m.x} ${m.y}`;
 }
 function miniMap(m,season){const svg=el('svg',{viewBox:'-60 -50 1895 1508',role:'img','aria-label':`${m.name}: boat route to ${m.area.toLowerCase()}`});svg.append(el('image',{href:'assets/castaic-base-original.png',width:1775,height:1408}),el('image',{href:'assets/castaic-terrain.svg',x:-60,y:-50,width:1895,height:1508}),el('path',{d:routeFor(m,season),fill:'none',stroke:m.color,'stroke-width':8,'stroke-dasharray':'13 20','stroke-linecap':'round'}),fishingShape(m),el('circle',{cx:848,cy:1395,r:14,fill:'#FFFFFB',stroke:'#434343','stroke-width':5}));return svg;}
 return {fishingShape,routeFor,miniMap};
})();
