import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {trackFor,mapPoints} from '../public/tracks.mjs';
import {road,simulate} from '../public/physics.mjs';
import {offsets} from '../public/timing.mjs';
import {project} from '../public/track.mjs';
import {races} from '../public/race-data.mjs';
import {prepare} from '../public/lines.mjs';

const events=JSON.parse(readFileSync('public/data/calendar.json'));
const lines=JSON.parse(readFileSync('public/data/timing-lines.json'));
const csv=readFileSync('public/data/Suzuka.csv','utf8');
test('every clock starts within half a station of the recorded crossing',()=>{
  for(const e of events){
    const line=lines[e.slug],{route:t}=trackFor(e,csv);
    assert.ok(line.fits.length>=3&&line.fits.every(([m,rms])=>rms<25&&Math.abs(m-line.offset)<25),e.slug);
    assert.equal(offsets[e.slug],line.offset);
    const error=t.startIndex*t.ds+line.offset;
    assert.ok(Math.abs(error-Math.round(error/t.length)*t.length)<=t.ds/2+1e-6,e.slug);
    const replay=road(mapPoints(e),t.length,t.n,-t.startIndex*t.ds);
    assert.equal(replay.startIndex,t.startIndex);
    assert.ok(Math.abs(t.curvature[0]-replay.curvature[0])<1e-6,e.slug);
    assert.equal(races[e.slug].origin,0);
    const lap=simulate(t);
    assert.equal(lap.samples[0].s,0);
    assert.equal(lap.time[0],0);
    assert.equal(lap.time.at(-1),lap.seconds);
  }
});
test('clock movement preserves the physical road, widths and line search',()=>{
  for(const slug of ['suzuka','silverstone','monaco','montreal']){
    const e=events.find(x=>x.slug===slug),{route:t}=trackFor(e,csv);
    const raw=road(project(e.xy),e.length);
    raw.slug=slug;raw.name=e.name;
    raw.paths=prepare(raw,slug==='suzuka'?csv:null,e.profile);
    for(let i=0;i<t.n;i++){
      const j=(i+t.startIndex)%t.n;
      for(const key of ['X','Y','left','right','curvature'])assert.ok(Math.abs(t[key][i]-raw[key][j])<1e-8,slug+' '+key);
    }
    assert.ok(Math.abs(simulate(t).seconds-simulate(raw).seconds)<.001,slug);
  }
});
