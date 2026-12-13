import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaults as c,simulate} from '../public/physics.mjs';
import {engine,gearAt,power,delivered,capacity,shiftTime} from '../public/powertrain.mjs';
import {trackFor} from '../public/tracks.mjs';
import {checkLap} from '../public/limits.mjs';
import {optimize,systems} from '../public/study.mjs';
import {audit} from './audit.mjs';
const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
const {route}=trackFor(calendar.find(e=>e.slug==='suzuka'),readFileSync('public/data/Suzuka.csv','utf8'),false);
const lap=simulate(route,c,3);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('engine curve obeys fuel ceilings and trades low-speed torque for high-speed power',()=>{
  const high={...c,torquePeak:9500};
  assert.ok(engine(high,5000).ice<engine(c,5000).ice);
  assert.ok(engine(high,12400).ice>engine(c,12400).ice);
  for(let rpm=1000;rpm<=12500;rpm+=100){
    const m=engine(c,rpm);
    assert.ok(m.ice>0&&m.ice<=Math.min(3150,168+.284*rpm)*c.efficiency/360+1e-8);
  }
  const m=power(c,60,0),cap=capacity(c,m,60,6,0,1,0);
  const full=delivered(m,cap,cap.force,60),half=delivered(m,cap,cap.force/2,60);
  near(half.throttle,.5);
  assert.ok(half.fuelRate>full.fuelRate*.5&&half.fuelRate<full.fuelRate);
  near(delivered(m,cap,-100,60).fuelRate,0);
});

test('upshift cut spans the lap seam and a small speed drop cannot cause gear hunting',()=>{
  const threshold=c.gearing*.91*c.shiftRPM/12500/3.6;
  assert.equal(gearAt(c,threshold*1.001,7),8);
  assert.equal(gearAt(c,threshold*.999,8),8);
  assert.equal(gearAt(c,threshold*.93,8),7);
  const gears=[8,8,7,7,8];
  const remaining=i=>shiftTime(c,i,k=>gears[k],()=>80,()=>1.6,5);
  near(remaining(4),.03);near(remaining(0),.01);near(remaining(1),0);
  const {route:monza}=trackFor(calendar.find(e=>e.slug==='monza'),null);
  const r=simulate(monza,c,3);
  assert.ok(r.valid);
  assert.ok(r.samples.some(z=>z.shift>0&&z.cut>0&&z.throttle>.9));
  for(const [i,z] of r.samples.entries())if(z.shift>0){
    const next=r.samples[(i+1)%monza.n];
    if(next.v>.94*z.v)assert.ok(next.shift>=0);
  }
});

test('inputs change the actual speed, gear, brake onset and deployment plan on a fixed path',()=>{
  const run=change=>simulate(route,{...c,...change},3);
  const starts=r=>r.samples.flatMap((z,i)=>z.brakeInput>.05&&r.samples.at(i-1).brakeInput<=.05?[i]:[]);
  const early=run({brakeUse:88}),gentle=run({pickupMs:320});
  assert.notDeepEqual(starts(early),starts(lap));
  assert.ok(early.seconds>lap.seconds&&early.braking>lap.braking);
  assert.ok(gentle.seconds>lap.seconds);
  assert.notDeepEqual(run({shiftRPM:11000}).samples.map(z=>z.gear),lap.samples.map(z=>z.gear));
  assert.notDeepEqual(run({exitBias:-2}).v,lap.v);
  assert.ok(run({shiftMs:10}).seconds<run({shiftMs:40}).seconds);
  const none=run({energy:0});
  assert.equal(none.energy,0);
  assert.equal(none.seconds,run({boost:0}).seconds);
  assert.ok(none.valid&&none.seconds>lap.seconds);
});

test('runtime and independent audit catch corrupted driver and engine data',()=>{
  assert.ok(lap.valid);
  assert.deepEqual(audit(route,lap,c,3).errors,[]);
  for(const [field,value,reason] of [['rpm',14000,'Gear schedule'],['cut',.95,'Gear schedule'],
    ['throttle',1.1,'Pedal limits'],['brakeInput',2,'Pedal limits'],['fuelRate',.1,'Fuel or torque'],
    ['dc',500,'Electric power'],['iceKW',800,'Power balance']]){
    const r=structuredClone(lap);
    r.samples[0][field]=value;
    assert.ok(checkLap(r,c).checks.errors.includes(reason),field);
    assert.ok(audit(route,r,c,3).errors.length,field);
  }
});

test('input-only study preserves hardware, beats the seed and reproduces its time',()=>{
  const r=optimize(route,c,3,Object.keys(systems.Engine),undefined,c);
  assert.deepEqual(r.keys,['shiftRPM','pickupMs','brakeUse','exitBias']);
  assert.equal(r.best.gearing,c.gearing);
  assert.equal(r.best.torquePeak,c.torquePeak);
  assert.ok(r.seconds<lap.seconds);
  const winner=simulate(route,r.best,3);
  near(winner.seconds,r.seconds);
  assert.deepEqual(audit(route,winner,r.best,3).errors,[]);
});
