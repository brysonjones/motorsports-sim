import {capacity,controls,delivered,gearAt,power,ratios,shiftTime,taper} from './powertrain.mjs';
export {power} from './powertrain.mjs';
import {hydraulicLimit,frontNmBar,rearNmBar,rollingRadius} from './design.mjs';
import {aeroMap} from './aero.mjs';
import {checkLap} from './limits.mjs';
import {transient} from './dynamics.mjs';
import {selectPath} from './lines.mjs';
// SI internally. The public setup uses the units printed in the garage.
export const models=['Point mass','Bicycle','Full car','Full car + aero','Transient'];
export const defaults=Object.freeze({
  damperF:5.6,damperR:5.1,rebound:1.35,unsprung:26,bump:32,
  radial:310,cornering:50,longitudinal:68,relax:.55,
  rideF:65,rideR:75,toeF:-.08,toeR:.12,camberF:-3,camberR:-1.8,
  mass:784, front:45, wheelbase:3340, cg:295, track:1530, rearTrack:1460,
  springF:185, springR:155, barF:60, barR:35,
  grip:1.84, sensitivity:.12, bias:58,
  efficiency:49, boost:270, energy:4, gearing:355, torquePeak:8550, shiftMs:30,
  shiftRPM:11900, pickupMs:180, brakeUse:97, exitBias:1,
  wing:18, balance:43, floor:3.4, drag:.82,
  mapped:0,wingEfficiency:1,floorShift:0,yawLoss:4,cooling:.03
});
export {screen,minimum} from './design.mjs';
const g=9.80665, tau=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// Equal station spacing and a periodic Gaussian filter suppress map digitization noise.
export function road(points,length=5807,n=720,origin=0) {
  const s=[0], x=[], y=[];
  points.forEach(([a,b],i)=>{
    const [c,d]=points[(i+1)%points.length];
    s.push(s[i]+Math.hypot(c-a,d-b));
  });
  const ds=length/n;
  for(let i=0,j=0;i<n;i++){
    const z=i/n*s.at(-1);
    while(s[j+1]<z) j++;
    const f=(z-s[j])/(s[j+1]-s[j]);
    const a=points[j], b=points[(j+1)%points.length];
    x.push((a[0]+(b[0]-a[0])*f)*length/s.at(-1));
    y.push((a[1]+(b[1]-a[1])*f)*length/s.at(-1));
  }
  const smooth=a=>a.map((_,i)=>{
    let sum=0,w=0;
    for(let j=-Math.ceil(42/ds);j<=Math.ceil(42/ds);j++){
      const k=Math.exp(-.5*(j*ds/13)**2);
      sum+=a[((i+j)%n+n)%n]*k;w+=k;
    }
    return sum/w;
  });
  // Smooth changes in heading instead of blurring coordinates. The old
  // centerline lost nearly half a step at Monaco while the clock kept ds.
  const raw=x.map((a,i)=>Math.atan2(y[(i+1)%n]-y[i],x[(i+1)%n]-a));
  const turns=raw.map((h,i)=>{
    const change=h-raw[(i+n-1)%n];
    return change-tau*Math.round(change/tau);
  });
  const angles=smooth(turns);
  const heading=[0],X=[0],Y=[0];
  for(let i=1;i<n;i++)heading.push(heading[i-1]+angles[i]);
  const bias=Math.atan2(raw.reduce((s,h,i)=>s+Math.sin(h-heading[i]),0),raw.reduce((s,h,i)=>s+Math.cos(h-heading[i]),0));
  for(let i=0;i<n;i++)heading[i]+=bias;
  // Minimum-norm correction to the headings for periodic closure. The
  // two rows of the Jacobian are -sin(heading) and cos(heading).
  for(let step=0;step<8;step++){
    const ex=heading.reduce((s,h)=>s+Math.cos(h),0)/n,ey=heading.reduce((s,h)=>s+Math.sin(h),0)/n;
    if(Math.hypot(ex,ey)<1e-12)break;
    let a=0,b=0,d=0;
    for(const h of heading){a+=Math.sin(h)**2;b-=Math.sin(h)*Math.cos(h);d+=Math.cos(h)**2}
    if(a*d-b*b<1e-10)throw Error('Degenerate route');
    const k=n/(a*d-b*b),px=k*(d*ex-b*ey),py=k*(a*ey-b*ex);
    for(let i=0;i<n;i++)heading[i]+=px*Math.sin(heading[i])-py*Math.cos(heading[i]);
  }
  for(let i=1;i<n;i++){
    X[i]=X[i-1]+ds*Math.cos(heading[i-1]);
    Y[i]=Y[i-1]+ds*Math.sin(heading[i-1]);
  }
  if(Math.hypot(X[n-1]+ds*Math.cos(heading[n-1]),Y[n-1]+ds*Math.sin(heading[n-1]))>1e-6)throw Error('Open route');
  const curvature=heading.map((h,i)=>{
    const a=h-heading[(i+n-1)%n];
    return (a-tau*Math.round(a/tau))/ds;
  });
  // Move station zero to the timing line without changing any corner geometry.
  const startIndex=(n-Math.round(origin/ds))%n;
  const rotate=a=>startIndex?a.slice(startIndex).concat(a.slice(0,startIndex)):a;
  return {n,ds,length,startIndex,curvature:rotate(curvature),X:rotate(X),Y:rotate(Y),heading:rotate(heading)};
}

