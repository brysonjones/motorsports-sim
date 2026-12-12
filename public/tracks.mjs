import {project} from './track.mjs';
import {prepare} from './lines.mjs';
import {offsets} from './timing.mjs';
import {road} from './physics.mjs';
export function trackFor(event,widths,fast=true,n=720){
  const route=road(project(event.xy),event.length,n,offsets[event.slug]);
  route.name=event.name;route.slug=event.slug;
  const paths=prepare(route,event.slug==='suzuka'?widths:null,event.profile);
  if(fast)route.paths=paths;
  return {route,paths};
}
// Find the rotation that gives a compact and legible silhouette.
export function mapPoints(event){
  if(event.slug==='suzuka')return project(event.xy);
  let best=Infinity,points;
  for(let theta=-85;theta<=90;theta+=5){
    const p=project(event.xy,theta);
    const y=Math.max(...p.map(a=>a[1]))-72;
    if(y<best){best=y;points=p}
  }
  const scale=Math.min(.98,410/best);
  return points.map(([x,y])=>[600+(x-600)*scale,260+(y-72-best/2)*scale]);
}
