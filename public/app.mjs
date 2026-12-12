import { project, circuit, advance } from './track.mjs';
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

function run(geo) {
  const draw = drawCircuit($('track'),project(geo.geometry.coordinates));
  const meters = geo.properties.length;
  const slider=$('progress');
  slider.max=meters;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let lap=0, playing=false, previous=null, frame;
  const duration=24; // Display time only. No timing or vehicle data is implied.
  function render() {
    draw(lap);
    const distance=Math.round(lap*meters);
    slider.value=distance;
    slider.style.setProperty('--pos', (lap*100)+'%');
    slider.setAttribute('aria-valuetext',distance+' meters');
    $('distance').textContent=(distance/1000).toFixed(3);
  }
  function tick(now) {
    if (previous!==null) lap=advance(lap,(now-previous)/1000,Number($('rate').value),duration);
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
  $('reset').onclick=()=>{ lap=0; previous=null; render(); };
  $('rate').onchange=()=>{ $('rateText').textContent=$('rate').value+'×'; };
  slider.oninput=()=>{lap=slider.valueAsNumber/meters; previous=null; render();};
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
  render();
  play(!reduced.matches);
}

try {
  const response = await fetch('./data/suzuka.geojson');
  if (!response.ok) throw Error(response.status);
  run((await response.json()).features[0]);
} catch (error) {
  console.error(error);
  $('error').hidden=false;
  document.querySelector('footer').inert=true;
}
