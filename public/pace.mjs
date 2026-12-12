import {races} from './race-data.mjs';
import {clock} from './physics.mjs';

const $=id=>document.getElementById(id);
const time=ms=>clock(Math.round(ms)/1000);

export function pacePanel(event){
  const r=races[event.slug],panel=$('paceDialog'),slider=$('raceLap'),chart=$('paceChart');
  const values=r.series, n=values.length,total=r.counts.reduce((a,b)=>a+b,0);
  const ordered=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const high=ordered.at(-1),trim=Math.min(high,Math.max(r.median+9000,ordered[Math.floor(ordered.length*.86)]*1.03));
  let full=high<=trim*1.05,sim;
  $('referenceYear').textContent=r.year+' median';
  $('raceTime').textContent=$('paceMedian').textContent=time(r.median);
  $('paceTitle').textContent=event.name+' · '+r.year;
  $('paceNotes').textContent='Median of '+total.toLocaleString('en-US')+' timed race laps, including pit stops, traffic and interruptions. The simulator runs one flying lap.'+(r.year!==2026?' This was the latest Grand Prix here through 2026.':'');
  $('sampleNotes').textContent='Distance plot · '+r.traceYear+' median from '+r.samples+' laps by '+r.drivers+' drivers. Distance is estimated from speed and aligned at the estimated timing line.'+(r.traceYear!==r.year?' The 2026 telemetry did not match this circuit.':'');
  $('paceSource').textContent=(r.year===2021?'Jolpica':'OpenF1')+' laps ↗';
  $('paceSource').href=r.source;
  $('speedSource').href=r.telemetry;
  $('raceReference').setAttribute('aria-label',r.year+' race median '+time(r.median)+'. Show lap times.');
  $('raceReference').onclick=()=>{panel.showModal();draw()};
  $('closePace').onclick=()=>panel.close();
  $('distanceCompare').onclick=()=>{
    panel.close();$('compareTab').click();document.querySelector('[data-mode=time]').click();
    if($('traceToggle').getAttribute('aria-pressed')==='false')$('traceToggle').click();
  };
  $('paceScale').hidden=full;
  $('paceScale').onclick=()=>{full=!full;$('paceScale').textContent=full?'Zoom to pace':'Full range';draw()};
  slider.max=n;
  slider.value=values.reduce((a,b,i)=>Math.abs(b-r.median)<Math.abs(values[a]-r.median)?i:a,0)+1;
  slider.oninput=draw;
  chart.onpointermove=e=>{
    if(e.pointerType==='touch'&&!e.buttons)return;
    const u=(e.offsetX-44)/(chart.clientWidth-57);
    slider.value=Math.max(1,Math.min(n,1+Math.round(u*(n-1))));draw();
  };
  chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);chart.onpointermove(e)};
  function draw(){
    if(!panel.open)return;
    const w=chart.clientWidth,h=chart.clientHeight,d=Math.min(devicePixelRatio,2),i=slider.valueAsNumber-1;
    chart.width=Math.round(w*d);chart.height=Math.round(h*d);
    const c=chart.getContext('2d'),ink=getComputedStyle(panel).color,accent=getComputedStyle(panel).getPropertyValue('--accent').trim();
    const top=full?high:trim;
    const lo=Math.floor(Math.min(ordered[0],sim??Infinity)/1000)-1,hi=Math.ceil(Math.max(top,sim??0)/1000)+1;
    const x=j=>44+(w-57)*j/(n-1),y=ms=>h-22-(Math.min(hi,ms/1000)-lo)*(h-36)/(hi-lo);
    c.scale(d,d);
    c.fillStyle=ink;c.font='11px Plex, monospace';c.textAlign='right';
    for(let j=0;j<=4;j++){
      const t=Math.round(lo+(hi-lo)*j/4),a=y(t*1000);
      c.fillText(clock(t).split('.')[0],38,a+4);
      c.globalAlpha=.2;c.fillRect(44,a,w-56,1);c.globalAlpha=1;
    }
    c.textAlign='center';
    for(const j of [0,Math.round(n/4)-1,Math.round(n/2)-1,Math.round(n*.75)-1,n-1])c.fillText(j+1,x(j),h-4);
    c.strokeStyle=ink;c.setLineDash([5,4]);c.beginPath();c.moveTo(x(0),y(r.median));c.lineTo(x(n-1),y(r.median));c.stroke();
    c.setLineDash([]);
    if(sim!==null){c.fillStyle=accent;c.fillRect(x(0),y(sim)-1,x(n-1)-x(0),2);c.fillStyle=ink}
    c.lineWidth=2;c.lineJoin='round';c.beginPath();
    values.forEach((v,j)=>{
      if(v===null)return;
      if(j===0||values[j-1]===null)c.moveTo(x(j),y(v));else c.lineTo(x(j),y(v));
      if(v>hi*1000)c.fillText('↑',x(j),11);
    });
    c.stroke();c.fillStyle=accent;c.fillRect(x(i)-1,12,2,h-33);
    if(values[i]!==null){c.beginPath();c.arc(x(i),y(values[i]),5,0,2*Math.PI);c.fill();c.stroke()}
    const detail='Lap '+(i+1)+' / '+n+' · '+(values[i]===null?'No times':time(values[i])+' · '+r.counts[i]+' drivers');
    $('lapDetail').textContent=detail;slider.setAttribute('aria-valuetext',detail);
  }
  new ResizeObserver(draw).observe(chart);
  return result=>{
    sim=result.valid?result.seconds*1000:null;
    $('paceSim').textContent=result.valid?time(sim):'Excluded';
    $('paceDelta').textContent=sim===null?'—':(sim>r.median?'+':'')+((sim-r.median)/1000).toFixed(3)+' s';
    draw();
  };
}
