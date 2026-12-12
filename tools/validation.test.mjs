import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {road,simulate,defaults,vehicle} from '../public/physics.mjs';
import {lockDegrees,checkLap} from '../public/limits.mjs';
import {optimize} from '../public/study.mjs';
import {project} from '../public/track.mjs';
import {prepare} from '../public/lines.mjs';
import {trackFor} from '../public/tracks.mjs';
import {audit} from './audit.mjs';
const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
const monaco=calendar.find(e=>e.slug==='monaco');
const g=9.80665;
function circle(radius,sign=1){
  const points=Array.from({length:360},(_,i)=>[radius*Math.cos(i*Math.PI/180),sign*radius*Math.sin(i*Math.PI/180)]);
  return road(points,2*Math.PI*radius,360);
}

test('1 · analytic skidpad in either direction and combined braking reserve',()=>{
  for(const k of [-1,1]){
    const t=circle(45,k);
    for(const grip of [1,1.6,2]){
      const c={...defaults,grip,drag:0};
      const r=simulate(t,c,0);
      assert.ok(Math.abs(r.min-Math.sqrt(grip*g*45))<.01);
      const v=17,ay=v*v/45;
      const f=vehicle(c,0).forces(v,k/45);
      const available=1.06*c.mass*Math.sqrt((grip*g)**2-ay**2);
      assert.ok(Math.abs(f.brake-available)<1e-6);
    }
  }
});

test('2 · slowing down cannot make a 3 m bend steerable or an optimization winner',()=>{
  const impossible=circle(3);
  for(let i=0;i<5;i++){
    const lap=simulate(impossible,defaults,i);
    assert.ok(lap.checks.errors.includes('Steering lock'));
    assert.ok(!lap.valid);
    assert.ok(simulate(circle(14),defaults,i).valid);
  }
  const study=optimize(impossible,defaults,1,['bias']);
  assert.equal(study.excluded,study.history.length);
  assert.equal(study.seconds,Infinity);
});

test('3 · reject impossible steering rates, power, floor contact and missing tire force',()=>{
  const lap=simulate(circle(60),defaults,4);
  assert.ok(lap.valid);
  for(const [change,expected] of [
    [{steer:.27},'Steering rate'],[{heave:.12},'Ride height'],
    [{flFx:1e6},'Tire force tracking'],[{ax:1000},'Power balance'],[{fl:-1},'Wheel load']
  ]){
    const altered=structuredClone(lap);
    Object.assign(altered.samples[1],change);
    assert.ok(checkLap(altered,defaults).checks.errors.includes(expected),expected);
  }
});

test('4 · Monaco screenshot region, body clearance and telemetry tampering',()=>{
  const {route}=trackFor(monaco,null);
  const r=simulate(route,defaults,4);
  const bend=r.samples.filter(z=>z.s>350&&z.s<397);
  const slowest=Math.min(...bend.map(z=>z.v*3.6));
  const steer=Math.max(...bend.map(z=>Math.abs(z.steer)*180/Math.PI));
  assert.ok(r.valid&&steer>17&&steer<=lockDegrees);
  // Broad historical plausibility band. No lap planner uses these speeds.
  assert.ok(slowest>=35&&slowest<=60);
  const check=audit(route,r,defaults,4);
  assert.deepEqual(check.errors,[]);
  assert.ok(check.minRadius>=8&&check.minMargin>0);
  const index=r.samples.findIndex(z=>z.s>364);
  const altered=structuredClone(r);
  altered.samples[index].v*=1.3;
  assert.ok(audit(route,altered,defaults,4).errors.includes('distance vs time'));
  const distorted=structuredClone(route);
  distorted.X[index]+=2;
  assert.ok(audit(distorted,r,defaults,4).errors.includes('lateral acceleration vs three-point circle'));
});

test('5 · mesh refinement at Monaco with the racing line re-optimized',()=>{
  const runs=[720,1440,2880].map(n=>{
    const t=road(project(monaco.xy),monaco.length,n);
    t.name=monaco.name;t.slug=monaco.slug;t.paths=prepare(t);
    const r=simulate(t,defaults,4);
    const a=audit(t,r,defaults,4);
    assert.deepEqual(r.checks.errors,[],n+' stations');
    assert.deepEqual(a.errors,[],n+' stations');
    return {speed:r.min*3.6,time:r.seconds,radius:a.minRadius};
  });
  for(let i=1;i<runs.length;i++){
    const a=runs[i-1],b=runs[i];
    assert.ok(Math.abs(a.radius-b.radius)<.3);
    assert.ok(Math.abs(a.speed-b.speed)<1.5);
    assert.ok(Math.abs(a.time/b.time-1)<.02);
  }
});

test('6 · Mexico City rejects floor penetration even when the tires have reserve',()=>{
  const {route}=trackFor(calendar.find(e=>e.slug==='mexicocity'),null,false);
  const base=simulate(route,defaults,4);
  assert.ok(base.valid&&base.checks.clearance>0);
  const low=simulate(route,{...defaults,rideR:65,rideF:55,bump:50},4);
  assert.ok(!low.valid&&low.checks.errors.includes('Ride height'));
});
