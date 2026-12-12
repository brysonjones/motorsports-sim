import {races} from './race-data.mjs';
import {fieldAt,replayMap} from './replay.mjs';
import {models,simulate,clock} from './physics.mjs';
import {sample} from './lines.mjs';
const $=id=>document.getElementById(id);
export function phase(car,ax,drag){
  if(ax*car.mass+drag < -100)return ['brake','Braking'];
  if(ax>.15)return ['power','Accelerating'];
  if(ax<-.15)return ['coast','Slowing'];
  return ['coast','Steady'];
}
export function comparison(route,points,seek,redraw){
  const map=replayMap(route,points);
  const historyLap=races[route.slug],toggle=$('traceToggle');
  const sampled=f=>{
    const a=historyLap.trace,t=f*(a.length-1),i=Math.min(a.length-2,Math.floor(t));
    return (a[i]+(a[i+1]-a[i])*(t-i))/1000;
  };
  const enabled=()=>toggle.getAttribute('aria-pressed')==='true';
  const count=document.createElement('span');
  count.className='traceCount';
  count.textContent=' · '+historyLap.samples+' laps';
  toggle.append(count);
  toggle.title='Toggle the measured speed sample · '+historyLap.samples+' laps by '+historyLap.drivers+' drivers. Select the race median above for details.';
  toggle.onclick=()=>{toggle.setAttribute('aria-pressed',!enabled());paint()};
  let mode='track',field=[],tags=[],hover=null,pointer=null;
  const racing=()=>!$('overlay').hidden&&mode==='track';
  const duration=()=>racing()&&data?Math.max(...data.map(lap=>lap.valid?lap.seconds:0))||current.seconds:0;
  const canvas=$('timing'),ctx=canvas.getContext('2d');
  let data,config,active,position=0,gaps=false,current;
  const rows=models.map((name,j)=>{
    const row=document.createElement('div');
    row.className='modelRow';
    row.innerHTML='<button aria-pressed="true" title="Toggle model visibility"><i aria-hidden="true">'+(j+1)+'</i>'+name+'</button><span></span><span></span><span class="drive"></span><b></b>';
    row.firstChild.onclick=()=>{
      const b=row.firstChild;
      b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');redraw();
    };
    row.onpointerenter=()=>{hover=j;paint()};
    row.onpointerleave=()=>{hover=null;paint()};
    row.firstChild.onfocus=()=>{if(row.firstChild.matches(':focus-visible')){hover=j;paint()}};
    row.firstChild.onblur=()=>{hover=null;paint()};
    $('legends').append(row);
    return row;
  });
  $('plotEnd').textContent=(route.length/1000).toFixed(3)+' km';
  function setMode(next){
    mode=next;gaps=mode==='gaps';
    const race=mode==='track';
    $('overlay').classList.toggle('race',race);
    for(const button of $('compareModes').children)button.setAttribute('aria-pressed',button.dataset.mode===mode);
    $('chartTitles').firstChild.textContent=race?'Race clock':gaps?'Gap to fastest lap · s':'Elapsed time · s';
    $('plotAxis').hidden=race;
    $('legends').firstChild.children[1].textContent=race?'Gap':'Elapsed';
    canvas.setAttribute('aria-label',race?'Five models racing on '+route.name+'. Numbers match the timing table. Scrub elapsed time with the slider.':'Overlaid lap times by distance. Use the lap slider to compare at the same location.');
  }
  const query=new URL(location.href).searchParams.get('plot');
  setMode(['time','gaps'].includes(query)?query:'track');
  for(const button of $('compareModes').children)button.onclick=()=>{
    setMode(button.dataset.mode);
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      if(mode==='track')u.searchParams.delete('plot');else u.searchParams.set('plot',mode);
      history.replaceState(null,'',u);
    }
    seek(position);
  };
  function visible(j){return rows[j].firstChild.getAttribute('aria-pressed')==='true'}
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
    rows.forEach((row,j)=>row.style.setProperty('--series',colors[j]));
    ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
    const info=$('raceInfo');
    info.hidden=true;
    if(racing()){
      tags=map.draw(ctx,w,h,field.filter(c=>visible(c.index)&&data[c.index].valid),colors,ink,getComputedStyle(document.documentElement).getPropertyValue('--paper').trim(),dark);
      const tag=tags.find(t=>t.index===hover)??(pointer&&tags.find(t=>Math.hypot(t.tx-pointer.x,t.ty-pointer.y)<16||Math.hypot(t.x-pointer.x,t.y-pointer.y)<8));
      if(tag){
        const j=tag.index;
        info.textContent=models[j]+' · '+rows[j].children[1].textContent+' · '+rows[j].lastChild.textContent;
        info.hidden=false;
        info.style.left=Math.max(0,Math.min(w-info.offsetWidth,tag.tx-info.offsetWidth/2))+'px';
        info.style.top=(tag.ty>info.offsetHeight+20?tag.ty-info.offsetHeight-16:tag.ty+16)+'px';
      }
      return;
    }
    const denom=route.n,ref=data.reduce((a,b)=>a.valid!==b.valid?(a.valid?a:b):a.seconds<b.seconds?a:b);
    const val=(r,i)=>r.time[i]-(gaps?ref.time[i]:0);
    const step=gaps?5:30;
    let lo=0,hi=0;
    for(const lap of data)for(let i=0;i<=denom;i++){const z=val(lap,i);lo=Math.min(lo,z);hi=Math.max(hi,z)}
    const historical=i=>sampled(i/denom)-(gaps?ref.time[i]:0);
    if(enabled())for(let i=0;i<=denom;i++){const t=historical(i);hi=Math.max(hi,t);lo=Math.min(lo,t)}
    lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
    const x=f=>31+f*(w-40),y=t=>h-10-(t-lo)/(hi-lo)*(h-21);
    ctx.fillStyle=ink;ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.font='10px Plex, monospace';
    ctx.setLineDash([]);
    for(let j=lo;j<=hi;j+=step){
      ctx.fillText(j,0,y(j)+3);ctx.globalAlpha=.19;ctx.fillRect(30,y(j),w-35,1);ctx.globalAlpha=1;
    }
    data.forEach((r,j)=>{
      const row=rows[j];
      if(!r.valid||row.firstChild.getAttribute('aria-pressed')==='false')return;
      ctx.lineWidth=j===active?3:1.85;
      ctx.setLineDash([[],[6,3],[2,2],[12,2],[8,2,2,2]][j]);
      ctx.strokeStyle=colors[j];ctx.beginPath();
      for(let i=0;i<=denom;i++)ctx.lineTo(x(i/denom),y(val(r,i)));
      ctx.stroke();
      const u=position*denom,idx=Math.min(denom-1,Math.floor(u));
      const at=val(r,idx)+(u-idx)*(val(r,idx+1)-val(r,idx));
      ctx.fillStyle=colors[j];ctx.beginPath();ctx.arc(x(position),y(at),3.2,0,Math.PI*2);ctx.fill();
    });
    const u=position*denom,i=Math.min(denom-1,Math.floor(u));
    const at=historical(i)+(u-i)*(historical(i+1)-historical(i));
    toggle.children[1].textContent=historyLap.traceYear+' sample'+(enabled()?' · '+(gaps?(at>=0?'+':'')+at.toFixed(2)+' s':clock(at)):'');
    if(enabled()){
      ctx.setLineDash([7,4]);ctx.strokeStyle=ink;ctx.lineWidth=2.2;ctx.beginPath();
      for(let i=0;i<=denom;i++)ctx.lineTo(x(i/denom),y(historical(i)));
      ctx.stroke();ctx.fillStyle=ink;ctx.fillRect(x(position)-4,y(at)-4,8,8);
    }
    ctx.setLineDash([]);ctx.fillStyle=ink;ctx.fillRect(x(position),1,1,h-1);
  }
  function tick(f,elapsed){
    position=f;
    if($('overlay').hidden||!data)return;
    const race=racing();
    const seconds=race?Math.min(duration(),elapsed):elapsed;
    field=race?fieldAt(data,seconds):[];
    $('plotDistance').textContent=race?clock(seconds):(route.length*f/1000).toFixed(3)+' km';
    data.forEach((r,j)=>{
      const car=field[j],u=(car?.fraction??f)*route.n,i=Math.min(Math.floor(u),route.n-1);
      const z=r.samples[i],state=phase(config,z.ax,z.drag),cols=rows[j].children;
      cols[1].textContent=!r.valid?'—':race?(seconds===0?'Start':car.leader?'Leader':'+'+car.gap.toFixed(3)+' s'):clock(r.time[i]+(u-i)*(r.time[i+1]-r.time[i]));
      cols[2].textContent=car?.finished?'—':Math.round(sample(r.v,u)*3.6)+' km/h';
      if(car)car.phase=state[0];
      cols[3].dataset.state=car?.finished?'finish':state[0];
      cols[3].textContent=car?.finished?'Finished':state[1];
      cols[4].textContent=r.valid?clock(r.seconds):'Excluded';
      cols[4].title=r.checks.errors.join(', ');
    });
    paint();
  }
  function show(c,level,lap){
    if(lap!==current){
      current=lap;config=c;active=level;
      data=models.map((m,i)=>i===level?lap:simulate(route,c,i));
    }
  }
  function point(e){
    const box=canvas.getBoundingClientRect(),x=e.clientX-box.left;
    seek(racing()?map.nearest(x,e.clientY-box.top,position):Math.max(0,Math.min(1,(x-31)/(box.width-40))));
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);point(e)};
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId))point(e);
    else if(racing()){pointer={x:e.offsetX,y:e.offsetY};paint()}
  };
  canvas.onpointerleave=()=>{pointer=null;paint()};
  new ResizeObserver(paint).observe(canvas);
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {tick,show,duration};
}
