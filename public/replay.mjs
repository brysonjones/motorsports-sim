import {mapDetails} from './track-art.mjs';
import {atTime,road} from './physics.mjs';
import {sample} from './lines.mjs';

// Everyone starts together. A lap ends at the flag, without independently looping.
export function fieldAt(laps,seconds){
  const field=laps.map((r,index)=>{
    const finished=seconds>=r.seconds;
    const fraction=finished?1:atTime(r,Math.max(0,seconds));
    return {index,fraction,finished,time:Math.max(0,Math.min(seconds,r.seconds))};
  });
  const eligible=field.filter(car=>laps[car.index].valid!==false);
  if(!eligible.length)return field;
  const first=eligible.reduce((a,b)=>b.fraction>a.fraction||
    (b.fraction===a.fraction&&b.time<a.time)?b:a);
  const t=laps[first.index].time;
  for(const car of field){
    const u=car.fraction*(t.length-1),i=Math.min(t.length-2,Math.floor(u));
    // Compare crossing times at the trailing model's current reference station.
    car.gap=Math.max(0,car.time-(t[i]+(t[i+1]-t[i])*(u-i)));
    car.leader=car.index===first.index;
  }
  return field;
}

// Space the numbered tags around closely grouped cars while keeping the
// actual on-track dots exactly at their simulated positions.
export function tagPositions(points,radius){
  const placed=[];
  for(const p of points){
    let best,score=Infinity;
    for(let k=0;k<24;k++){
      const angle=(p.index*2/5-.5+Math.ceil(k/2)*(k%2?1:-1)/12)*Math.PI;
      const x=p.x+radius*2.3*Math.cos(angle),y=p.y+radius*2.3*Math.sin(angle);
      const cost=k+placed.reduce((s,q)=>s+Math.max(0,radius*2.2-Math.hypot(x-q.tx,y-q.ty))*100,0)
        +points.reduce((s,q)=>s+Math.max(0,radius*1.65-Math.hypot(x-q.x,y-q.y))*20,0);
      if(cost<score){best={...p,tx:x,ty:y};score=cost}
      if(!score)break;
    }
    placed.push(best);
  }
  return placed;
}

