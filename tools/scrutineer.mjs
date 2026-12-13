// Replay the season winners and repeat the original power-drop diagnostic.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {defaults,simulate,models} from '../public/physics.mjs';
import {trackFor} from '../public/tracks.mjs';
import {setupFor} from '../public/season.mjs';
import {audit} from './audit.mjs';
const study=JSON.parse(readFileSync(process.argv[2]));
const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
assert.deepEqual(study.base,defaults);
assert.equal(study.rows.length,24);
assert.ok(study.level===3&&study.fast&&study.version===4);
const rows=[];
for(const event of calendar){
  const row=study.rows.find(r=>r.slug===event.slug);
  const {route}=trackFor(event);
  const variants=[...models.map((_,level)=>['baseline',defaults,level,level===3?row.base:null]),
    ...[3,4].map(level=>['mapped',{...defaults,mapped:1},level,null]),
    ['optimized',setupFor(defaults,row.changes),3,row.time]];
  for(const [kind,car,level,time] of variants){
    const lap=simulate(route,car,level),s=lap.samples;
    if(time!==null)assert.ok(Math.abs(lap.seconds-time)<1e-6,event.slug+' replay');
    const issues=[...lap.checks.errors,...audit(route,lap,car,level).errors];
    let drops=0;
    for(const [i,z] of s.entries()){
      const next=s[(i+1)%s.length];
      if(lap.time[i+1]-lap.time[i]<=1&&z.dc-next.dc>100&&z.dc>201&&
        [z,next].every(q=>q.v*3.6>=210&&!q.shift&&!q.cut&&q.throttle>.95&&q.iceKW>0))drops++;
    }
    if(drops||issues.length){
      console.error(event.slug,kind,models[level],issues,drops);
      process.exitCode=1;
    }
    const peak=fn=>Math.max(...s.map(fn));
    rows.push({track:event.slug,kind,model:models[level],stations:s.length,seconds:lap.seconds,
      passed:!issues.length&&!drops,review_drops:drops,peak_kW_s:lap.checks.peakTaper,
      peak_bar:lap.hydraulics?lap.checks.peakBar:'',front_mm:car.track,rear_mm:car.rearTrack,
      peak_fuel_MJh:peak(z=>z.fuelRate*43000*3.6),fuel_kg:lap.fuel,DC_kW:peak(z=>z.dc),
      electric_Nm:lap.checks.peakTorque,energy_MJ:lap.energy});
  }
}
assert.equal(rows.length,192);
console.log(Object.keys(rows[0]).join(','));
for(const r of rows)console.log(Object.values(r).map(x=>typeof x==='number'?+x.toFixed(6):x).join(','));
console.error(rows.filter(r=>r.passed).length+' / '+rows.length+' passed');
