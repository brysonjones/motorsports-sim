import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brush,relax,suspension,transient,corners} from '../public/dynamics.mjs';
import {road,vehicle,simulate,defaults,models} from '../public/physics.mjs';
import {prepare} from '../public/lines.mjs';
import {project} from '../public/track.mjs';
import {fields,tunable} from '../public/study.mjs';
const xy=project(JSON.parse(readFileSync('public/data/suzuka.geojson')).features[0].geometry.coordinates);
const t=road(xy);
const csv=readFileSync('public/data/Suzuka.csv','utf8');
const paths=prepare(t,csv);
const config=defaults;
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);

test('nonlinear combined-slip law, relaxation and rate limits',()=>{
  near(brush(1e-6)/1e-6,1,1e-5);
  near(brush(4),1,1e-9);
  near(brush(0),0,1e-9);
  near(relax(0,1,1,.55,.55),1-Math.exp(-1),1e-9);
  const half=relax(0,0,.5,.25,.55);
  near(relax(half,.5,1,.25,.55),relax(0,0,1,.5,.55),1e-9);
});
test('vertical equilibrium, steady pitch transfer, lateral symmetry and settling',()=>{
  const car=suspension(config),mirror=suspension(config),coast=suspension(config),braking=suspension(config);
  const down=8800,ax=-12,ay=18;
  for(let i=0;i<4000;i++){
    car.step(.002,ax,ay,down);mirror.step(.002,ax,-ay,down);
    coast.step(.002,0,ay,down);braking.step(.002,ax,0,0);
  }
  const [fl,fr,rl,rr]=car.load;
  const m=config.mass;
  near(fl+fr+rl+rr,m*9.80665+down,.01);
  near(fl+fr,m*9.80665*config.front/100+down*config.balance/100-m*ax*config.cg/config.wheelbase,.01);
  near(((fl-fr)*config.track+(rl-rr)*config.rearTrack)/2000,m*ay*config.cg/1000,.01);
  // Rear aero loading can compress the softer rear even when braking.
  assert.ok(car.roll>0 && car.pitch<coast.pitch && car.heave>0);
  assert.ok(braking.pitch<0);
  near(car.roll,-mirror.roll,1e-9);
  near(fl,mirror.load[1],1e-6);
  near(rr,mirror.load[2],1e-6);
});
test('heave, wheel loads and tire use stay bounded at the integration step and half step',()=>{
  const lap=simulate(t,config,3);
  const a=transient(lap,config,false,.002);
  const b=transient(lap,config,false,.001);
  const delta=Math.max(...a.front.map((v,i)=>Math.abs(v-b.front[i])));
  assert.ok(delta<.01,String(delta));
  assert.equal(models.length,5);
  assert.equal(tunable(4).length,27);
  assert.ok(tunable(4).includes('damperF') && !tunable(3).includes('damperF'));
  assert.equal(vehicle(config,3).cl,vehicle(config,4).cl);
  const r=simulate({...t,paths},config,4);
  assert.ok(r.seconds<r.centerSeconds && r.peakDemand<100 && r.energy<=config.energy);
  for(const sample of r.samples){
    for(const k of corners){
      assert.ok(sample[k]>=0 && Math.abs(sample[k+'Travel'])<100);
      const maxY=sample[k]*config.grip*Math.pow(Math.max(200,sample[k])/2000,-config.sensitivity);
      const force=Math.hypot(sample[k+'Fx']/1.06,sample[k+'Fy']);
      assert.ok(force<=maxY+1e-6);
      near(force/maxY,sample[k+'Use']/100,1e-6);
    }
  }
});
test('dynamic parameters change lap predictions and have no effect on the aero-only model',()=>{
  const base=simulate(t,config,4);
  for(const variation of [{damperF:9},{relax:1.8},{cornering:30},{radial:430},{unsprung:38},{bump:15}]){
    const lap=simulate(t,{...config,...variation},4);
    assert.ok(Math.abs(lap.seconds-base.seconds)>.00001);
  }
  assert.equal(simulate(t,{...config,damperF:9},3).seconds,simulate(t,config,3).seconds);
});
test('all minimum and maximum inputs complete a finite lap',()=>{
  for(const j of [2,3]){
    const c=Object.fromEntries(Object.entries(fields).map(([k,field])=>[k,field[j]]));
    const r=simulate(t,c,4);
    assert.ok(r.samples.every(z=>Object.values(z).every(Number.isFinite)));
  }
});