export function vehicle(c,level) {
  const m=c.mass,f=c.front/100,h=(c.cg+(level>=2?(c.rideF+c.rideR-140)/2:0))/1000,t=c.track/1000,tr=c.rearTrack/1000,L=c.wheelbase/1000;
  const kf=500*c.springF*t*t+c.barF*1000, kr=500*c.springR*tr*tr+c.barR*1000;
  const rollAxis=.045*f+.075*(1-f);
  // Effective force areas. Illustrative drag polar, no active wing state.
  const cl=level>=3?c.floor*(1-.00045*(c.rideF-65)**2-.00025*(c.rideR-75)**2)+.105*c.wing:0;
  // Illustrative response around the original reference alignment, not tire test data.
  const alignment=(camber,toe,refCamber,refToe)=>{
    const a=camber-refCamber,b=toe-refToe;
    return [1-.04*a*a-.60*b*b,-.045*a+.24*b];
  };
  const front=alignment(c.camberF,c.toeF,-3,-.08),rear=alignment(c.camberR,c.toeR,-1.8,.12);
  const scrub=level>=2?65*(c.toeF**2+c.toeR**2-.0208):0;
  const cd=c.drag+(level>=3?.00092*c.wing**2:0);
  const aeroF=c.balance/100;
  const map=level>=3&&c.mapped?aeroMap(c):null;
  const mu=c.grip, exp=c.sensitivity,hydraulic=hydraulicLimit(c.bias/100);
  const cap=z=>mu*z*Math.pow(Math.max(z,200)/2000,-exp);
  function forces(v,k,ax=0,effects,i,record=false) {
    const q=.5*1.2*v*v,ay=v*v*k,fy=m*ay;
    const shift=level?m*ax*h/L:0;
    const elastic=level>=2?fy*(h-rollAxis):0;
    const air=map?(effects?.air?.[i]??map.steady(q,k,shift,elastic/(kf+kr))):null;
    const down=q*(air?.cl??cl),aeroDrag=q*(air?.cd??cd);
    const drag=aeroDrag+.014*m*g+scrub+(effects?effects.loss[i]*v*v:0);
    const downF=down*(air?.balance??aeroF);
    const F=m*g*f+downF-shift,R=m*g+down-F;
    const df=level>=2?clamp((fy*f*.045+elastic*kf/(kf+kr))/t,-F/2,F/2):0;
    const dr=level>=2?clamp((fy*(1-f)*.075+elastic*kr/(kf+kr))/tr,-R/2,R/2):0;
    const fl=F/2+df,fr=F/2-df,rl=R/2+dr,rr=R/2-dr;
    const transfer=level>=2?Math.min(1,Math.abs(ay)/40)-.45:0;
    const frontScale=level>=2?front[0]+front[1]*transfer:1;
    const rearScale=level>=2?rear[0]+rear[1]*transfer:1;
    const cf=level?frontScale*(cap(fl)+cap(fr))*(effects?effects.front[i]:1):mu*m*g*f;
    const cr=level?rearScale*(cap(rl)+cap(rr))*(effects?effects.rear[i]:1):mu*m*g*(1-f);
    const yf=fy*f,yr=fy-yf;
    const lateral=Math.min(cf-Math.abs(yf),cr-Math.abs(yr));
    const xf=1.06*Math.sqrt(Math.max(0,cf*cf-yf*yf));
    const xr=1.06*Math.sqrt(Math.max(0,cr*cr-yr*yr));
    const brake=level?Math.min(hydraulic,xf/(c.bias/100),xr/(1-c.bias/100)):xf+xr;
    const drive=level?xr:xf+xr;
    const steer=level?Math.atan(k*L)+yf/(22*F)-yr/(24*R):0;
    const z={fl,fr,rl,rr,frontScale,rearScale,ay,steer,roll:elastic/(kf+kr),pitch:level>=2?shift*(1/c.springF+1/c.springR)/2000/L:0,
      lateral,brake,drive,down,drag,downF,aeroDrag};
    if(record&&level>=2&&level<=3){
      // Incremental axle loads include longitudinal transfer and downforce.
      z.rideFront=air?.front??c.rideF-(downF-shift)/(2*c.springF);
      z.rideRear=air?.rear??c.rideR-(down-downF+shift)/(2*c.springR);
    }
    if(record&&air){
      z.aeroFront=air.front;z.aeroRear=air.rear;z.flowYaw=air.yaw;
      z.aeroBalance=100*air.balance;z.floorLoad=q*air.floorArea;z.wingLoad=q*air.wingArea;
      z.inducedDrag=q*air.induced;z.profileDrag=q*air.profile;z.flowDrag=q*air.flow;
      z.bodyDrag=q*c.drag;z.coolingDrag=q*c.cooling;
    }
    return z;
  }
  return {forces,cl,cd,kf,kr};
}