export function replayMap(route,points){
  // Resample the poster rotation with the solver's spacing and smoothing.
  const {X,Y,n}=road(points,route.length,route.n,-(route.startIndex||0)*route.ds);
  const xmin=Math.min(...X),ymin=Math.min(...Y);
  const dx=Math.max(...X)-xmin,dy=Math.max(...Y)-ymin;
  const {turns,arrows}=mapDetails(X.map((x,i)=>[x,Y[i]]));
  let xs,ys,width,height,scale,background,backgroundKey;
  function nearest(x,y,previous){
    let dist=Infinity,station=0;
    if(!xs)return previous;
    for(let i=0;i<n;i++){
      const d=(xs[i]-x)**2+(ys[i]-y)**2;
      // Prefer continuity when dragging across the figure eight.
      const cost=d+Math.min(1,Math.abs(previous-i/n)*8)*16;
      if(cost<dist){dist=cost;station=i}
    }
    return station/n;
  }
  function paintTrack(ctx,w,h,r,stroke,ink,paper){
    ctx.lineCap='round';ctx.lineJoin='round';
    function track(start,end,size,color){
      ctx.lineWidth=size;ctx.strokeStyle=color;ctx.beginPath();
      ctx.moveTo(xs[start],ys[start]);
      for(let i=start+1;i<=end;i++)ctx.lineTo(xs[i%n],ys[i%n]);
      ctx.stroke();
    }
    ctx.globalAlpha=.16;track(0,n,stroke*2,ink);ctx.globalAlpha=1;
    if(h>205&&w>360){
      ctx.lineWidth=stroke*.32;ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      ctx.lineCap='butt';ctx.beginPath();
      for(let i=0;i<n;i++){
        const a=turns[i];
        if(Math.abs(a.bend)<.11)continue;
        const side=Math.sign(a.bend)*stroke*.74,j=(i+1)%n,b=turns[j];
        ctx.moveTo(xs[i]+a.nx*side,ys[i]+a.ny*side);
        ctx.lineTo(xs[j]+b.nx*side,ys[j]+b.ny*side);
      }
      ctx.stroke();ctx.lineCap='round';
    }
    track(0,n,stroke,ink);
    for(const [x,y,angle] of arrows){
      ctx.save();ctx.translate(w/2+(x-xmin-dx/2)*scale,h/2+(y-ymin-dy/2)*scale);
      ctx.rotate(angle);ctx.scale(stroke,stroke);
      ctx.beginPath();ctx.moveTo(-.3,-.24);ctx.lineTo(.17,0);ctx.lineTo(-.3,.24);
      ctx.lineWidth=.16;ctx.strokeStyle=paper;ctx.stroke();ctx.restore();
    }
    if(route.bridge){
      const a=(Math.round(route.bridge[0]*n)+n-route.startIndex)%n,b=(Math.round(route.bridge[1]*n)+n-route.startIndex)%n;
      track(a,b,stroke+5,paper);track(a,b,stroke,ink);
    }
    ctx.save();ctx.translate(xs[0],ys[0]);
    ctx.rotate(Math.atan2(ys[1]-ys[n-1],xs[1]-xs[n-1]));
    const size=r*.52;
    for(let a=-1;a<2;a++)for(let b=-2;b<2;b++){
      ctx.fillStyle=(a+b)%2?ink:paper;ctx.fillRect((a-.5)*size,b*size,size+.2,size+.2);
    }
    ctx.restore();
  }
  function draw(ctx,w,h,field,colors,ink,paper,dark){
    const r=Math.max(7,Math.min(12,w/52,h/20)),pad=r*3.6;
    if(w!==width||h!==height){
      scale=Math.max(.001,Math.min((w-2*pad)/dx,(h-2*pad)/dy));
      xs=X.map(x=>w/2+(x-xmin-dx/2)*scale);
      ys=Y.map(y=>h/2+(y-ymin-dy/2)*scale);
      width=w;height=h;
    }
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([]);
    // Redraw asphalt, kerbs, arrows and timing line only on resize/theme change.
    const stroke=r*.77,key=[w,h,ctx.canvas.width,ctx.canvas.height,ink,paper].join('/');
    if(key!==backgroundKey){
      background??=document.createElement('canvas');
      background.width=ctx.canvas.width;background.height=ctx.canvas.height;
      const layer=background.getContext('2d');
      layer.setTransform(ctx.getTransform());
      paintTrack(layer,w,h,r,stroke,ink,paper);
      backgroundKey=key;
    }
    ctx.save();ctx.resetTransform();ctx.drawImage(background,0,0);ctx.restore();
    const tags=tagPositions(field.map(car=>({...car,x:sample(xs,car.fraction*n),y:sample(ys,car.fraction*n)})),r);
    function circle(x,y,radius,color){
      ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);
      ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=paper;ctx.lineWidth=1.6;ctx.stroke();
    }
    for(const {fraction,phase,finished} of tags){
      if(finished||fraction<=0||phase==='coast')continue;
      const end=fraction*n;
      ctx.beginPath();
      for(let i=Math.max(0,end-9);i<end;i++)ctx.lineTo(sample(xs,i),sample(ys,i));
      ctx.lineTo(sample(xs,end),sample(ys,end));
      ctx.lineWidth=stroke*.65;ctx.strokeStyle=phase==='brake'?'#ff4234':'#00bd80';ctx.stroke();
    }
    for(const {x,y,tx,ty,index} of tags){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);
      ctx.strokeStyle=paper;ctx.lineWidth=3.6;ctx.stroke();
      ctx.strokeStyle=colors[index];ctx.lineWidth=1.6;ctx.stroke();
    }
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(r*1.26)+'px Plex, monospace';
    for(const {index,x,y,tx,ty} of tags){
      circle(x,y,r*.49,colors[index]);
      circle(tx,ty,r,colors[index]);
      ctx.fillStyle=dark?'#102522':'#fff';ctx.fillText(index+1,tx,ty+.6);
    }
    ctx.restore();
    return tags;
  }
  return {draw,nearest};
}
