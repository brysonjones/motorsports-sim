import {races} from './race-data.mjs';
import {fieldAt,replayMap} from './replay.mjs';
import {models,clock} from './physics.mjs';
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
  const referenceName=historyLap.traceYear+' lap sample';
  toggle.title='Median time by distance from '+historyLap.samples+' filtered flying laps by '+historyLap.drivers+' drivers. This sample can differ from the full race median.';
  toggle.setAttribute('aria-label','Toggle '+referenceName+' from '+historyLap.samples+' sampled laps');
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
  toggle.onpointerenter=()=>{hover=models.length;paint()};
  toggle.onpointerleave=()=>{hover=null;paint()};
  toggle.onfocus=()=>{if(toggle.matches(':focus-visible')){hover=models.length;paint()}};
  toggle.onblur=()=>{hover=null;paint()};
  const inspect=$('traceInfo');
  const readouts=[...models,referenceName].map((name,j)=>{
    const row=document.createElement('div');
    const mark=document.createElement('i'),label=document.createElement('span'),value=document.createElement('b');
    mark.textContent=j<models.length?j+1:'R';label.textContent=name;
    row.append(mark,label,value);inspect.append(row);return row;
  });
  $('plotEnd').textContent=(route.length/1000).toFixed(3)+' km';
  function setMode(next){
    pointer=null;hover=null;
    mode=next;gaps=mode==='gaps';
    const race=mode==='track';
    $('overlay').classList.toggle('race',race);
    for(const button of $('compareModes').children)button.setAttribute('aria-pressed',button.dataset.mode===mode);
    $('chartTitles').firstChild.textContent=race?'Race clock':gaps?'Gap to fastest sim · s':'Elapsed time · s';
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
    inspect.hidden=true;
    toggle.classList.remove('focused');
    rows.forEach(row=>row.classList.remove('focused'));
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
    // Compare every visible curve at the pointer station, independently of playback.
    const cursor=pointer?Math.max(0,Math.min(1,(pointer.x-31)/(w-40))):position;
    const p=cursor*denom,k=Math.min(denom-1,Math.floor(p));
    const interpolate=fn=>fn(k)+(p-k)*(fn(k+1)-fn(k));
    const values=data.map((lap,j)=>lap.valid&&visible(j)?interpolate(i=>val(lap,i)):null);
    values.push(enabled()?interpolate(historical):null);
    const candidates=values.map((v,j)=>j).filter(j=>values[j]!==null);
    let focus=candidates.includes(hover)?hover:null;
    if(pointer&&candidates.length){
      const error=j=>Math.abs(y(values[j])-pointer.y);
      focus=candidates.reduce((best,j)=>error(j)<error(best)?j:best);
    }
    const color=j=>colors[j]??ink;
    const dash=[[],[6,3],[2,2],[12,2],[8,2,2,2],[7,4]];
    function drawCurve(j){
      const value=i=>j===models.length?historical(i):val(data[j],i);
      ctx.globalAlpha=focus===null||focus===j?1:.34;
      ctx.lineWidth=focus===j?3.75:j===active?3:j===models.length?2.2:1.85;
      ctx.setLineDash(dash[j]);ctx.strokeStyle=color(j);ctx.beginPath();
      for(let i=0;i<=denom;i++)ctx.lineTo(x(i/denom),y(value(i)));
      ctx.stroke();
      const u=position*denom,idx=Math.min(denom-1,Math.floor(u));
      const at=value(idx)+(u-idx)*(value(idx+1)-value(idx));
      ctx.fillStyle=color(j);
      if(j===models.length)ctx.fillRect(x(position)-4,y(at)-4,8,8);
      else{ctx.beginPath();ctx.arc(x(position),y(at),3.2,0,Math.PI*2);ctx.fill()}
    }
    for(const j of candidates)if(j!==focus)drawCurve(j);
    if(focus!==null)drawCurve(focus);
    ctx.globalAlpha=1;ctx.setLineDash([]);ctx.fillStyle=ink;
    ctx.fillRect(x(position),1,1,h-1);
    const delta=t=>(t>=0?'+':'')+t.toFixed(3)+' s';
    const format=t=>gaps?delta(t):clock(t);
    const u=position*denom,i=Math.min(denom-1,Math.floor(u));
    const at=historical(i)+(u-i)*(historical(i+1)-historical(i));
    toggle.children[1].textContent=referenceName+(enabled()?' · '+format(at):'');
    if(focus===null)return;
    (rows[focus]??toggle).classList.add('focused');
    ctx.globalAlpha=.55;ctx.fillRect(x(cursor),1,1,h-1);ctx.globalAlpha=1;
    for(const j of candidates){
      const px=x(cursor),py=y(values[j]);
      ctx.fillStyle=color(j);ctx.beginPath();ctx.arc(px,py,j===focus?5:3,0,Math.PI*2);ctx.fill();
    }
    ctx.strokeStyle=getComputedStyle(document.body).getPropertyValue('--paper');
    ctx.lineWidth=2;ctx.beginPath();ctx.arc(x(cursor),y(values[focus]),5,0,Math.PI*2);ctx.stroke();
    inspect.firstChild.textContent=(cursor*route.length/1000).toFixed(3)+' km · '+(gaps?'Gap':'Elapsed');
    readouts.forEach((row,j)=>{
      row.hidden=values[j]===null;
      row.classList.toggle('picked',j===focus);
      row.firstChild.style.background=color(j);
      if(!row.hidden)row.lastChild.textContent=format(values[j]);
    });
    inspect.hidden=false;
    const wide=x(cursor)+inspect.offsetWidth+15<w;
    inspect.style.left=Math.max(0,wide?x(cursor)+14:x(cursor)-inspect.offsetWidth-14)+'px';
    inspect.style.top=Math.max(0,Math.min(h-inspect.offsetHeight,y(values[focus])-inspect.offsetHeight/2))+'px';
  }
  function tick(f,elapsed){
    position=f;
    if($('overlay').hidden||!data)return;
    const race=racing();
    const seconds=race?Math.min(duration(),elapsed):elapsed;
    field=race?fieldAt(data,seconds):[];
    $('plotDistance').textContent=race?clock(seconds):(route.length*f/1000).toFixed(3)+' km';
    data.forEach((r,j)=>{
      if(r.pending)return;
      const car=field[j],u=(car?.fraction??f)*route.n,i=Math.min(Math.floor(u),route.n-1);
      const z=r.samples[i],state=phase(config,z.ax,z.drag),cols=rows[j].children;
      cols[1].textContent=!r.valid?'—':race?(seconds===0?'Start':car.leader?'Leader':'+'+car.gap.toFixed(3)+' s'):clock(r.time[i]+(u-i)*(r.time[i+1]-r.time[i]));
      cols[2].textContent=car?.finished?'—':Math.round(sample(r.v,u)*3.6)+' km/h';
      if(car)car.phase=state[0];
      cols[3].dataset.state=car?.finished?'finish':state[0];
      cols[3].textContent=car?.finished?'Finished':state[1];
    });
    paint();
  }
  function show(c,level,laps){
    current=laps?.[level];config=c;active=level;
    // Unsolved entries have no track marker, curve, gap or finish time.
    // Reuse only the active lap's clock for the indexed replay calculations.
    data=current?laps.map(lap=>lap||{pending:true,valid:false,time:current.time,seconds:current.seconds}):null;
    $('overlay').setAttribute('aria-busy',!data||data.some(l=>l.pending));
    rows.forEach((row,i)=>{
      const lap=laps?.[i],cols=row.children;
      cols[4].textContent=!lap?'…':lap.valid?clock(lap.seconds):'Excluded';
      cols[4].title=lap?lap.checks.errors.join(', '):'Calculating lap';
      if(!lap){
        cols[1].textContent=cols[2].textContent='—';
        cols[3].textContent='';delete cols[3].dataset.state;
      }
    });
    if(!current){
      tags=[];field=[];
      $('plotDistance').textContent='Calculating…';
      $('raceInfo').hidden=inspect.hidden=true;
      ctx.clearRect(0,0,canvas.width,canvas.height);
    }
  }
  function point(e){
    const box=canvas.getBoundingClientRect(),x=e.clientX-box.left;
    seek(racing()?map.nearest(x,e.clientY-box.top,position):Math.max(0,Math.min(1,(x-31)/(box.width-40))));
  }
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointer={x:e.offsetX,y:e.offsetY};point(e);
  };
  canvas.onpointermove=e=>{
    pointer={x:e.offsetX,y:e.offsetY};
    if(canvas.hasPointerCapture(e.pointerId))point(e);else paint();
  };
  canvas.onpointerleave=e=>{if(e.pointerType!=='touch'){pointer=null;paint()}};
  document.addEventListener('pointerdown',e=>{if(pointer&&e.target!==canvas){pointer=null;paint()}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){hover=null;pointer=null;paint()}});
  new ResizeObserver(paint).observe(canvas);
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {tick,show,duration};
}
