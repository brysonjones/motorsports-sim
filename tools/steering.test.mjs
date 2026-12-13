import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,simulate} from '../public/physics.mjs';
import {wheelHeading,displaySteer} from '../public/design.mjs';
import {trackFor} from '../public/tracks.mjs';
import {readFileSync} from 'node:fs';
const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
const {route}=trackFor(calendar.find(e=>e.slug==='monaco'),null,true);
const rad=Math.PI/180;

test('front wheels share a turn center and the inside wheel turns further',()=>{
  for(const side of [-1,1]){
    const angle=side*20*rad;
    const inner=wheelHeading(defaults,angle,side,true,0);
    const outer=wheelHeading(defaults,angle,-side,true,0);
    assert.ok(side*inner>20*rad&&side*outer<20*rad&&side*outer>0);
    const difference=side*defaults.wheelbase*(1/Math.tan(outer)-1/Math.tan(inner));
    assert.ok(Math.abs(difference-defaults.track)<1e-8);
    assert.equal(wheelHeading(defaults,angle,side,false,.12),-side*.12*rad);
    assert.equal(wheelHeading(defaults,0,side,true,.12),-side*.12*rad);
    assert.equal(wheelHeading(defaults,angle,side,true,0,2),2*inner);
  }
});
test('Monaco hairpin steering is visible at every fidelity and checked in the same direction',()=>{
  for(let level=0;level<5;level++){
    const lap=simulate(route,defaults,level);
    const angles=lap.samples.map(z=>displaySteer(defaults,level,z));
    const i=Math.round(1230*route.n/route.length);
    assert.ok(angles[i]<-10*rad);
    if(level===0)assert.equal(lap.samples[i].steer,0);
    else assert.equal(angles[i],lap.samples[i].steer);
    const peak=Math.max(...angles.flatMap(a=>[-1,1].map(s=>
      Math.abs(wheelHeading(defaults,a,s,true,level<2?0:defaults.toeF))/rad)));
    assert.ok(Math.abs(lap.checks.wheelLock-peak)<1e-8);
  }
});
