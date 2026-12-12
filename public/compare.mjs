import {models,simulate,clock} from './physics.mjs';
import {sample} from './lines.mjs';
const $=id=>document.getElementById(id);
export function phase(car,ax,drag){
  if(ax*car.mass+drag < -100)return ['brake','Braking'];
  if(ax>.15)return ['power','Accelerating'];
  if(ax<-.15)return ['coast','Slowing'];
  return ['coast','Steady'];
}
export function comparison(route,seek){
  const canvas=$('timing'),ctx=canvas.getContext('2d');
  let data,config,active,position=0,gaps=false,current;
  const rows=models.map((name,j)=>{
    const row=document.createElement('div');
    row.className='modelRow';
    row.innerHTML='<button aria-pressed="true" title="Toggle trace"><i></i>'+name+'</button><span></span><span></span><span class="drive"></span><b></b>';
    row.firstChild.onclick=()=>{
      const b=row.firstChild;
      b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');paint();
    };
    $('legends').append(row);
    return row;
  });
  $('plotEnd').textContent=(route.length/1000).toFixed(3)+' km';
  $('plotMode').onclick=()=>{
    gaps=!gaps;
    $('plotMode').textContent=gaps?'Elapsed time':'Show time gaps';
    $('chartTitles').firstChild.textContent=gaps?'Gap to fastest lap · s':'Elapsed time · s';
    paint();
  };
  function paint(){
    if(!data||$('overlay').hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
    if(w<50||h<30)return;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    const dark=document.documentElement.dataset.palette==='club-green';
    const colors=dark?['#ffe3ae','#56dce6','#ff91cf','#e0f247','#ff9671']:['#155bb0','#007464','#8c3595','#bd3908','#202736'];
    const ink=getComputedStyle(document.body).color;
    const denom=route.n,ref=data.reduce((a,b)=>a.seconds<b.seconds?a:b);
    const val=(r,i)=>r.time[i]-(gaps?ref.time[i]:0);
    const step=gaps?5:30;
    let lo=0,hi=0;
    for(const lap of data)for(let i=0;i<=denom;i++){const z=val(lap,i);lo=Math.min(lo,z);hi=Math.max(hi,z)}
    lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
    const x=f=>31+f*(w-40),y=t=>h-10-(t-lo)/(hi-lo)*(h-21);
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.font='10px Plex, monospace';
    ctx.setLineDash([]);
    for(let j=lo;j<=hi;j+=step){
      ctx.fillText(j,0,y(j)+3);ctx.globalAlpha=.19;ctx.fillRect(30,y(j),w-35,1);ctx.globalAlpha=1;
    }
    data.forEach((r,j)=>{
      const row=rows[j];
      row.style.setProperty('--series',colors[j]);
      if(row.firstChild.getAttribute('aria-pressed')==='false')return;
      ctx.lineWidth=j===active?3:1.85;
      ctx.setLineDash([[],[6,3],[2,2],[12,2],[8,2,2,2]][j]);
      ctx.strokeStyle=colors[j];ctx.beginPath();
      for(let i=0;i<=denom;i++)ctx.lineTo(x(i/denom),y(val(r,i)));
      ctx.stroke();
      const u=position*denom,idx=Math.min(denom-1,Math.floor(u));
      const at=val(r,idx)+(u-idx)*(val(r,idx+1)-val(r,idx));
      ctx.fillStyle=colors[j];ctx.beginPath();ctx.arc(x(position),y(at),3.2,0,Math.PI*2);ctx.fill();
    });
    ctx.setLineDash([]);ctx.fillStyle=ink;ctx.fillRect(x(position),1,1,h-1);
  }
  function tick(f){
    position=f;
    if($('overlay').hidden||!data)return;
    $('plotDistance').textContent=(route.length*f/1000).toFixed(3)+' km';
    data.forEach((r,j)=>{
      const u=f*route.n,i=Math.min(Math.floor(u),route.n-1);
      const z=r.samples[i],state=phase(config,z.ax,z.drag),cols=rows[j].children;
      cols[1].textContent=clock(r.time[i]+(u-i)*(r.time[i+1]-r.time[i]));
      cols[2].textContent=Math.round(sample(r.v,u)*3.6)+' km/h';
      cols[3].dataset.state=state[0];cols[3].textContent=state[1];
      cols[4].textContent=clock(r.seconds);
    });
    paint();
  }
  function show(c,level,lap){
    if(lap!==current){
      current=lap;config=c;active=level;
      data=models.map((m,i)=>i===level?lap:simulate(route,c,i));
    }
    tick(position);
  }
  function point(e){seek(Math.max(0,Math.min(1,(e.clientX-canvas.getBoundingClientRect().left-31)/(canvas.clientWidth-40))))}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);point(e)};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))point(e)};
  new ResizeObserver(paint).observe(canvas);
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {tick,show};
}
