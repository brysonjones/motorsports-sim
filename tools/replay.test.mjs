import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fieldAt,tagPositions} from '../public/replay.mjs';
import {trackFor} from '../public/tracks.mjs';
import {simulate,defaults,models} from '../public/physics.mjs';
import {readFileSync} from 'node:fs';

const laps=[{time:[0,6,10],seconds:10},{time:[0,4,12],seconds:12}];
test('the leading model changes when its rival gains ground',()=>{
  const first=fieldAt(laps,4);
  assert.equal(first[1].fraction,.5);
  assert.ok(first[1].leader);
  assert.ok(Math.abs(first[0].gap-4/3)<1e-9);
  const later=fieldAt(laps,9);
  assert.ok(later[0].leader);
  assert.equal(later[1].gap,.5);
});
test('faster cars stay at the finish and final gaps match lap time differences',()=>{
  const partial=fieldAt(laps,11);
  assert.ok(partial[0].finished&&!partial[1].finished);
  assert.equal(partial[0].fraction,1);
  assert.equal(partial[1].fraction,.9375);
  const finish=fieldAt(laps,14);
  assert.equal(finish[1].gap,2);
  assert.ok(finish.every(t=>t.fraction===1&&t.finished));
  assert.ok(fieldAt(laps,0).every(t=>t.fraction===0&&t.gap===0&&!t.finished));
});
test('all five simultaneous tags clear each other while their dots coincide',()=>{
  const tags=tagPositions(models.map((_,index)=>({index,x:24,y:80})),10);
  for(const a of tags){
    assert.equal(a.x,24);assert.equal(a.y,80);
    for(const b of tags)if(a!==b)assert.ok(Math.hypot(a.tx-b.tx,a.ty-b.ty)>20);
  }
});
test('all model positions invert the same race clock on a simulated Suzuka lap',()=>{
  const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
  const {route}=trackFor(calendar.find(e=>e.slug==='suzuka'),readFileSync('public/data/Suzuka.csv','utf8'));
  const runs=models.map((_,i)=>simulate(route,defaults,i));
  const positions=fieldAt(runs,60);
  assert.equal(new Set(positions.map(c=>c.fraction)).size,5);
  for(const car of positions){
    const t=runs[car.index].time,u=car.fraction*route.n,i=Math.floor(u);
    assert.ok(Math.abs(t[i]+(u-i)*(t[i+1]-t[i])-60)<1e-8);
  }
  const fastest=Math.min(...runs.map(r=>r.seconds));
  for(const car of fieldAt(runs,200))assert.ok(Math.abs(car.gap-(runs[car.index].seconds-fastest))<1e-8);
});

test('a rejected trace cannot lead the comparison',()=>{
  const cars=fieldAt([{...laps[0],valid:false},laps[1]],11);
  assert.ok(cars[1].leader);
  assert.ok(!cars[0].leader);
});
