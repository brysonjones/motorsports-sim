import {road,simulate,defaults} from '../public/physics.mjs';
import {project} from '../public/track.mjs';
import {readFileSync} from 'node:fs';
import {optimize,tunable} from '../public/study.mjs';
const xy=project(JSON.parse(readFileSync('public/data/suzuka.geojson')).features[0].geometry.coordinates);
const mesh=n=>road(xy,5807,n);
const study=optimize(mesh(720),defaults,3,tunable(3));
const convergence=[360,720,1440,2880].map(n=>{
  const route=mesh(n);
  const baseline=simulate(route,defaults),candidate=simulate(route,study.best);
  return {n,baseline:baseline.seconds,candidate:candidate.seconds,gain:baseline.seconds-candidate.seconds,
    peakKph:candidate.peak*3.6,usedMJ:candidate.energy};
});
console.log(JSON.stringify({model:'Full car + aero',seed:defaults,convergence,...study},null,2));
