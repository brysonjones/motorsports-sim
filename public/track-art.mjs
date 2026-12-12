// Illustrative finishes, not surveyed kerbs, terrain, pit lanes or barriers.
// Each ribbon follows the existing map. No offsets here enter the lap solver.
const park   =['#799983','#438779','#ed4938','#fffaea'];
const desert =['#cabb92','#728997','#d63738','#f8eddb'];
const city   =['#868f97','#6b7a83','#e4453a','#faf4e5'];
const finishes={
  sakhir:desert, jeddah:['#9fa5a1','#5d8b8a','#286478','#f3f5e9'],
  melbourne:['#829e79','#3a8068','#f0c349','#305948'],suzuka:park,
  shanghai:['#8a9a7a','#70898a','#db413e','#fff6de'],miami:['#8da88d','#4ca8ac','#e85672','#f9f1e5'],
  montreal:park,monaco:city,portimao:['#ac9b74','#649087','#de4437','#fff5df'],
  silverstone:['#889e79','#619a8a','#161f2a','#f5f0e4'],
  spielberg:park,spa:['#668971','#649079','#e2b838','#b8342d'],
  budapest:['#8d9d71','#679080','#df3d36','#fff8ed'],
  monza:['#658b72','#488568','#e8453d','#fffbea'],madrid:city,baku:city,
  istanbul:park,singapore:['#68747e','#607682','#da3e38','#faf5e8'],
  austin:['#9b9c78','#496f99','#db3a37','#f7f5e8'],mexicocity:park,
  saopaulo:['#85966c','#498172','#f5cc39','#286e53'],
  lasvegas:['#6a727f','#717381','#dd3f48','#f8f4e8'],
  lusail:['#bcab94','#87557b','#931f51','#faf4e8'],
  yasmarina:['#c4b39b','#56b3b8','#dc4739','#faf4e8']
};
export const finishFor=slug=>finishes[slug]??park;

// Curvature from screen coordinates also handles maps with arbitrary rotations.
// Score straights in four windows to distribute the travel arrows around a lap.
export function mapDetails(points){
  const n=points.length,at=i=>points[(i+n)%n];
  const turns=points.map(([x,y],i)=>{
    const [px,py]=at(i-3),[qx,qy]=at(i+3);
    const dx=qx-px,dy=qy-py,len=Math.hypot(dx,dy)||1;
    const bend=Math.atan2((x-px)*(qy-y)-(y-py)*(qx-x),(x-px)*(qx-x)+(y-py)*(qy-y));
    return {x,y,nx:-dy/len,ny:dx/len,bend};
  });
  const arrows=[];
  for(let j=0;j<4;j++){
    let best=Infinity,index;
    for(let i=Math.floor(n*(.065+j*.25));i<Math.floor(n*(.22+j*.25));i++){
      let cost=0;
      for(let k=-9;k<=9;k++)cost+=Math.abs(turns[i+k].bend);
      if(cost<best){best=cost;index=i}
    }
    const {x,y,nx,ny}=turns[index];
    if(best<.45)arrows.push([x,y,Math.atan2(-nx,ny)]);
  }
  return {turns,arrows};
}

export function posterArt(track,position){
  const group=document.getElementById('kerbs');
  group.setAttribute('aria-hidden','true');
  const paper='var(--paper)',ink='var(--ink)',accent='var(--accent)';
  function stroke(d,width,color,opacity=1,dash=''){
    const line=document.createElementNS(track.namespaceURI,'path');
    line.setAttribute('d',d);
    line.setAttribute('stroke-width',width);
    line.setAttribute('stroke',color);
    line.setAttribute('opacity',opacity);
    if(dash)line.setAttribute('stroke-dasharray',dash);
    group.append(line);
    return line;
  }
  const road=track.getAttribute('d');
  const n=720;
  const {turns,arrows}=mapDetails(Array.from({length:n},(_,i)=>{
    const p=position(i/n);
    return [p.x,p.y];
  }));
  // Fine engine-turned edge, tint outside the track, striped apex paint.
  stroke(road,31,ink,.19);
  stroke(road,29,paper);
  stroke(road,29,ink,.085);
  stroke(road,19,ink,.7);
  stroke(road,17.5,paper);
  const point=(t,d)=>(t.x+t.nx*d).toFixed(1)+' '+(t.y+t.ny*d).toFixed(1);
  for(const side of [-1,1]){
    let kerbs='',runoff='',joining=false;
    for(let i=0;i<n;i++){
      const a=turns[i],b=turns[(i+1)%n];
      const sign=(a.bend+b.bend)*side*.5;
      if(sign>.105){
        if(!joining)kerbs+='M'+point(a,side*10.65);
        kerbs+='L'+point(b,side*10.65);
      }
      joining=sign>.105;
      if(sign<-.09){
        runoff+='M'+point(a,side*15)+'L'+point(b,side*22);
      }
    }
    stroke(runoff,1.7,ink,.3);
    stroke(kerbs,4.7,paper);
    stroke(kerbs,4.35,accent,1,'5 4');
  }
  for(const [x,y,angle] of arrows){
    const arrow=stroke('M-4 -4 L1 0 L-4 4 M3 -4 L8 0 L3 4',2.15,paper,.85);
    arrow.setAttribute('transform','translate('+x+' '+y+') rotate('+angle*180/Math.PI+')');
    track.after(arrow);
  }
  const check=document.createElementNS(track.namespaceURI,'rect');
  for(const [k,v] of Object.entries({x:-6,y:-11,width:12,height:22,fill:'url(#check)',stroke:paper,'stroke-width':1.2}))check.setAttribute(k,v);
  const finish=document.getElementById('finish');
  const title=document.createElementNS(track.namespaceURI,'title');
  title.textContent='Estimated flying-lap timing line';
  // Extend the stripe beyond the car marker so the line is visible at time zero.
  check.setAttribute('height',38);check.setAttribute('y',-19);
  finish.append(title,check);
}
