import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {road,simulate,defaults,atTime,power} from '../public/physics.mjs';
import {project} from '../public/track.mjs';
import {prepare,clearance,sample,trajectory} from '../public/lines.mjs';
import {apexes} from '../public/follow.mjs';
const coordinates=JSON.parse(readFileSync('public/data/suzuka.geojson')).features[0].geometry.coordinates;
const route=road(project(coordinates));
const paths=prepare(route,readFileSync('public/data/Suzuka.csv','utf8'));
const results=[0,1,2,3].map(l=>simulate({...route,paths},defaults,l));
test('candidate paths, sector joins and selected lines stay in bounds across the seam',()=>{
  for(const {offset} of [...paths,...results]){
    assert.equal(offset.length,route.n);
    for(let x=-1;x<=route.n;x+=.25){
      const y=sample(offset,x);
      assert.ok(y+sample(route.left,x)>=clearance-1e-6);
      assert.ok(sample(route.right,x)-y>=clearance-1e-6);
    }
    assert.ok(Math.abs(offset[0]-offset.at(-1))<.5);
  }
});
test('vehicle-specific path selection replays the full lap with its own curvature and distance',()=>{
  assert.notDeepEqual(results[0].offset,results[3].offset);
  for(const [level,r] of results.entries()){
    const mid=simulate(route,defaults,level);
    assert.equal(mid.seconds,r.centerSeconds);
    assert.ok(r.seconds<mid.seconds);
    assert.ok(r.energy<=defaults.energy);
    const check=simulate(trajectory(route,r.offset),defaults,level);
    assert.equal(check.seconds,r.seconds);
    assert.equal(atTime(r,r.seconds),1);
    assert.ok(Math.abs(r.travel-route.length)>1);
    for(const [i,z] of r.samples.entries()){
      const demand=z.drag+defaults.mass*z.ax;
      assert.ok(z.lateral>=-.001 && demand<=z.drive+.001 && -demand<=z.brake+.001);
      assert.ok(demand*(z.v+r.samples[(i+1)%r.samples.length].v)/1900<=power(defaults,z.v,0,z.gear).ice*(1-z.cut)+z.dc*.94+.001);
    }
    const marks=apexes(route,r.offset);
    assert.ok(marks.length>=10);
    assert.ok(marks.every(m=>r.offset[m.index]*Math.sign(route.curvature[m.index])>1));
  }
});
