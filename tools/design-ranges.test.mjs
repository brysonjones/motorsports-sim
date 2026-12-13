import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaults,simulate,screen,vehicle} from '../public/physics.mjs';
import {trackFor} from '../public/tracks.mjs';
import {adjustments,fields,bounds,snap,optimize} from '../public/study.mjs';
import {setupFor,differences} from '../public/season.mjs';

const calendar=JSON.parse(readFileSync('public/data/calendar.json'));
const {route}=trackFor(calendar.find(t=>t.slug==='monza'),null,false);

test('design and setup limits stay on the input grid, including near the stops',()=>{
  assert.deepEqual(bounds('wing',defaults),[6,30]);
  assert.deepEqual(bounds('springF',defaults),[105,265]);
  assert.deepEqual(bounds('brakeUse',defaults),[75,100]);
  for(const k of Object.keys(fields)){
    for(const v of [defaults[k],...bounds(k)]){
      assert.equal(snap(k,v),v,k);
      const base={...defaults,[k]:v};
      assert.deepEqual(screen(base),[],k);
      const [lo,hi]=bounds(k,base);
      assert.ok(lo<=v&&hi>=v,k);
      for(const x of [lo,hi]){
        assert.ok(Math.abs(v-x)<=(adjustments[k]||0)+1e-8,k);
        const car={...base,[k]:x};
        assert.deepEqual(setupFor(base,differences(car,base)),car,k);
      }
    }
  }
});
test('the basic aero approximation stays positive across the ride height envelope',()=>{
  for(const rideF of bounds('rideF'))for(const rideR of bounds('rideR')){
    const c={...defaults,rideF,rideR,wing:4};
    assert.ok(vehicle(c,3).cl>c.wing*.105);
  }
});
test('high downforce and soft springs can fail ride height and cannot win a search',()=>{
  const c={...defaults,springF:90,rideF:40,balance:54,wing:32,floor:5,drag:.6};
  const result=optimize(route,c,3,['springF']);
  assert.ok(result.excluded>0 && Number.isFinite(result.seconds));
  assert.ok(result.history[0].errors.includes('Ride height'));
  for(const row of result.history)if(row.eligible)assert.ok(row.seconds>=result.seconds);
  const lap=simulate(route,result.best,3);
  assert.ok(lap.valid&&lap.checks.clearance>=0);
  assert.equal(lap.seconds,result.seconds);
});
test('lightest wheels and stiffest dampers together produce finite transient motion',()=>{
  const c={...defaults,damperF:12,damperR:12,rebound:2,unsprung:20,springF:360,springR:360,radial:500};
  const lap=simulate(route,c,4);
  assert.ok(lap.valid,lap.checks.errors.join(', '));
  assert.ok(lap.samples.every(z=>Object.values(z).every(Number.isFinite)));
});
