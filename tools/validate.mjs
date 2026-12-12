import {readFileSync} from 'node:fs';
import {audit} from './audit.mjs';
import {trackFor} from '../public/tracks.mjs';
import {models,defaults,simulate} from '../public/physics.mjs';
const calendar=JSON.parse(readFileSync('public/data/calendar.json')),widths=readFileSync('public/data/Suzuka.csv','utf8');
const report=[];
for(const event of calendar){
  const {route}=trackFor(event,widths);
  for(const optimized of [true,false]){
    if(!optimized)route.paths=null;
    for(const mapped of [0,1])for(let level=mapped?3:0;level<models.length;level++){
      const c={...defaults,mapped};
      const r=simulate(route,c,level),a=audit(route,r,c,level);
      const row={track:event.slug,optimized,mapped,model:models[level],seconds:r.seconds,minKph:r.min*3.6,
        ...a,...r.checks,errors:[...a.errors,...r.checks.errors],eligible:r.valid};
      report.push(row);
      if(row.errors.length)console.error(event.slug,optimized,mapped,models[level],row.errors);
      if(row.errors.length)process.exitCode=1;
    }
  }
}
console.error(report.filter(row=>!row.errors.length).length+' / '+report.length+' laps passed');
if(process.argv.includes('--json'))console.log(JSON.stringify(report,null,2));
if(report.length!==336)process.exitCode=1;
