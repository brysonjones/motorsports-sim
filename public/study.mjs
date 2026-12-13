import {simulate,screen} from './physics.mjs';

// Label, units, lower, upper, increment, first model, searchable.
export const systems={
  Chassis:{
    mass:['Running mass','kg',776,840,1,0],
    front:['Front mass','%',44,46,.1,1,true],
    wheelbase:['Wheelbase','mm',3150,3400,10,1,true],
    cg:['CG height','mm',250,340,5,1],
    track:['Front track','mm',1480,1530,10,2,true],
    rearTrack:['Rear track','mm',1400,1460,10,2,true]
  },
  Suspension:{
    springF:['Front wheel rate','N/mm',100,280,5,2,true],
    springR:['Rear wheel rate','N/mm',100,280,5,2,true],
    barF:['Front anti-roll','kNm/rad',10,100,5,2,true],
    barR:['Rear anti-roll','kNm/rad',10,100,5,2,true],
    damperF:['Front damping','kNs/m',2,10,.1,4,true],
    damperR:['Rear damping','kNs/m',2,10,.1,4,true],
    rebound:['Rebound ratio','×',1,1.8,.05,4,true],
    bump:['Bump stop gap','mm',15,55,1,4,true],
    unsprung:['Unsprung mass','kg',20,38,1,4]
  },
  Alignment:{
    camberF:['Front camber','°',-4,-1,.1,2,true],
    camberR:['Rear camber','°',-3,-.5,.1,2,true],
    toeF:['Front toe','°',-.25,.15,.01,2,true],
    toeR:['Rear toe','°',-.05,.3,.01,2,true],
    rideF:['Front ride height','mm',55,80,1,2,true],
    rideR:['Rear ride height','mm',65,95,1,2,true]
  },
  Engine:{
    shiftRPM:['Upshift target','rpm',10800,12400,50,0,true],
    pickupMs:['Throttle pickup','ms',60,400,10,0,true],
    brakeUse:['Braking limit','%',85,100,1,0,true],
    exitBias:['ERS exit bias','',-2,4,.25,0,true],
    torquePeak:['Torque peak','rpm',7500,9500,50,0,true],
    shiftMs:['Shift duration','ms',10,40,1,0],
    efficiency:['Peak efficiency','%',41,52,.5,0],
    boost:['ERS power cap','kW',0,300,5,0],
    energy:['Usable energy','MJ',0,4.5,.1,0],
    gearing:['Top gear redline','km/h',305,380,1,0,true]
  },
  Aero:{
    wing:['Wing incidence','°',4,32,1,3,true],
    balance:['Front downforce','%',37,51,.5,3,true],
    floor:['Base downforce area','m²',2,4.5,.1,3],
    drag:['Base drag area','m²',.65,1.1,.01,0],
    mapped:['Aero map','',0,1,1,3],
    wingEfficiency:['Wing efficiency','×',.7,1.3,.05,3],
    floorShift:['Floor map shift','mm',-8,8,1,3],
    yawLoss:['Floor loss at 5°','%',0,10,.5,3],
    cooling:['Cooling drag area','m²',0,.12,.005,3]
  },
  'Tires & brakes':{
    grip:['Reference friction','μ',1.35,2.1,.01,0],
    sensitivity:['Load exponent','',.05,.20,.01,1],
    bias:['Front brake bias','%',48,68,.5,1,true],
    radial:['Vertical stiffness','N/mm',210,430,5,4],
    cornering:['Cornering stiffness','kN/rad',30,72,1,4],
    longitudinal:['Drive stiffness','kN',38,90,1,4],
    relax:['Relaxation length','m',.15,1.8,.05,4]
  }
};
export const fields=Object.assign({},...Object.values(systems));
export function tunable(level){
  return Object.keys(fields).filter(k=>fields[k][6] && fields[k][5]<=level);
}
export function snap(k,x){
  const [,,lo,hi,step]=fields[k];
  return +Math.max(lo,Math.min(hi,lo+step*Math.round((x-lo)/step))).toFixed(4);
}
// Travel from a baseline. Absent fields are shared hardware or calibration.
export const adjustments=Object.freeze({
  shiftRPM:900,pickupMs:140,brakeUse:8,exitBias:3,
  camberF:.6,camberR:.6,toeF:.08,toeR:.08,rideF:6,rideR:8,
  springF:25,springR:25,barF:20,barR:20,damperF:1.5,damperR:1.5,
  rebound:.2,bump:6,wing:6,balance:2,bias:3
});
export function bounds(k,base){
  const [,,lo,hi]=fields[k];
  if(!base)return [lo,hi];
  const span=adjustments[k]||0;
  return [snap(k,Math.max(lo,base[k]-span)),snap(k,Math.min(hi,base[k]+span))];
}
export function adjusted(k,x,base){
  const [lo,hi]=bounds(k,base);
  return Math.min(hi,Math.max(lo,snap(k,x)));
}
export function optimize(track,config,level,keys,onProgress=()=>{},base){
  const allowed=tunable(level);
  keys=keys.filter(k=>allowed.includes(k)&&(!base||adjustments[k]));
  if(!keys.length || screen(config).length) throw Error('Check starting setup and unlocked variables.');
  const history=[],seen=new Set();
  let best={...config},seconds=Infinity;
  function evaluate(candidate) {
    const id=keys.map(k=>candidate[k]).join('/');
    if(seen.has(id)||screen(candidate).length)return;
    seen.add(id);
    const lap=simulate(track,candidate,level),t=lap.seconds;
    const eligible=lap.valid;
    history.push({seconds:t,setup:candidate,eligible,errors:lap.checks.errors,peakDemand:lap.peakDemand});
    if(eligible && t<seconds){seconds=t;best=candidate}
    if(history.length%(level===4?2:8)===0)onProgress(history.length,seconds);
  }
  evaluate(best);
  // Deterministic low-discrepancy coverage followed by shrinking coordinate steps.
  const primes=[2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73,79,83,89,97,101,103,107,109,113];
  function radical(i,b){
    let s=0,r=1/b;
    while(i){s+=i%b*r;i=Math.floor(i/b);r/=b}
    return s;
  }
  const trials=level===4?24:64;
  for(let i=1;i<=trials;i++){
    const sample={...config};
    keys.forEach((k,j)=>{
      const [lo,hi]=bounds(k,base);
      sample[k]=snap(k,lo+(hi-lo)*radical(i,primes[j]));
    });
    evaluate(sample);
  }
  for(const scale of (level===4?[.18,.06,0]:[.25,.12,.05,0])){
    for(const k of keys){
      const [lo,hi]=bounds(k,base),step=fields[k][4],center=best;
      for(const dir of [-1,1]){
        evaluate({...center,[k]:adjusted(k,center[k]+dir*Math.max(step,scale*(hi-lo)),base)});
      }
    }
  }
  const excluded=history.filter(r=>!r.eligible).length;
  return {best,seconds,history,keys,excluded};
}
