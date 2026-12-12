import {sample} from './lines.mjs';

// Find inside clipping points on the selected path near distinct tight bends.
export function apexes(route,offset){
  const {curvature:k,n,ds,left,right}=route;
  const peaks=[];
  for(let i=0;i<n;i++){
    if(Math.abs(k[i])<.009 || Math.abs(k[i])<Math.abs(k[(i+n-1)%n]) || Math.abs(k[i])<=Math.abs(k[(i+1)%n]))continue;
    const dir=Math.sign(k[i]);
    const prev=peaks.at(-1);
    if(prev && prev.dir===dir && (i-prev.i)*ds<110){
      if(Math.abs(k[prev.i])>=Math.abs(k[i]))continue;
      peaks.pop();
    }
    peaks.push({i,dir});
  }
  return peaks.map(({i,dir})=>{
    const width=dir>0?right:left;
    let index=i,min=Infinity;
    for(let j=i-5;j<=i+5;j++){
      if(j<0||j>=n)continue;
      const gap=width[j]-dir*offset[j];
      if(dir*k[j]>0 && gap<min){index=j;min=gap}
    }
    return {index,dir};
  }).filter(m=>offset[m.index]*m.dir>1);
}
const $=id=>document.getElementById(id);
function car(ctx,c,accent){
  function rect(fill,x,y,w,h){
    ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);
  }
  const tire='#0d1826',paint='#1352ae',light='#fff8ea',f=c.wheelbase/2000,t=c.track/2000;
  ctx.save();
  ctx.shadowColor='#0e142155';ctx.shadowBlur=5;ctx.shadowOffsetY=3;
  rect(tire,-.70,-1,1.4,2.37);
  for(const side of [-1,1]){
    for(const y of [-f,f]){
      rect(tire,Math.min(0,t*side),y-.145,t,.075);
      rect(tire,Math.min(0,t*side),y+.11,t,.075);
      const w=y<0?.29:.36;
      rect(tire,t*side-w/2,y-.355,w,.71);
    }
  }
  ctx.shadowColor='transparent';
  rect(paint,-.92,-f-.87,1.84,.36);
  rect(accent,-.92,-f-.88,1.84,.105);
  ctx.beginPath();ctx.moveTo(-.09,-f-.78);
  for(const [x,y] of [[-.32,-.76],[-.7,-.55],[-.67,.47],[-.29,1.6],[.29,1.6],[.67,.47],[.7,-.55],[.32,-.76],[.09,-f-.78]])ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=paint;ctx.fill();ctx.strokeStyle=light;ctx.lineWidth=.045;ctx.stroke();
  rect(accent,-.066,-f-.78,.132,f+.39);
  for(const side of [-1,1])rect(light,.48*side-.05,-.47,.1,.77);
  ctx.beginPath();ctx.ellipse(0,-.24,.225,.399,0,0,Math.PI*2);ctx.fillStyle=tire;ctx.fill();
  ctx.beginPath();ctx.arc(0,-.16,.147,0,Math.PI*2);ctx.fillStyle=accent;ctx.fill();
  rect(accent,-.087,.26,.174,1.08);
  rect(tire,-.55,f+.02,1.10,.35);rect(accent,-.53,f+.04,1.06,.19);
  ctx.restore();
}

