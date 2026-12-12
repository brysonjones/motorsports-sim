import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaults,simulate,models} from '../public/physics.mjs';
import {tunable,fields,bounds,adjustments,adjusted} from '../public/study.mjs';
import {setupFor,differences,seasonStudy} from '../public/season.mjs';
import {trackFor,mapPoints} from '../public/tracks.mjs';
import {phase} from '../public/compare.mjs';
const calendar=JSON.parse(readFileSync('public/data/calendar.json')),widths=readFileSync('public/data/Suzuka.csv','utf8');
test('all 24 circuits are closed and use distinct links and known width provenance',()=>{
  assert.equal(new Set(calendar.map(t=>t.slug)).size,24);
  assert.equal(calendar.filter(t=>t.profile||t.slug==='suzuka').length,12);
  for(const [index,event] of calendar.entries()){
    assert.deepEqual(event.xy[0],event.xy.at(-1));
    assert.equal(event.round,index+1);
    assert.ok(mapPoints(event).every(([x,y])=>x>=0&&x<=1200&&y>=0&&y<=520));
  }
});
test('track changes cannot alter fixed design and stay in both sets of limits',()=>{
  for(const sign of [-1,1]){
    const huge=Object.fromEntries(Object.keys(fields).map(k=>[k,sign*10000]));
    const c=setupFor(defaults,huge);
    for(const k of Object.keys(fields)){
      const [lo,hi]=bounds(k,defaults);
      assert.ok(c[k]>=lo&&c[k]<=hi);
      if(!(k in adjustments))assert.equal(c[k],defaults[k]);
    }
    assert.deepEqual(setupFor(defaults,differences(c,defaults)),c);
  }
  assert.equal(adjusted('wing',98,{...defaults,wing:31}),32);
});
test('season objective sums one lap per venue and all accepted setups replay',()=>{
  const args={calendar:[calendar[0],calendar[3]],widths,base:defaults,level:3,fast:true,keys:tunable(3)};
  const study=seasonStudy(args);
  assert.ok(study.after<=study.before);
  assert.equal(study.after,study.rows.reduce((sum,r)=>r.time+sum,0));
  for(const [i,row] of study.rows.entries()){
    const {route}=trackFor(args.calendar[i],widths);
    const c=setupFor(defaults,row.changes);
    assert.equal(simulate(route,c,3).seconds,row.time);
    assert.ok(row.time<=row.base);
  }
});
test('braking cue distinguishes coast down from negative tire effort',()=>{
  assert.equal(phase(defaults,-1,1000)[0],'coast');
  assert.equal(phase(defaults,-6,1000)[0],'brake');
  assert.equal(phase(defaults,3,1000)[0],'power');
  assert.equal(models.length,5);
});

import {score} from '../public/scoring.mjs';
test('seconds and percentages can rank shared designs differently',()=>{
  const rows=[{slug:'short',base:80,time:79.6,valid:true},{slug:'long',base:120,time:120.5,valid:true}];
  const s=score(rows);
  assert.ok(Math.abs(s.meanDeltaSeconds-.05)<1e-10);
  assert.ok(Math.abs(s.meanDeltaPercent+1/24)<1e-10);
  assert.equal(s.worst.slug,'long');
  assert.ok(score(rows,{short:2}).meanDeltaSeconds<0);
  assert.deepEqual(score(rows,{short:2}),score(rows,{short:4,long:2}));
  assert.equal(score(rows,{long:0}).worst.slug,'long');
  assert.equal(score(rows,{long:0,short:0}),null);
  assert.equal(score(rows,{long:-1}),null);
  assert.equal(score([{...rows[0],valid:false}]),null);
});
test('the downside check averages the five largest signed percentages',()=>{
  const rows=calendar.map((e,i)=>({slug:e.slug,base:100,time:88+i,valid:true}));
  assert.equal(score(rows).tailCount,5);
  assert.equal(score(rows).tailMeanPercent,9);
});
