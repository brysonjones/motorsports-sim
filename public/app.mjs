import {pacePanel} from './pace.mjs';
import {posterArt} from './track-art.mjs';
import {modelPicker} from './model-picker.mjs';
import {bookFor} from './season.mjs';
import {trackFor,mapPoints} from './tracks.mjs';
import {phase,comparison} from './compare.mjs';
import {follower} from './follow.mjs';
import {garage} from './garage.mjs';
import {lapRunner} from './lap-runner.mjs';
import { atTime, clock, models } from './physics.mjs';
import { circuit } from './track.mjs';

const $ = id => document.getElementById(id);
const root = document.documentElement;
const picker = $('choices');
const url = new URL(location.href);
const palettes = [...picker.children];
function setPalette(value) {
  const match = palettes.find(b => b.dataset.palette === value) || palettes.find(b => b.dataset.palette === "pacific");
  root.dataset.palette = match.dataset.palette;
  for (const b of palettes) b.setAttribute('aria-pressed', String(b === match));
}
setPalette(url.searchParams.get('palette') || root.dataset.palette);
function menu(open) {
  picker.hidden = !open;
  $('theme').setAttribute('aria-expanded', String(open));
}
$('theme').onclick = () => menu(picker.hidden);
palettes.forEach(button => button.onclick = () => {
  setPalette(button.dataset.palette);
  const url=new URL(location.href);
  url.searchParams.set('palette', root.dataset.palette);
  if (url.protocol !== 'file:') history.replaceState(null, '', url);
  menu(false);
  $('theme').focus();
});
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('.picker')) menu(false);
});
document.querySelector('.picker').addEventListener('focusout', e => {
  if (!e.currentTarget.contains(e.relatedTarget)) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !picker.hidden) {
    menu(false);
    $('theme').focus();
  }
});
if (!document.fullscreenEnabled) {
  $('expand').remove();
  document.querySelector('.settings').classList.add('compact');
} else {
  $('expand').onclick = () => document.fullscreenElement
    ? document.exitFullscreen() : root.requestFullscreen();
  document.onfullscreenchange = () => {
    const full = !!document.fullscreenElement;
    const label = full ? 'Exit fullscreen' : 'Enter fullscreen';
    $('expand').title = label;
    $('expand').setAttribute('aria-label', label);
    $('expand').querySelector('path').setAttribute('d', full
      ? 'M3 9h6V3m6 0v6h6M9 21v-6H3m18 0h-6v6'
      : 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6');
  };
}

function drawCircuit(track, points, crossing, origin) {
  track.setAttribute('d', circuit(points));
  const length = track.getTotalLength();
  const position = u => track.getPointAtLength(((u%1+1)%1)*length);
  function segment(from, to, offset = 0, steps = 64) {
    const line = [];
    for (let i=0; i<=steps; i++) {
      const u=from+(to-from)*i/steps;
      const {x,y}=position(u);
      const a=position(u-.0007), b=position(u+.0007);
      const angle=Math.atan2(b.y-a.y,b.x-a.x);
      line.push((i?'L':'M')+(x-offset*Math.sin(angle)).toFixed(2)+' '+(y+offset*Math.cos(angle)).toFixed(2));
    }
    return line.join('');
  }
  posterArt(track,position);
  const start=position(origin),ahead=position(origin+.001);
  const rotation=Math.atan2(ahead.y-start.y,ahead.x-start.x)*180/Math.PI;
  $('finish').setAttribute('transform', 'translate('+start.x+' '+start.y+') rotate('+rotation+')');
  if(crossing){
    const bridge=segment(...crossing);
    for(const path of $('bridge').children)path.setAttribute('d',bridge);
  }
  const trail=$('trail');
  trail.setAttribute('d',track.getAttribute('d'));
  const tail=length*.022;
  trail.setAttribute('stroke-dasharray',tail+' '+(length-tail));
  return lap => {
    lap=(lap+origin)%1;
    const {x,y}=position(lap);
    $('car').setAttribute('cx',x);
    $('car').setAttribute('cy',y);
    trail.setAttribute('stroke-dashoffset',tail-lap*length);
  };
}

function run(calendar) {
  const key='motorsports-last-circuit';
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const find=slug=>calendar.find(e=>e.slug===slug);
  const event=find(url.searchParams.get('track'))||find(saved)||calendar[0];
  try{localStorage.setItem(key,event.slug)}catch{}
  if(location.protocol!=='file:'&&url.searchParams.get('track')!==event.slug){
    url.searchParams.set('track',event.slug);
    history.replaceState(null,'',url);
  }
  const meters=event.length,km=(meters/1000).toFixed(3);
  const points=mapPoints(event);
  const {route}=trackFor(event,null,url.searchParams.get('line')!=='center');
  const draw = drawCircuit($('track'),points,event.bridge,route.startIndex/route.n);
  for(const e of calendar)$('venueMenu').add(new Option(String(e.round).padStart(2,'0')+' · '+e.name,e.slug));
  $('venueMenu').value=event.slug;
  $('venueMenu').onchange=()=>{
    const next=new URL(location.href);next.searchParams.delete('at');next.searchParams.set('track',$('venueMenu').value);location.href=next;
  };
  root.style.setProperty('--venue-length',event.name.length);
  $('trackName').textContent=$('setupTrack').textContent=event.name;
  document.title=event.name+' · '+document.title;
  document.querySelector('h1').textContent=event.name;
  $('map').setAttribute('aria-label',event.name+' circuit and current car position');
  $('traceTotal').textContent=km+' km';
  document.querySelector('.total').textContent=' / '+km;
  document.querySelector('.facts').textContent=event.country+' / '+km+' km / R'+String(event.round).padStart(2,'0');
  const slider=$('progress'),poster=document.querySelector('.poster');
  slider.max=meters;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lap=0, playing=false, previous=null, frame;
  const pace=pacePanel(event);
  const overlay=comparison(route,points,seek,render);
  const closeup=follower(route,u=>{play(false);seek(u)});
  const store=bookFor(event.slug);
  const mapMode=url.searchParams.get('aero');
  if(['map','basic'].includes(mapMode)&&store.book.base.mapped!==Number(mapMode==='map')){
    store.store({...store.book.base,mapped:Number(mapMode==='map')},true);
  }
  let config=store.get(), level=url.searchParams.get('model')==='transient'?4:3, result, elapsed=0;
  const modelId=['point','bicycle','full','aero','transient'];
  const requested=modelId.indexOf(url.searchParams.get('model'));
  if(requested>=0)level=requested;
  $('model').value=level;
  modelPicker($('model'));
  const requestLaps=lapRunner(route);
  const studio=garage(route,(c,rebuild=true,delay=0)=>{config=c;solve(rebuild,delay)},seek,store,calendar);
  let warmup;
  function solve(rebuild=true,delay=0){
    clearTimeout(warmup);
    const compare=!$('overlay').hidden;
    const keepTime=overlay.duration();
    $('modelType').textContent=config.mapped&&level>=3?'Model · aero map':level===4?'Model · 7 DOF ride':'Model · steady state';
    $('modelName').textContent=models[level];
    let installed=false;
    requestLaps(config,level,compare,laps=>{
      if(compare)overlay.show(config,level,laps);
      if(installed){render();return}
      installed=true;
      const changed=result!==laps[level];
      result=laps[level];
      $('lapTime').removeAttribute('aria-busy');
      slider.disabled=false;
      $('raceReference').disabled=false;
      $('lapTime').textContent=result.valid?clock(result.seconds):'Excluded';
      $('lapTime').title=result.valid?'Open Garage for lap checks':result.checks.errors.join(', ')+' · See Garage';
      if(changed){
        pace(result);
        route.current=result.offset;
        closeup.refresh(result,config);
      }
      studio.refresh(config,level,result,rebuild);
      // Give the first lap and navigation priority. Warm the other models only
      // on the circuit screen, after a quiet interval, using the same queue.
      if(!poster.hidden&&navigator.hardwareConcurrency>2&&!navigator.connection?.saveData){
        warmup=setTimeout(()=>{
          if(!document.hidden&&!poster.hidden&&!document.querySelector('dialog[open]'))
            requestLaps(config,level,true,()=>{});
        },450);
      }
      if(keepTime&&overlay.duration())seekTime(Math.min(elapsed,overlay.duration()));else seek(lap);
    },delay);
    // Cache hits install immediately. For new inputs, keep controls responsive
    // while preventing playback or exports from using the preceding setup.
    if(!installed){
      result=null;
      previous=null;
      slider.disabled=true;
      $('lapTime').setAttribute('aria-busy','true');
      $('lapTime').textContent='Solving…';
      $('lapTime').title='Calculating lap';
      $('raceReference').disabled=true;
      if(compare)overlay.show(config,level,null);
      studio.prepare(config,level,rebuild);
      rebuild=false;
    }
  }
  $('model').onchange=()=>{
    config=studio.resetModel();level=Number($('model').value);
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      u.searchParams.set('model',modelId[level]);
      history.replaceState(null,'',u);
    }
    solve();
  };
  function seek(fraction) {
    lap=fraction;
    if(!result)return;
    const x=lap*route.n,i=Math.min(Math.floor(x),route.n-1);
    elapsed=result.time[i]+(x-i)*(result.time[i+1]-result.time[i]);
    previous=null;
    render();
  }
  function seekTime(seconds){
    elapsed=seconds;
    lap=atTime(result,Math.min(result.seconds,elapsed));
    previous=null;render();
  }
  function render() {
    if(!result)return;
    if(!poster.hidden)draw(lap);

    const x=lap*route.n, i=Math.floor(x)%route.n;
    const z=result.samples[i], next=result.samples[(i+1)%route.n];
    // Discrete driver commands and engine readings belong to one gear.
    const interp=key=>['dc','iceKW','rpm'].includes(key)?z[key]:z[key]+(next[key]-z[key])*(x-Math.floor(x));
    const duration=overlay.duration(),finished=duration&&elapsed>=result.seconds;
    const [state,label]=finished?['finish','Finished']:phase(config,z.ax,z.drag);
    $('driveState').dataset.state=state;$('driveState').textContent=label;
    $('car').setAttribute('fill',state==='brake'?'#ef4038':state==='power'?'#00a66d':'var(--accent)');
    closeup.draw(lap);overlay.tick(lap,elapsed);
    $('speed').textContent=finished?'—':Math.round(interp('v')*3.6);
    $('lat').textContent=(interp('ay')/9.80665).toFixed(2)+' g';
    $('lon').textContent=(interp('ax')/9.80665).toFixed(2)+' g';
    $('gear').textContent=z.gear;
    studio.tick(lap,z,interp,previous===null);
    const time=Math.min(duration,elapsed);
    const max=duration?Math.round(duration*1000):meters;
    if(Number(slider.max)!==max){
      slider.max=max;
      slider.step='1';
      slider.setAttribute('aria-label',duration?'Race clock':'Lap position');
      document.querySelector('.total').textContent=' / '+(duration?clock(duration):km);
      $('units').textContent=duration?'':' km';
    }
    const distance=duration?Math.round(time*1000):Math.round(lap*meters);
    slider.value=distance;
    slider.style.setProperty('--pos', (distance/max*100)+'%');
    slider.setAttribute('aria-valuetext',duration?time.toFixed(3)+' seconds':distance+' meters');
    $('distance').textContent=duration?clock(time):(distance/1000).toFixed(3);
  }
  function tick(now) {
    if(!result){frame=requestAnimationFrame(tick);return}
    if (previous!==null) {
      const duration=overlay.duration();
      elapsed=(elapsed+(now-previous)*Number($('rate').value)/1000)%(duration?duration+2:result.seconds);
      lap=atTime(result,Math.min(elapsed,result.seconds));
    }
    previous=now;
    render();
    frame=requestAnimationFrame(tick);
  }
  function play(on) {
    playing=on;
    cancelAnimationFrame(frame);
    previous=null;
    if (playing) frame=requestAnimationFrame(tick);
    const label=on?'Pause':'Play';
    $('play').setAttribute('aria-label',label);
    $('play').title=label;
    $('playIcon').setAttribute('d',on?'M6 4h4v16H6zm8 0h4v16h-4z':'M6 3L21 12 6 21Z');
  }
  $('play').onclick=()=>play(!playing);
  $('reset').onclick=()=>seek(0);
  $('rate').onchange=()=>{ $('rateText').textContent=$('rate').value+'×'; };
  slider.oninput=()=>{
    const duration=overlay.duration();
    if(duration)seekTime(slider.value===slider.max?duration:slider.valueAsNumber/1000);
    else seek(slider.valueAsNumber/meters);
  };
  slider.onkeydown=e=>{
    const duration=overlay.duration();
    if(!duration||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    seekTime(Math.max(0,Math.min(duration,elapsed+(e.key==='ArrowLeft'?-.5:.5))));
  };
  let resume=false;
  slider.onpointerdown=e=>{
    resume=playing;
    slider.setPointerCapture(e.pointerId);
    play(false);
  };
  slider.onlostpointercapture=()=>{ if(resume) play(true); resume=false; };
  document.addEventListener('visibilitychange',()=>{previous=null;});
  reduced.addEventListener('change',()=>{if(reduced.matches) play(false);});
  document.addEventListener('keydown',e=>{
    if(e.code==='Space' && e.target===document.body && !e.repeat) {
      e.preventDefault();
      play(!playing);
    }
  });
  solve();
  $('compareTab').onclick=()=>{
    if(!$('overlay').hidden)return;
    if(!$('workbench').hidden)$('circuit').click();
    poster.hidden=true;
    $('overlay').hidden=false;
    $('circuit').setAttribute('aria-pressed','false');
    $('compareTab').setAttribute('aria-pressed','true');
    solve(false);
    if(location.protocol!=='file:'){const u=new URL(location.href);u.searchParams.set('view','compare');history.replaceState(null,'',u)}
  };
  if(url.searchParams.get('view')==='compare')$('compareTab').click();
  const at=Number(url.searchParams.get('at'));
  const pinned=url.searchParams.has('at')&&Number.isFinite(at)&&at>=0&&at<=meters;
  if(pinned)seek(at/meters);
  play(!reduced.matches&&!pinned);
  if(url.searchParams.get('view')==='season')$('season').click();
}

try {
  const response = await fetch('./data/calendar.json');
  if (!response.ok) throw Error(response.status);
  run(await response.json());
} catch (error) {
  console.error(error);
  $('error').hidden=false;
  document.querySelector('footer').inert=true;
}
