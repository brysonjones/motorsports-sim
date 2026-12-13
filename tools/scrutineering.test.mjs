import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bodywork} from '../src/car.mjs';
import {defaults,screen} from '../public/physics.mjs';
import {rimOrigins,steerAt} from '../public/design.mjs';
import {damping} from '../public/dynamics.mjs';
import {bounds} from '../public/study.mjs';
import {taper} from '../public/powertrain.mjs';

// Compare the actual unbatched Three.js vertices in the nominal body frame
// with independent Appendix C2 inequalities in millimetres. No pixel tests.
test('C3 and C14 · wing reference volumes, outlet and light placement at every wing setting',()=>{
  const [lo,hi]=bounds('wing');
  for(let wing=lo;wing<=hi;wing++){
    const body=new T.Group(),counts={};
    bodywork(body,{...defaults,wing},{});
    for(const part of body.children){
      if(!part.name)continue;
      const key=part.name;
      counts[key]=(counts[key]||0)+1;
      part.updateMatrix();
      const attr=part.geometry.attributes.position,p=new T.Vector3();
      let end=-Infinity,start=Infinity;
      for(let j=0;j<attr.count;j++){
        p.fromBufferAttribute(attr,j).applyMatrix4(part.matrix).multiplyScalar(1000);
        const x=p.x+(key.startsWith('front')?1:-1)*defaults.wheelbase/2,y=Math.abs(p.z),z=p.y;
        end=Math.max(end,x);start=Math.min(start,x);
        const check=condition=>{if(!condition)assert.fail([key,wing,x,y,z].join(' '))};
        if(key.startsWith('front'))check(x>=Math.max(-1250,-1250+.375*(y-100)));
        if(key==='front profile'){
          check(y<=675 && x<=Math.min(-475,-750+.625*y));
          check(z>=Math.max(60,60+55*(y-100)/575) && z<=Math.min(200+y/4,300-(y-400)/11));
        }
        if(key==='front plate'){
          check(y>=575&&y<=680&&x<=-300&&z>=75&&z<=Math.min(375,250+(x+1050)*125/300));
          check(Math.hypot(x,z-360)>=462.5);
        }
        if(key==='rear profile'){
          check(x>=165&&x<=630&&y<=575&&z>=Math.max(745,745+(y-150)*40/425)&&z<=880);
        }
        if(key==='rear plate'||key==='wing light'){
          check(y>=535&&y<=575&&z>=675+(y-575)*1.5&&z<=880);
          check(x>=Math.max(150,160+(700-z)*215/450)&&x<=Math.min(750,750+(z-625)/3));
        }
        if(key==='wing light')check(z>=700&&z<=870);
        if(key==='central light')check(part.position.z===0&&Math.abs(part.position.y-.3)<.005);
        if(key==='exhaust'){
          check(z>350&&z<=550&&y<=75&&x>=-55&&x<=400);
          const radius=Math.hypot(y,z-457);
          check(Math.abs(radius-50)<.001||Math.abs(radius-52)<.001);
        }
      }
      if(key==='central light')assert.ok(end>=750);
      if(key==='exhaust')assert.ok(end>=390&&end<=400&&end-start>=370);
    }
    for(const [name,n] of Object.entries({'front profile':3,'rear profile':3,'front plate':6,
      'rear plate':10,'wing light':2,'mirror light':2,'central light':1,exhaust:1})){
      assert.equal(counts[name],n,name);
    }
  }
});
test('C10 · front and rear track limits include alignment, both steering directions and legacy designs',()=>{
  const c={...defaults,track:bounds('track')[1],rearTrack:bounds('rearTrack')[1],
    camberF:-4,camberR:-3,toeF:-.25,toeR:.3,wheelbase:3150};
  const [f,r]=rimOrigins(c);
  assert.ok(f<603&&r<525);
  for(const side of [-1,1]){
    const angles=[-27,27].map(deg=>side*steerAt(c,deg*Math.PI/180,side)*180/Math.PI);
    assert.ok(Math.max(...angles)>=23&&Math.min(...angles)<=-21);
  }
  for(const change of [{track:1580},{rearTrack:1580},{mass:775},{rebound:11},{wing:33}]){
    assert.ok(screen({...c,...change}).length);
  }
  assert.deepEqual(screen(c),[]);
});
test('C10.4.3 · compression and rebound magnitude grow with travel, within both ratios',()=>{
  for(const speed of [.009,.05,.1,.199])for(const rate of [2000,5600,10000]){
    let last=0;
    for(let mm=-100;mm<=100;mm++){
      const force=damping(rate,speed,mm/1000,1.8);
      const reverse=-damping(rate,-speed,mm/1000,1.8);
      assert.ok(force>last&&force<=2*damping(rate,speed,-.1,1.8));
      assert.ok(Math.abs(reverse/force-1.8)<1e-10);
      last=force;
    }
  }
});
test('C5.12 · taper anticipates a lift across the timing line, conserving the kJ/m ceiling',()=>{
  const limit=new Float64Array([0,3,3,3]),v=[80,80,80,80];
  assert.ok(taper(limit,v,[0,240,240,240],[10,10,10,10],[8,8,8,8],()=>8));
  assert.ok(limit[3]*80<=100&&limit[2]*80<=105&&limit[1]*80<=110);
  assert.equal(limit[0],0);
});

import {rearNmBar,hydraulicLimit} from '../public/design.mjs';
test('C11 · unassisted rear brake torque per wheel and two hydraulic limits',()=>{
  assert.ok(150*rearNmBar>=2500);
  assert.ok(hydraulicLimit(.68)<hydraulicLimit(.58));
  assert.ok(hydraulicLimit(.48)<hydraulicLimit(.58));
});
