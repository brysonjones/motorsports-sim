import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {aeroMap,floorFactor} from '../public/aero.mjs';
import {defaults,simulate,vehicle} from '../public/physics.mjs';
import {trackFor} from '../public/tracks.mjs';
import {checkLap} from '../public/limits.mjs';
import {setupFor} from '../public/season.mjs';
import {coverage} from '../public/help.mjs';

const c={...defaults,mapped:1};
const event=JSON.parse(readFileSync('public/data/calendar.json')).find(e=>e.slug==='suzuka');
const {route}=trackFor(event,readFileSync('public/data/Suzuka.csv','utf8'),false);
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);

test('aero table hits each tested knot, interpolates and loses load at extreme heights',()=>{
  near(floorFactor(20,40),1.11);
  near(floorFactor(30,50),(1.11+1.09+1.06+1.10)/4);
  near(floorFactor(-20,140),floorFactor(0,100));
  assert.ok(floorFactor(0,0)<floorFactor(20,40)&&floorFactor(100,100)<floorFactor(20,40));
  const a=aeroMap(c),b=aeroMap({...c,floorShift:5});
  near(a.areas(20,40,0,0).cl,b.areas(25,45,0,0).cl);
});

test('cornering symmetry, yaw penalty, roll loss, pitch migration and wing saturation',()=>{
  const a=aeroMap(c),straight=a.areas(20,40,0,0),turned=a.areas(20,40,5,.025);
  near(turned.cl,a.areas(20,40,-5,-.025).cl);
  near(a.areas(20,40,5,0).floorArea/straight.floorArea,.96);
  // Flow drag rises but the loss of downforce can reduce total drag.
  assert.ok(turned.cl<straight.cl&&turned.flow>straight.flow&&turned.induced<straight.induced);
  near(turned.cd-straight.cd,turned.flow+turned.induced-straight.induced);
  assert.ok(a.moving(0,.02,.004,0).balance<a.moving(0,.02,-.004,0).balance);
  const wing=angle=>aeroMap({...c,wing:angle}).areas(20,40,0,0);
  assert.ok(wing(32).cd>wing(30).cd&&wing(32).wingArea<wing(31).wingArea);
  assert.ok(aeroMap({...c,wingEfficiency:1.2}).areas(20,40,0,0).cd<straight.cd);
});

test('fixed-platform aerodynamic force scales with v², drag components close, axle loads sum',()=>{
  const air=[aeroMap(c).areas(32,48,4,.01)];
  const force=v=>vehicle(c,3).forces(v,0,0,{air,loss:[0],front:[1],rear:[1]},0,true);
  const lo=force(30),hi=force(60);
  near(hi.down,lo.down*4);near(hi.aeroDrag,lo.aeroDrag*4);near(force(0).down,0);
  near(hi.down,hi.floorLoad+hi.wingLoad);
  near(hi.aeroDrag,hi.bodyDrag+hi.inducedDrag+hi.profileDrag+hi.flowDrag+hi.coolingDrag);
  near(hi.fl+hi.fr,c.mass*9.80665*c.front/100+hi.downF);
  near(hi.rl+hi.rr,c.mass*9.80665*(1-c.front/100)+hi.down-hi.downF);
});

test('map switches affect only aero-capable models and remain shared across setups',()=>{
  const hardware={wingEfficiency:1.2,floorShift:8,cooling:.09,yawLoss:10,mapped:0};
  assert.deepEqual(setupFor(c,hardware),c);
  for(let level=0;level<3;level++)assert.equal(simulate(route,c,level).seconds,simulate(route,defaults,level).seconds);
  assert.equal(simulate(route,{...defaults,...hardware},3).seconds,simulate(route,defaults,3).seconds);
  const lap=simulate(route,c,3);
  assert.notEqual(lap.seconds,simulate(route,defaults,3).seconds);
  assert.ok(simulate(route,{...c,cooling:.12},3).seconds>lap.seconds);
  assert.ok(coverage('Aero',4,true).every(s=>s.length<=140));
});

test('transient replay uses dynamic heights, tracks the map and excludes non-convergence',()=>{
  const lap=simulate(route,c,4);
  assert.ok(lap.valid&&lap.checks.mapRms<.5);
  assert.ok(lap.samples.some(z=>Math.abs(z.aeroFront-c.rideF)>20));
  assert.ok(lap.samples.some(z=>Math.abs(z.aeroBalance-c.balance)>1));
  lap.samples[120].mapError=8;
  assert.ok(checkLap(lap,c).checks.errors.includes('Aero convergence'));
});
