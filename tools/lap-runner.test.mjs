import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lapRunner} from '../public/lap-runner.mjs';
import {defaults,simulate,road} from '../public/physics.mjs';

function harness(){
  const calls=[],results=[],route={slug:'example'};
  const worker={postMessage(data){calls.push(data)}};
  const run=lapRunner(route,()=>worker);
  const request=(level,c=defaults,all=false,delay=0)=>run(c,level,all,rows=>results.push(rows),delay);
  const finish=()=>worker.onmessage({data:{level:calls.at(-1).level,wing:calls.at(-1).config.wing}});
  return {calls,request,finish,route,results};
}
test('compare streams only solved laps, sends geometry once and reuses each model',()=>{
  const {request,calls,finish,results,route}=harness();
  request(3);request(3,defaults,true);
  assert.equal(calls.length,1);
  for(let i=0;i<5;i++){
    finish();
    assert.equal(results.at(-1).filter(Boolean).length,i+1);
    assert.equal(results.at(-1)[3].level,3);
  }
  assert.equal(calls[0].route,route);
  assert.ok(calls.slice(1).every(c=>!c.route));
  assert.deepEqual(calls.map(c=>c.level),[3,0,1,2,4]);
  request(4,{...defaults},true);
  assert.equal(results.at(-1)[4].level,4);
  assert.equal(calls.length,5);
});
test('latest setup wins when the old worker returns after navigation',()=>{
  const {request,calls,finish,results}=harness();
  request(3,defaults,true);finish();
  request(4,{...defaults,wing:11});
  request(4,{...defaults,wing:9});
  finish();
  assert.equal(results.length,1);
  assert.equal(calls.at(-1).config.wing,9);
  finish();
  assert.equal(results.at(-1)[4].wing,9);
  assert.equal(calls.length,3);
});
test('slider bursts schedule only a final solve, including edits across controls',async()=>{
  const {request,calls,finish,results}=harness();
  request(3);
  for(const wing of [20,19,10,8])request(4,{...defaults,wing,rideF:60},false,10);
  finish();
  assert.equal(calls.length,1);
  await new Promise(r=>setTimeout(r,25));
  assert.equal(calls.length,2);
  assert.equal(calls.at(-1).config.rideF,60);
  finish();
  assert.equal(results.at(-1)[4].wing,8);
});
test('worker unavailable still runs the same simulation',async()=>{
  const route=road(Array.from({length:80},(_,i)=>[Math.sin(i*Math.PI/40),Math.cos(i*Math.PI/40)]),1200,160);
  const request=lapRunner(route,()=>{throw Error('Worker blocked')});
  const field=await new Promise(resolve=>request(defaults,2,false,resolve));
  assert.equal(field[2].seconds,simulate(route,defaults,2).seconds);
});
