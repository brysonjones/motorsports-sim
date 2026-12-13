import {simulate,screen} from './physics.mjs';

// Label, units, lower, upper, increment, first model, searchable.
export const systems={
  Chassis:{
    mass:['Running mass','kg',776,880,1,0],
    front:['Front mass','%',44,46,.1,1,true],
    wheelbase:['Wheelbase','mm',3050,3400,10,1,true],
    cg:['CG height','mm',225,370,5,1],
    track:['Front track','mm',1440,1530,10,2,true],
    rearTrack:['Rear track','mm',1370,1460,10,2,true]
  },
  Suspension:{
    springF:['Front wheel rate','N/mm',90,360,5,2,true],
    springR:['Rear wheel rate','N/mm',90,360,5,2,true],
    barF:['Front anti-roll','kNm/rad',0,150,5,2,true],
    barR:['Rear anti-roll','kNm/rad',0,150,5,2,true],
    damperF:['Front damping','kNs/m',1.5,12,.1,4,true],
    damperR:['Rear damping','kNs/m',1.5,12,.1,4,true],
    rebound:['Rebound ratio','×',1,2,.05,4,true],
    bump:['Bump stop gap','mm',10,65,1,4,true],
    unsprung:['Unsprung mass','kg',20,42,1,4]
  },
  Alignment:{
    camberF:['Front camber','°',-4.5,-0.5,.1,2,true],
    camberR:['Rear camber','°',-3.5,0,.1,2,true],
    toeF:['Front toe','°',-0.35,0.25,.01,2,true],
    toeR:['Rear toe','°',-0.1,0.4,.01,2,true],
    rideF:['Front ride height','mm',40,90,1,2,true],
    rideR:['Rear ride height','mm',50,100,1,2,true]
  },
  Engine:{
    shiftRPM:['Upshift target','rpm',9500,12400,50,0,true],
    pickupMs:['Throttle pickup','ms',30,600,10,0,true],
    brakeUse:['Braking limit','%',70,100,1,0,true],
    exitBias:['ERS exit bias','',-4,6,.25,0,true],
    torquePeak:['Torque peak','rpm',6500,10500,50,0,true],
    shiftMs:['Shift duration','ms',10,60,1,0],
    efficiency:['Peak efficiency','%',38,52,.5,0],
    boost:['ERS power cap','kW',0,300,5,0],
    energy:['Usable energy','MJ',0,4.5,.1,0],
    gearing:['Top gear redline','km/h',280,400,1,0,true]
  },
  Aero:{
    wing:['Wing incidence','°',4,32,1,3,true],
    balance:['Front downforce','%',34,54,.5,3,true],
    floor:['Base downforce area','m²',1.6,5,.1,3],
    drag:['Base drag area','m²',0.6,1.3,.01,0],
    mapped:['Aero map','',0,1,1,3],
    wingEfficiency:['Wing efficiency','×',0.6,1.4,.05,3],
    floorShift:['Floor map shift','mm',-15,15,1,3],
    yawLoss:['Floor loss at 5°','%',0,15,.5,3],
    cooling:['Cooling drag area','m²',0,0.18,.005,3]
  },
  'Tires & brakes':{
    grip:['Reference friction','μ',1.2,2.2,.01,0],
    sensitivity:['Load exponent','',0.03,0.25,.01,1],
    bias:['Front brake bias','%',45,72,.5,1,true],
    radial:['Vertical stiffness','N/mm',180,500,5,4],
    cornering:['Cornering stiffness','kN/rad',25,90,1,4],
    longitudinal:['Drive stiffness','kN',30,110,1,4],
    relax:['Relaxation length','m',0.1,2,.05,4]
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
  shiftRPM:2000,pickupMs:300,brakeUse:22,exitBias:5,
  camberF:1.4,camberR:1.2,toeF:.18,toeR:.18,rideF:18,rideR:20,
  springF:80,springR:80,barF:50,barR:50,damperF:3.5,damperR:3.5,
  rebound:.45,bump:18,wing:12,balance:6,bias:9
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
