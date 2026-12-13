import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {road,simulate,defaults,vehicle,atTime,screen} from '../public/physics.mjs';
import {project} from '../public/track.mjs';
const xy=JSON.parse(readFileSync('public/data/suzuka.geojson')).features[0].geometry.coordinates;
const suzuka=road(project(xy));
test('constant-radius point mass approaches the analytic corner limit',()=>{
  const n=360,R=60,loop=road(Array.from({length:n+1},(_,i)=>[R*Math.cos(i*Math.PI*2/n),R*Math.sin(i*Math.PI*2/n)]).slice(0,n),2*Math.PI*R,n);
  const lap=simulate(loop,{...defaults,drag:0},0);
  assert.ok(Math.abs(lap.peak-Math.sqrt(defaults.grip*9.80665*R))<.01);
});
test('weight is conserved, cornering unloads inside and acceleration unloads front',()=>{
  const {forces}=vehicle(defaults,3);
  const a=forces(60,.005,3),b=forces(60,-.005,0);
  assert.ok(Math.abs(a.fl+a.fr+a.rl+a.rr-defaults.mass*9.80665-a.down)<1e-6);
  assert.ok(a.fl>a.fr && b.fl<b.fr && a.fl+a.fr<b.fl+b.fr);
  assert.ok(a.drive<forces(60,0,3).drive);
});
test('flying laps close, obey energy budget and keep lateral reserve non-negative',()=>{
  const times=[];
  for(let i=0;i<=3;i++){
    const lap=simulate(suzuka,defaults,i);
    assert.ok(lap.min>0 && lap.energy>0 && lap.energy<=defaults.energy);
    assert.ok(lap.samples.every(z=>z.lateral>=-.001 && z.dc<=300 && z.gear<=8));
    assert.equal(atTime(lap,lap.seconds),1);
    assert.equal(atTime(lap,lap.time[123]),123/720);
    times.push(lap.seconds);
  }
  assert.equal(new Set(times).size,4);
  assert.ok(times[3]<times[2]);
  assert.ok(Math.abs(simulate(road(project(xy),5807,1440)).seconds-times[3])<1);
});
test('qualifying screens use axle masses relative to the minimum',()=>{
  assert.deepEqual(screen(defaults),[]);
  for(const change of [{mass:770},{front:48},{wheelbase:3401},{energy:5},{boost:301}])
    assert.ok(screen({...defaults,...change}).length);
});

import {optimize,tunable,fields} from '../public/study.mjs';
test('search only changes enabled features, retains seed and replays the winner',()=>{
  assert.deepEqual(Object.keys(defaults).sort(),Object.keys(fields).sort());
  assert.deepEqual(tunable(0),['shiftRPM','pickupMs','brakeUse','exitBias','torquePeak','gearing']);
  const seed={...defaults,wing:7};
  const study=optimize(suzuka,seed,3,['wing','balance','grip']);
  assert.equal(study.history[0].seconds,simulate(suzuka,seed,3).seconds);
  assert.ok(study.seconds<study.history[0].seconds && study.history.length>50);
  assert.equal(study.seconds,simulate(suzuka,study.best,3).seconds);
  assert.equal(study.best.grip,defaults.grip);
  assert.ok(study.history.every(r=>!screen(r.setup).length && r.seconds>=study.seconds));
});

import {power} from '../public/physics.mjs';
test('all default search candidates stay inside station force and power limits',()=>{
  const study=optimize(suzuka,defaults,3,tunable(3));
  for(const {setup:c} of study.history){
    const lap=simulate(suzuka,c);
    assert.ok(lap.energy<=c.energy+1e-6);
    for(const [i,z] of lap.samples.entries()){
      const demand=z.drag+c.mass*z.ax;
      assert.ok(z.lateral>=-.001 && demand<=z.drive+.001 && -demand<=z.brake+.001);
      assert.ok(demand*(z.v+lap.samples[(i+1)%lap.samples.length].v)/1900<=power(c,z.v,0,z.gear).ice*(1-z.cut)+z.dc*.94+.001);
    }
  }
});
