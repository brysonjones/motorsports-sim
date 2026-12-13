import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advance,project,circuit} from '../public/track.mjs';
const data=JSON.parse(readFileSync(new URL('../public/data/suzuka.geojson', import.meta.url))).features[0];
const styles=readFileSync(new URL('../public/brand.css', import.meta.url),'utf8');
const guide=readFileSync(new URL('../docs/brand.md',import.meta.url),'utf8').toLowerCase();
function light(hex) {
  const rgb=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255);
  return rgb.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    .reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
}
function contrast(a,b) {
  const [dark,bright]=[light(a),light(b)].sort((a,b)=>a-b);
  return (bright+.05)/(dark+.05);
}
for(const name of ['grand-prix','club-green','pacific']) {
  test(name+' contrast and brand guide',()=>{
    const rule=styles.split('[data-palette="'+name+'"]')[1].split('}')[0];
    const [paper,ink,accent]=rule.match(/#[0-9a-f]{6}/g);
    assert.ok(contrast(paper,ink)>=4.5);
    assert.ok(Math.max(contrast(paper,accent),contrast(ink,accent))>=3);
    for(const token of [paper,ink,accent]) assert.ok(guide.includes(token));
  });
}
test('the route closes without moving the start or reversing the straight',()=>{
  const xy=data.geometry.coordinates;
  assert.deepEqual(xy[0],xy.at(-1));
  const points=project(xy);
  const d=circuit(points);
  assert.ok(d.endsWith(d.slice(1,d.indexOf('C'))+'Z'));
  assert.ok(!d.includes('NaN'));
  assert.ok(points[1][0]>points[0][0]);
  assert.equal(data.properties.length,5807);
});
test('the lap clock wraps and speed scales with duration',()=>{
  assert.equal(advance(.75,6,1,24),0);
  assert.equal(advance(.5,1.5,2,24),.625);
  assert.equal(advance(.5,3,1,24),.625);
});

test('Pacific is the public default and its accent matches the site icon',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const icon=readFileSync(new URL('../public/mark.svg',import.meta.url),'utf8');
  assert.match(html,/<html [^>]*data-palette="pacific"/);
  const accent=styles.split('[data-palette="pacific"]')[1].match(/--accent: (#[0-9a-f]{6})/)[1];
  assert.ok(icon.includes(accent));
});

test('shared page starts with a neutral title and waits for circuit data',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/<title>Flying Lap Simulator<\/title>/);
  assert.match(html,/<\/svg>Flying Lap<\/div>/);
  assert.match(html,/<meta property="og:title" content="Flying Lap Simulator">/);
  assert.doesNotMatch(html,/suzuka|5\.807|landmark|class="flag"/i);
  assert.match(html,/<h1><\/h1>/);
});