// Fixed-line quasi-steady flying lap. No assumption that the start is an apex.
export function simulate(track,c=defaults,level=3) {
  const solve=t=>checkLap(fixedLap(t,c,level),c);
  if(level!==4)return track.paths?selectPath(track,solve):solve(track);
  function refine(t,seed){
    let result=seed,prior,policy;
    for(let pass=0;pass<(c.mapped?6:4);pass++){
      const effects=transient(result,c);
      // Conservative spatial regularization. A shortfall in adjacent cells
      // can only lower available grip. Do not average away a local minimum.
      for(const key of ['front','rear']){
        const a=effects[key];
        effects[key]=a.map((v,i)=>{
          let min=v;
          for(const dir of [-1,1]){
            let d=0,j=i;
            do{
              const next=(j+dir+t.n)%t.n;
              d+=t.steps?.[dir<0?next:j]??t.ds;
              if(d<=8)min=Math.min(min,a[next]+d*.005);
              j=next;
            }while(d<8&&j!==i);
          }
          return min;
        });
      }
      for(let i=0;i<t.n;i++) {
        for(const key of ['front','rear','loss']){
          const next=effects[key][i];
          effects[key][i]=prior ? .55*next+.45*prior[key][i] : next;
        }
      }
      prior=effects;
      result=fixedLap(t,c,level,effects,policy);
      // Hold the driver plan through suspension feedback. Replanning a
      // discrete lift point each iteration creates an artificial oscillation.
      if(!policy)policy=result.policy;
    }
    transient(result,c,true);
    result.peakDemand=Math.max(...result.samples.map(z=>z.peakDemand));
    return checkLap(result,c);
  }
  return track.paths?selectPath(track,solve,refine):refine(track,solve(track));
}
function fixedLap(track,c,level,effects,policy){
  const {n,ds,curvature:K,steps}=track;
  const distance=i=>steps?steps[i]:ds;
  const {forces}=vehicle(c,level);
  const max=c.gearing/3.6;
  const v=new Float64Array(n), time=new Float64Array(n+1);
  const eligible=c.energy>0&&c.boost>0?(track.zones||K.map(k=>Math.abs(k)<.004)):new Uint8Array(n);
  let plan;
  const brakeUse=c.brakeUse/100;
  const gears=new Uint8Array(n).fill(1);
  const gear=i=>gears[i],speed=i=>v[i];
  const remaining=i=>shiftTime(c,i,gear,speed,distance,n);
  for(let i=0;i<n;i++){
    const holds=u=>{const z=forces(u,K[i],0,effects,i);return z.lateral>=0 && z.drive>=z.drag && power(c,u,eligible[i]?Infinity:0).force>=z.drag};
    if(holds(max)){v[i]=max;continue}
    let lo=0,hi=max;
    for(let b=0;b<16;b++){
      const u=(lo+hi)/2;
      if(holds(u))lo=u;else hi=u;
    }
    v[i]=lo;
  }
  // Anchor the cyclic gearbox sweep at the tightest station. Moving the
  // timing line must not create a spurious upshift at the start of a lap.
  const origin=v.indexOf(Math.min(...v));
  // Seed a flying lap in gear, including on a constant-speed loop.
  gears[(origin+n-1)%n]=gearAt(c,v[(origin+n-1)%n]);
  function step(i,j,sign) {
    const a=v[i], b=v[j], ds=distance(sign>0?i:j);
    if(sign<0&&b<=a)return 0;
    const prior=gears[(i+n-1)%n];
    const motor=sign>0?power(c,a,0,gearAt(c,a,prior)):null;
    if(sign>0)gears[i]=motor.gear;
    const shift=sign>0&&plan?remaining(i):0;
    const limit=plan?plan.limit[i]:(eligible[i]?Infinity:0);
    const pickup=plan?plan.pickup[i]:1;
    const ceiling=sign>0?Math.min(b,max*ratios[motor.gear-1]):b;
    let low=0,high=(ceiling*ceiling-a*a)/(2*ds);
    const fits=x=>{
      const end=Math.sqrt(Math.max(0,a*a+2*ds*x));
      const z=sign>0 ? forces(a,K[i],x,effects,i) : forces(end,K[j],-x,effects,j);
      // The reverse sweep owns tire feasibility on deceleration. Searching
      // negative acceleration with a lateral constraint is not monotone.
      if(sign>0&&x<0)return c.mass*x+z.drag<=capacity(c,motor,(a+end)/2,ds,shift,pickup,limit).force;
      const available=sign>0?Math.min(z.drive,capacity(c,motor,(a+end)/2,ds,shift,pickup,limit).force)-z.drag:z.brake*brakeUse+z.drag;
      // A modest deceleration may still need propulsion to overcome drag.
      if(sign<0 && z.drag>c.mass*x && z.drive<z.drag-c.mass*x)return false;
      return z.lateral>=-1e-6 && available>=c.mass*x;
    };
    if(fits(high)){
      v[j]=ceiling;
      return b-ceiling;
    }
    // A shift or partial throttle can leave less wheel force than drag.
    if(sign>0&&(high<0||!fits(0)))low=-Math.min(a*a/(4*ds),100);
    high=Math.min(high,100);
    for(let p=0;p<14;p++){
      const mid=(low+high)/2;
      if(fits(mid))low=mid;else high=mid;
    }
    v[j]=Math.sqrt(a*a+2*ds*low);
    return b-v[j];
  }
  function constrain(){
    for(let pass=0;pass<40;pass++){
      let change=0;
      for(let j=n-1;j>=0;j--){
        const i=(origin+j)%n;
        change=Math.max(change,step((i+1)%n,i,-1));
      }
      const end=(origin+n-1)%n,last=gears[end];
      for(let j=0;j<n;j++){
        const i=(origin+j)%n;
        change=Math.max(change,step(i,(i+1)%n,1));
      }
      if(last!==gears[end])continue;
      if(change<1e-6)break;
    }
  }
  if(policy)plan={...policy,limit:policy.limit.slice()};
  else{
    constrain();
    const drag=v.map((a,i)=>forces(a,K[i],0,effects,i).drag);
    plan=controls(c,v,distance,eligible,drag,gears);
  }
  constrain();
  if(level===4){
    // A short speed transition around braking and throttle changes.
    const sq=v.map(x=>x*x);
    for(let i=0;i<n;i++){
      let sum=sq[i],weight=1;
      for(const dir of [-1,1]){
        let d=0,j=i;
        do{
          const next=(j+dir+n)%n;
          d+=distance(dir<0?next:j);
          const w=Math.exp(-.5*(d/4)**2);
          sum+=w*sq[next];weight+=w;j=next;
        }while(d<12&&j!==i);
      }
      v[i]=Math.min(v[i],Math.sqrt(sum/weight));
    }
    constrain();
  }
  // Recheck actual delivered DC, including grip-limited partial demand.
  // Each pass can only reduce speed and the energy allowance. Re-solve
  // the cyclic gear, brake and acceleration schedule after every change.
  if(c.boost>100&&c.energy>0){
    const dc=new Float64Array(n),wheelForce=new Float64Array(n);
    for(let pass=0;pass<8;pass++){
      for(let i=0;i<n;i++){
        const a=v[i],b=v[(i+1)%n],mean=(a+b)/2,ds=distance(i),ax=(b-a)*mean/ds;
        const force=c.mass*ax+forces(a,K[i],ax,effects,i).drag;
        wheelForce[i]=force;
        if(!plan.limit[i]||force<=0){dc[i]=0;continue}
        const motor=power(c,a,0,gears[i]);
        const cap=capacity(c,motor,mean,ds,remaining(i),plan.pickup[i],plan.limit[i]);
        dc[i]=delivered(motor,cap,force,mean).dc;
      }
      if(!taper(plan.limit,v,dc,wheelForce,gears,distance))break;
      constrain();
    }
  }
  const samples=[];
  let energy=0,travel=0,fuel=0,braking=0,shifts=0;
  for(let i=0;i<n;i++){
    const a=v[i],b=v[(i+1)%n],dt=2*distance(i)/(a+b),ax=(b-a)/dt;
    time[i+1]=time[i]+dt;
    const z=forces(a,K[i],ax,effects,i,true);
    const motor=power(c,a,0,gears[i]),mean=(a+b)/2;
    const shift=motor.gear-gears[(i+n-1)%n];
    const cap=capacity(c,motor,mean,distance(i),remaining(i),plan.pickup[i],plan.limit[i]);
    const force=ax*c.mass+z.drag;
    const input=delivered(motor,cap,force,mean);
    const brakeInput=Math.max(0,-force)/(z.brake||1);
    const perWheel=level?Math.max(0,-force)*rollingRadius/2:0;
    const frontBar=perWheel*(c.bias/100)/frontNmBar,rearBar=perWheel*(1-c.bias/100)/rearNmBar;
    samples.push({...z,frontBar,rearBar,s:i*ds,travel,offset:track.offset?.[i]??0,time:time[i],v:a,ax,
      gear:motor.gear,rpm:motor.rpm,shift,...input,brakeInput,pickup:plan.pickup[i],
      ersLimit:plan.limit[i],energy,fuel});
    energy+=input.dc*dt/1000;
    fuel+=input.fuelRate*dt;
    if(force < -100)braking+=dt;
    shifts+=Math.abs(shift);
    travel+=distance(i);
  }
  return {samples,level,hydraulics:level>0,policy:plan,v,time,travel,fuel,braking,shifts,offset:track.offset,seconds:time[n],energy,peak:Math.max(...v),min:Math.min(...v)};
}
export function atTime(result,seconds) {
  const {time}=result;
  let a=0,b=time.length-1;
  while(b-a>1){const m=(a+b)>>1;if(time[m]<=seconds)a=m;else b=m;}
  return (a+(seconds-time[a])/(time[b]-time[a]))/(time.length-1);
}
export function clock(seconds){
  const ms=Math.round(seconds*1000);
  return Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
}
