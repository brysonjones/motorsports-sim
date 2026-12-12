import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {races} from '../public/race-data.mjs';
import {trackFor} from '../public/tracks.mjs';
import {simulate} from '../public/physics.mjs';

const events=JSON.parse(readFileSync('public/data/calendar.json'));
const widths=readFileSync('public/data/Suzuka.csv','utf8');
test('one dated race reference per circuit with complete lap numbers and sources',()=>{
  assert.deepEqual(Object.keys(races).sort(),events.map(e=>e.slug).sort());
  for(const [slug,r] of Object.entries(races)){
    const year={sakhir:2025,jeddah:2025,portimao:2021,istanbul:2021}[slug]??2026;
    assert.equal(r.year,year);
    assert.equal(r.traceYear,slug==='budapest'?2025:year);
    assert.equal(r.series.length,r.counts.length);
    assert.ok(r.counts.every(n=>Number.isInteger(n)&&n>0&&n<=22));
    assert.ok(r.series.every(t=>Number.isFinite(t)&&t>0));
    assert.ok(r.median>=Math.min(...r.series)&&r.median<=Math.max(...r.series));
    assert.ok(r.samples>=12&&r.drivers>=5&&r.samples>=r.drivers);
    assert.equal(new URL(r.source).protocol,'https:');
    assert.equal(new URL(r.telemetry).protocol,'https:');
  }
  assert.equal(races.suzuka.median,95901);
  assert.equal(races.monaco.median,79113);
  assert.equal(races.portimao.median,83425.5);
  assert.equal(races.istanbul.counts.reduce((a,b)=>a+b),1147);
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