export function follower(t,onSelect,onApex){
  const canvas=$('overhead'),ctx=canvas.getContext('2d');
  const {n,X,Y,ds,right,left,normals}=t;
  const nx=normals.map(v=>v[0]),ny=normals.map(v=>v[1]);
  let result,c,marks=[],lap=0,accent;
  function refresh(r,config){
    result=r;c=config;
    const fast=!!t.paths;
    $('fast').setAttribute('aria-pressed',fast);
    $('reference').setAttribute('aria-pressed',!fast);
    $('gain').textContent=fast?'−'+Math.max(0,r.centerSeconds-r.seconds).toFixed(2)+' s':'';
    marks=apexes(t,r.offset);
    $('apex').hidden=!marks.length;
  }
  $('fast').onclick=()=>onSelect(true);
  $('reference').onclick=()=>onSelect(false);
  $('apex').onclick=()=>{
    const next=marks.find(m=>m.index>lap*n+.1)||marks[0];
    if(next)onApex(next.index/n);
  };
  function draw(fraction){
    lap=fraction;
    if(!result || document.body.classList.contains('design'))return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const u=lap*n,offset=result.offset;
    const width=sample(left,u)+sample(right,u), shift=sample(offset,u);
    $('roadWidth').textContent=t.assumedWidth?'Assumed 12 m':'Est. width '+width.toFixed(1)+' m';
    $('lateral').textContent=Math.abs(shift)<.05?'On center':Math.abs(shift).toFixed(1)+' m '+(shift>0?'right':'left');
    const scale=Math.min(w/21,h/11.5);
    function interpolate(a,v){
      const i=Math.floor(v),r=v-i;
      if(!r)return sample(a,i);
      const b=sample(a,i),d=sample(a,i+1),a0=sample(a,i-1),e=sample(a,i+2);
      return b+.5*r*((d-a0)+r*((2*a0-5*b+4*d-e)+r*(3*(b-d)+e-a0)));
    }
    const ox=interpolate(X,u),oy=interpolate(Y,u),ux=interpolate(nx,u),uy=interpolate(ny,u);
    const pos=(v,d)=>{
      const x=interpolate(X,v)+interpolate(nx,v)*d-ox;
      const y=interpolate(Y,v)+interpolate(ny,v)*d-oy;
      return [x*ux+y*uy,y*ux-x*uy];
    };
    const path=v=>pos(v,sample(offset,v));
    const from=Math.floor(u)-Math.ceil(h/scale/ds)-2,to=Math.ceil(u)+Math.ceil(h/scale/ds)+3;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#789987';ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h*.64);ctx.scale(scale,scale);
    ctx.lineJoin='round';
    // Smoothed lines through the same metric stations used by the solver.
    function trace(fn,start=from,end=to){
      ctx.beginPath();ctx.moveTo(...fn(start));
      for(let i=start;i<end;i++){
        const a=fn(i-1),b=fn(i),d=fn(i+1),e=fn(i+2);
        ctx.bezierCurveTo(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,
          d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,...d);
      }
    }
    function stroke(fn,color,size){
      trace(fn);ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke();
    }
    const edge=(side,pad)=>v=>pos(v,side*(sample(side>0?right:left,v)+pad));
    const center=v=>pos(v,0);

    const boundaryA=edge(-1,0),boundaryB=edge(1,0);
    trace(boundaryA);
    for(let j=to;j>=from;j-=.125)ctx.lineTo(...boundaryB(j));
    ctx.closePath();ctx.fillStyle='#394855';ctx.fill();
    for(const side of [-1,1]){
      stroke(edge(side,1.05),'#569b91',1.98);
      stroke(edge(side,2.1),'#e0d9bb',.12);
      stroke(edge(side,3.9),'#34594e',.2);
      stroke(edge(side,.38),'#f5ebe0',.83);
      for(let i=from;i<to;i++){
        if(sample(t.curvature,i)*side<.0015)continue;
        ctx.setLineDash([1.35,1.35]);
        trace(edge(side,.38),i,i+1);
        ctx.strokeStyle='#ef5541';ctx.lineWidth=.78;ctx.stroke();
        ctx.setLineDash([]);
      }
      stroke(edge(side,-.11),'#fff9dc',.13);
    }
    ctx.setLineDash([1.6,1.6]);ctx.lineDashOffset=from*ds;
    stroke(center,'#f6f5ea9c',.087);ctx.setLineDash([]);
    accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    stroke(path,'#101c2b77',.34);stroke(path,accent,.19);
    const mark=marks.find(m=>Math.abs(m.index-u)*ds<.55*h/scale);
    $('apexLabel').hidden=true;
    if(mark&&t.paths){
      const [mx,my]=path(mark.index);
      ctx.beginPath();ctx.arc(mx,my,.53,0,Math.PI*2);
      ctx.strokeStyle='#fff';ctx.lineWidth=.12;ctx.stroke();
      const tag=$('apexLabel');
      tag.hidden=false;
      tag.style.left=Math.min(w-48,Math.max(4,w/2+mx*scale+(mark.dir>0?22:-66)))+'px';
      tag.style.top=Math.min(h-22,Math.max(2,h*.64+my*scale-10))+'px';
    }
    const [ax,ay]=path(u-.5),[bx,by]=path(u+.5);
    ctx.translate(...path(u));ctx.rotate(Math.atan2(bx-ax,ay-by));
    car(ctx,c,accent);
    ctx.fillStyle=$('driveState').dataset.state==='brake'?'#ff3026':$('driveState').dataset.state==='power'?'#40f8a1':'#fff';
    ctx.fillRect(-.52,c.wheelbase/2000+.27,1.04,.14);
  }
  new ResizeObserver(()=>draw(lap)).observe(canvas);
  new MutationObserver(()=>draw(lap)).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {refresh,draw};
}
