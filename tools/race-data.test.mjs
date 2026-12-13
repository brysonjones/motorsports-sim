import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {races} from '../public/race-data.mjs';
import {trackFor} from '../public/tracks.mjs';
import {simulate} from '../public/physics.mjs';

const events=JSON.parse(readFileSync('public/data/calendar.json'));
const widths=readFileSync('public/data/Suzuka.csv','utf8');
test('one filtered flying-lap median per circuit with sample size and sources',()=>{
  assert.deepEqual(Object.keys(races).sort(),events.map(e=>e.slug).sort());
  for(const [slug,r] of Object.entries(races)){
    const year={sakhir:2025,jeddah:2025,portimao:2021,istanbul:2021}[slug]??2026;
    assert.equal(r.year,year);
    assert.equal(r.traceYear,slug==='budapest'?2025:year);
    assert.ok(Number.isInteger(r.accepted)&&r.accepted>=100&&r.accepted<r.total);
    assert.ok(Number.isFinite(r.median)&&r.median>0);
    assert.ok(!('series' in r)&&!('counts' in r));
    if(r.year===r.traceYear)assert.ok(r.samples<=r.accepted);
    assert.ok(r.samples>=12&&r.drivers>=5&&r.samples>=r.drivers);
    assert.equal(new URL(r.source).protocol,'https:');
    assert.equal(new URL(r.telemetry).protocol,'https:');
  }
  assert.equal(races.suzuka.median,95307);
  assert.equal(races.monaco.median,78720);
  assert.equal(races.portimao.median,83095);
  assert.equal(races.istanbul.total,1147);
});
test('independently aligned speed patterns run in the same direction as the maps',()=>{
  const normalize=a=>{
    const mean=a.reduce((sum,v)=>sum+v,0)/a.length;
    const norm=Math.hypot(...a.map(v=>v-mean));
    return a.map(v=>(v-mean)/norm);
  };
  for(const e of events){
    const r=races[e.slug],trace=r.trace;
    assert.equal(trace.length,201);
    assert.equal(trace[0],0);
    const steps=trace.slice(1).map((t,i)=>t-trace[i]);
    assert.ok(steps.every(d=>Number.isFinite(d)&&d>0));
    const observed=normalize(steps.map(d=>1/d));
    const {route}=trackFor(e,widths);
    const lap=simulate(route);
    const model=normalize(steps.map((_,i)=>lap.v[Math.round((i+.5)*route.n/steps.length)]));
    const correlation=observed.reduce((sum,v,i)=>sum+v*model[i],0);
    assert.ok(correlation>.75,e.slug+' map direction or timing origin needs review, r='+correlation);
  }
});
