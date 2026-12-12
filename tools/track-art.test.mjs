import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {finishFor,mapDetails} from '../public/track-art.mjs';
import {mapPoints} from '../public/tracks.mjs';
import {road} from '../public/physics.mjs';

test('all circuit decorations respect the underlying shape and direction',()=>{
  const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
  for(const e of calendar){
    const {X,Y,n}=road(mapPoints(e),e.length);
    const {turns,arrows}=mapDetails(X.map((x,i)=>[x,Y[i]]));
    assert.equal(turns.length,n);
    assert.ok(turns.some(p=>p.bend>.105)&&turns.some(p=>p.bend<-.105),e.slug);
    for(const [i,p] of turns.entries()){
      assert.equal(p.x,X[i]);assert.equal(p.y,Y[i]);
      assert.ok(Math.abs(Math.hypot(p.nx,p.ny)-1)<1e-8);
    }
    assert.ok(arrows.length>0&&arrows.length<=4,e.slug);
    for(const [x,y,angle] of arrows){
      const i=turns.findIndex(p=>p.x===x&&p.y===y);
      assert.ok((X[i+1]-x)*Math.cos(angle)+(Y[i+1]-y)*Math.sin(angle)>0,e.slug);
    }
    for(const color of finishFor(e.slug))assert.match(color,/^#[\da-f]{6}$/i);
  }
});
