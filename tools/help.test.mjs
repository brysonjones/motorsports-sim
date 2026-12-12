import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fields,systems} from '../public/study.mjs';
import {models} from '../public/physics.mjs';
import {coverage,explanations} from '../public/help.mjs';

test('every setup input has concise help',()=>{
  assert.deepEqual(Object.keys(explanations).sort(),Object.keys(fields).sort());
  for(const [k,text] of Object.entries(explanations))
    assert.ok(text.length>0 && text.length<=180,k);
});
test('all subsystems describe coverage and omissions for each model',()=>{
  for(const system of Object.keys(systems))for(const level of models.keys()){
    const pair=coverage(system,level);
    assert.equal(pair.length,2);
    assert.ok(pair.every(s=>s && s.length<=140));
  }
});
