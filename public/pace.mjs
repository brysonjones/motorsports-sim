import {races} from './race-data.mjs';
import {clock} from './physics.mjs';

const $=id=>document.getElementById(id);
const time=ms=>clock(Math.round(ms)/1000);

export function pacePanel(event){
  const r=races[event.slug],panel=$('paceDialog'),reference=$('raceReference');
  const median=Math.round(r.median);
  $('referenceYear').textContent=r.year+' median';
  $('raceTime').textContent=$('paceMedian').textContent=time(median);
  $('paceTitle').textContent=event.name+' · '+r.year;
  $('paceNotes').textContent='Median of '+r.accepted.toLocaleString('en-US')+' flying laps from the Grand Prix. Excludes opening laps, pit entries and exits, race interruptions and statistical outliers.';
  $('paceSource').textContent=(r.year===2021?'Jolpica':'OpenF1')+' laps ↗';
  $('paceSource').href=r.source;
  reference.setAttribute('aria-label',r.year+' median flying lap '+time(median)+'. Show comparison.');
  reference.onclick=()=>panel.showModal();
  $('closePace').onclick=()=>panel.close();
  $('distanceCompare').onclick=()=>{
    panel.close();$('compareTab').click();document.querySelector('[data-mode=time]').click();
    if($('traceToggle').getAttribute('aria-pressed')==='false')$('traceToggle').click();
  };
  return result=>{
    const sim=result.valid?Math.round(result.seconds*1000):null;
    $('paceSim').textContent=sim===null?'Excluded':time(sim);
    $('paceDelta').textContent=sim===null?'—':(sim>median?'+':'')+((sim-median)/1000).toFixed(3)+' s';
  };
}
