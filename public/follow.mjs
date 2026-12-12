import {finishFor} from './track-art.mjs';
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
function car(ctx,c,accent,steer){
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
      ctx.save();ctx.translate(t*side,y);
      if(y<0)ctx.rotate(steer);
      rect(tire,-w/2,-.355,w,.71);
      rect('#3b4653',-w/2+.04,-.3,.04,.6);
      ctx.restore();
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
  const kerbLengths={};
  for(const side of [-1,1]){
    const dist=[0],width=side>0?right:left;
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=side*(width[i]+.45),b=side*(width[j]+.45);
      dist.push(dist[i]+Math.hypot(X[j]+nx[j]*b-X[i]-nx[i]*a,Y[j]+ny[j]*b-Y[i]-ny[i]*a));
    }
    kerbLengths[side]=dist;
  }
  const tile=document.createElement('canvas');tile.width=tile.height=192;
  const paint=tile.getContext('2d'),img=paint.createImageData(192,192);
  let seed=73;
  for(let i=0;i<img.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const shade=seed&0x80000000?240:5;
    img.data.set([shade,shade,shade,(seed>>19)&15],i);
  }
  paint.putImageData(img,0,0);
  const grain=ctx.createPattern(tile,'repeat');
  grain.setTransform(new DOMMatrix().scale(.056));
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
    const [ground,apron,paint,white]=finishFor(t.slug);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle=ground;ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h*.64);ctx.scale(scale,scale);
    ctx.lineJoin='round';
    const center=v=>pos(v,0);
    const edge=(side,pad)=>v=>pos(v,side*(sample(side>0?right:left,v)+pad));
    // Fixed subdivisions in track coordinates keep the paint registered during scrubbing.
    const steps=12;
    const line=(fn,start=from,end=to)=>{
      const p=new Path2D();
      for(let j=start*steps;j<=end*steps;j++)p.lineTo(...fn(j/steps));
      return p;
    };
    function stroke(p,color,size,dash){
      ctx.strokeStyle=color;ctx.lineWidth=size;
      if(dash)ctx.setLineDash(dash);
      ctx.stroke(p);
      if(dash)ctx.setLineDash([]);
    }
    const pavement=line(edge(-1,0));
    const far=edge(1,0);
    for(let j=to*steps;j>=from*steps;j--)pavement.lineTo(...far(j/steps));
    pavement.closePath();
    // Work from the runoff toward the road. Mask scenery behind the asphalt
    // even when the inside of a hairpin is tighter than the shoulder.
    for(const side of [-1,1]){
      const band=d=>line(edge(side,d));
      stroke(band(1.5),apron,3);
      stroke(band(2.96),'#fff6daaa',.13);
      const barrier=band(3.68);
      stroke(barrier,'#0f192849',1.13);
      stroke(barrier,'#35454d',.67);
      stroke(barrier,'#9ea7ac',.43);
      stroke(barrier,'#e6e1ce',.28);
      stroke(band(3.44),'#1d2a37',.09);
      stroke(band(.5),'#1322344a',1.08);
      stroke(band(.45),'#ddd8c6',.91);
      for(let i=from;i<to;i++){
        const a=sample(t.curvature,i)*side,b=sample(t.curvature,i+1)*side;
        const outside=(a+b)<-.005,inside=(a+b)>.004;
        if(!inside&&!outside)continue;
        const outer=edge(side,outside?2.84:.91),inner=edge(side,outside?1.18:.02);
        // Paint rectangular blocks by distance along the physical kerb edge.
        // Short inside radii can shrink an entire station to less than a metre.
        const dist=kerbLengths[side],index=((i%n)+n)%n;
        const span=dist[index+1]-dist[index];
        for(let j=0;j<steps;j++){
          const v=i+j/steps,next=v+1/steps;
          const stripe=Math.floor((dist[index]+span*(j+.5)/steps)/1.36);
          if(outside&&stripe%2)continue;
          const skew=outside?.85/ds:0;
          ctx.beginPath();ctx.moveTo(...inner(v));ctx.lineTo(...outer(v+skew));
          ctx.lineTo(...outer(next+skew));ctx.lineTo(...inner(next));ctx.closePath();
          ctx.fillStyle=outside?'#fff9e737':stripe%2?paint:white;
          ctx.fill();
          if(inside){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.035;ctx.stroke()}
        }
      }
      stroke(band(.89),'#fff7db88',.055);
      stroke(band(.65),'#28314326',.04);
      stroke(band(.14),'#28314333',.04);
    }
    ctx.fillStyle='#47515b';ctx.fill(pavement);
    ctx.save();ctx.clip(pavement);
    const pathLine=line(path);
    // A broad darkened ribbon and two wheel bands imply rubber on the selected line.
    stroke(pathLine,'#141b2724',3.1);
    stroke(pathLine,'#141b2728',2.46);
    for(const side of [-1,1]){
      const wheelLine=line(v=>pos(v,sample(offset,v)+side*.79));
      stroke(wheelLine,'#0c142220',.65);
      stroke(wheelLine,'#0c142222',.31);
      stroke(line(edge(side,-.27)),'#18203644',.71);
      stroke(line(edge(side,-.14)),'#fff9e7',.15);
    }
    // Fixed asphalt texture in world space, avoiding a new random field per frame.
    ctx.save();
    ctx.transform(ux,-uy,uy,ux,0,0);ctx.translate(-ox,-oy);
    ctx.fillStyle=grain;
    const extent=2*Math.max(w,h)/scale;
    ctx.fillRect(ox-extent,oy-extent,extent*2,extent*2);
    ctx.restore();
    for(const station of [0,n]){
      if(station<from||station>to)continue;
      ctx.save();ctx.translate(...center(station));
      const [x,y]=center(station+.1),[a,b]=center(station-.1);
      ctx.rotate(Math.atan2(x-a,b-y));
      for(let i=-Math.ceil(left[0]/.37);i<Math.ceil(right[0]/.37);i++){
        for(let j=-1;j<1;j++){
          ctx.fillStyle=(i+j)%2?'#fffbeb':'#152234';
          ctx.fillRect(i*.37,j*.37,.38,.38);
        }
      }
      ctx.restore();
    }
    ctx.restore();
    ctx.lineDashOffset=from*ds;
    stroke(line(center),'#f6f5ea96',.082,[1.6,1.6]);
    accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    stroke(pathLine,'#101c2b9e',.36);stroke(pathLine,accent,.19);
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
    const idx=Math.floor(u)%n,next=(idx+1)%n;
    const steer=result.samples[idx].steer+(result.samples[next].steer-result.samples[idx].steer)*(u%1);
    car(ctx,c,accent,steer);
    ctx.fillStyle=$('driveState').dataset.state==='brake'?'#ff3026':$('driveState').dataset.state==='power'?'#40f8a1':'#fff';
    ctx.fillRect(-.52,c.wheelbase/2000+.27,1.04,.14);
  }
  new ResizeObserver(()=>draw(lap)).observe(canvas);
  new MutationObserver(()=>draw(lap)).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {refresh,draw};
}
