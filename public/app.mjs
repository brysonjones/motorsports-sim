import {prepare} from './lines.mjs';
import {follower} from './follow.mjs';
import {garage} from './garage.mjs';
import { road, defaults, simulate, atTime, clock, models } from './physics.mjs';
import { project, circuit } from './track.mjs';
import { wheel } from './wheel.mjs';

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
$('landmark').innerHTML = wheel();

function drawCircuit(track, points) {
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
  // A few painted curb sections trace the insides of the tighter turns.
  for (const [a,b,offset] of [[.076,.092,11],[.099,.119,11],[.15,.171,-11],
    [.188,.21,11],[.221,.243,-11],[.256,.279,11],[.32,.346,11],
    [.439,.469,11],[.606,.635,-11],[.643,.663,-11],[.822,.844,-11],
    [.88,.891,-11],[.903,.916,11]]) {
    const path=document.createElementNS(track.namespaceURI,'path');
    path.setAttribute('d',segment(a,b,offset));
    path.setAttribute('stroke','var(--accent)');
    path.setAttribute('stroke-dasharray','6 4');
    $('kerbs').append(path);
  }
  $('pit').setAttribute('d','M759 77 Q785 82 811 105 L985 146 Q1016 148 1040 144');
  const start=position(0);
  $('finish').setAttribute('transform', 'translate('+start.x+' '+start.y+') rotate(13.5)');
  const bridge=segment(.793,.822);
  for (const path of $('bridge').children) path.setAttribute('d',bridge);
  const trail=$('trail');
  trail.setAttribute('d',track.getAttribute('d'));
  const tail=length*.022;
  trail.setAttribute('stroke-dasharray',tail+' '+(length-tail));
  return lap => {
    const {x,y}=position(lap);
    $('car').setAttribute('cx',x);
    $('car').setAttribute('cy',y);
    trail.setAttribute('stroke-dashoffset',tail-lap*length);
  };
}

function run(geo,widths) {
  const draw = drawCircuit($('track'),project(geo.geometry.coordinates));
  const meters = geo.properties.length;
  const slider=$('progress');
  slider.max=meters;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lap=0, playing=false, previous=null, frame;
  const route=road(project(geo.geometry.coordinates),meters);
  const paths=prepare(route,widths);
  if(url.searchParams.get('line')!=='center')route.paths=paths;
  const closeup=follower(route,fast=>{
    if(fast===!!route.paths)return;
    config=studio.resetModel();
    route.paths=fast?paths:null;
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      if(fast)u.searchParams.delete('line');else u.searchParams.set('line','center');
      history.replaceState(null,'',u);
    }
    solve();
  },u=>{play(false);seek(u)});
  let config={...defaults}, level=url.searchParams.get('model')==='transient'?4:3, result, elapsed=0;
  $('model').value=level;
  const studio=garage(route,(c,rebuild=true)=>{config=c;solve(rebuild)},seek);
  function solve(rebuild=true){
    result=simulate(route,config,level);
    $('modelType').textContent=level===4?'Model · 7 DOF ride':'Model · steady state';
    $('modelName').textContent=models[level];
    $('lapTime').textContent=clock(result.seconds);
    route.current=result.offset;
    closeup.refresh(result,config);
    studio.refresh(config,level,result,rebuild);
    seek(lap);
  }
  $('model').onchange=()=>{
    config=studio.resetModel();level=Number($('model').value);
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      if(level===4)u.searchParams.set('model','transient');else u.searchParams.delete('model');
      history.replaceState(null,'',u);
    }
    solve();
  };
  function seek(fraction) {
    lap=fraction;
    const x=lap*route.n,i=Math.min(Math.floor(x),route.n-1);
    elapsed=result.time[i]+(x-i)*(result.time[i+1]-result.time[i]);
    previous=null;
    render();
  }
  function render() {
    draw(lap);
    closeup.draw(lap);
    const x=lap*route.n, i=Math.floor(x)%route.n;
    const z=result.samples[i], next=result.samples[(i+1)%route.n];
    const interp=key=>z[key]+(next[key]-z[key])*(x-Math.floor(x));
    $('speed').textContent=Math.round(interp('v')*3.6);
    $('lat').textContent=(interp('ay')/9.80665).toFixed(2)+' g';
    $('lon').textContent=(interp('ax')/9.80665).toFixed(2)+' g';
    $('gear').textContent=z.gear;
    studio.tick(lap,z,interp);
    const distance=Math.round(lap*meters);
    slider.value=distance;
    slider.style.setProperty('--pos', (lap*100)+'%');
    slider.setAttribute('aria-valuetext',distance+' meters');
    $('distance').textContent=(distance/1000).toFixed(3);
  }
  function tick(now) {
    if (previous!==null) {
      elapsed=(elapsed+(now-previous)*Number($('rate').value)/1000)%result.seconds;
      lap=atTime(result,elapsed);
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
  slider.oninput=()=>seek(slider.valueAsNumber/meters);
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
  play(!reduced.matches);
}

try {
  const response = await fetch('./data/suzuka.geojson');
  if (!response.ok) throw Error(response.status);
  const widths=await fetch('./data/Suzuka.csv');
  if(!widths.ok)throw Error(widths.status);
  run((await response.json()).features[0],await widths.text());
} catch (error) {
  console.error(error);
  $('error').hidden=false;
  document.querySelector('footer').inert=true;
}
