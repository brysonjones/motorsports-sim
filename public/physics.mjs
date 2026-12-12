import {transient} from './dynamics.mjs';
import {selectPath} from './lines.mjs';
// SI internally. The public setup uses the units printed in the garage.
export const models=['Point mass','Bicycle','Full car','Full car + aero','Transient'];
export const defaults=Object.freeze({
  damperF:5.6,damperR:5.1,rebound:1.35,unsprung:26,bump:32,
  radial:310,cornering:50,longitudinal:68,relax:.55,
  rideF:65,rideR:75,toeF:-.08,toeR:.12,camberF:-3,camberR:-1.8,
  mass:784, front:45, wheelbase:3340, cg:295, track:1580,
  springF:185, springR:155, barF:60, barR:35,
  grip:1.84, sensitivity:.12, bias:58,
  efficiency:49, boost:270, energy:4, gearing:355,
  wing:18, balance:43, floor:3.4, drag:.82
});
export const minimum=726+46; // Placeholder nominal tire set, docs/engine.md
export function screen(c) {
  const issues=[];
  if(c.mass<minimum) issues.push('Minimum mass');
  if(c.mass*c.front/100<minimum*.44 || c.mass*(1-c.front/100)<minimum*.54) issues.push('Axle mass');
  if(c.wheelbase>3400) issues.push('Wheelbase');
  if(c.energy>4.5 || c.boost>300) issues.push('ERS envelope');
  return issues;
}
const g=9.80665, tau=Math.PI*2;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// Equal station spacing and a periodic Gaussian filter suppress map digitization noise.
export function road(points,length=5807,n=720) {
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
      sum+=a[(i+j+n)%n]*k;w+=k;
    }
    return sum/w;
  });
  const X=smooth(x),Y=smooth(y);
  const heading=X.map((_,i)=>Math.atan2(Y[(i+1)%n]-Y[i],X[(i+1)%n]-X[i]));
  const curvature=heading.map((h,i)=>{
    const a=h-heading[(i+n-1)%n];
    return (a-tau*Math.round(a/tau))/ds;
  });
  return {n,ds,length,curvature,X,Y,heading};
}

export function vehicle(c,level) {
  const m=c.mass,f=c.front/100,h=(c.cg+(level>=2?(c.rideF+c.rideR-140)/2:0))/1000,t=c.track/1000,L=c.wheelbase/1000;
  const kf=500*c.springF*t*t+c.barF*1000, kr=500*c.springR*t*t+c.barR*1000;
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
  const mu=c.grip, exp=c.sensitivity;
  const cap=z=>mu*z*Math.pow(Math.max(z,200)/2000,-exp);
  function forces(v,k,ax=0,effects,i) {
    const q=.5*1.2*v*v, down=q*cl, drag=q*cd+.014*m*g+scrub+(effects?effects.loss[i]*v*v:0);
    const ay=v*v*k, fy=m*ay;
    const shift=level?m*ax*h/L:0;
    const F=m*g*f+down*aeroF-shift, R=m*g+down-F;
    const elastic=level>=2?fy*(h-rollAxis):0;
    const df=level>=2?clamp((fy*f*.045+elastic*kf/(kf+kr))/t,-F/2,F/2):0;
    const dr=level>=2?clamp((fy*(1-f)*.075+elastic*kr/(kf+kr))/t,-R/2,R/2):0;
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
    const brake=level?Math.min(xf/(c.bias/100),xr/(1-c.bias/100)):xf+xr;
    const drive=level?xr:xf+xr;
    const steer=level?Math.atan(k*L)+yf/(22*F)-yr/(24*R):0;
    return {fl,fr,rl,rr,frontScale,rearScale,ay,steer,roll:elastic/(kf+kr),pitch:level>=2?shift*(1/c.springF+1/c.springR)/2000/L:0,
      lateral,brake,drive,down,drag};
  }
  return {forces,cl,cd,kf,kr};
}

export function power(c,v,limit) {
  const ratio=v*3.6/c.gearing;
  const gears=[.32,.41,.51,.61,.715,.815,.91,1];
  let gear=0;
  while(gear<7 && ratio>gears[gear])gear++;
  const rpm=ratio/gears[gear]*12500;
  const ice=Math.min(3150,168+.284*rpm)/3.6*c.efficiency/100;
  const dc=Math.min(c.boost,limit*v);
  return {gear:gear+1,rpm,dc,ice,force:(ice+dc*.94)*950/Math.max(1,v)};
}

// Fixed-line quasi-steady flying lap. No assumption that the start is an apex.
export function simulate(track,c=defaults,level=3) {
  const solve=t=>fixedLap(t,c,level);
  if(level!==4)return track.paths?selectPath(track,solve):solve(track);
  function refine(t,seed){
    let result=seed,prior;
    for(let pass=0;pass<4;pass++){
      const effects=transient(result,c);
      for(let i=0;i<t.n;i++) {
        for(const key of ['front','rear','loss']){
          const next=effects[key][i];
          effects[key][i]=prior ? .55*next+.45*prior[key][i] : next;
        }
      }
      prior=effects;
      result=fixedLap(t,c,level,effects);
    }
    return result;
  }
  const best=track.paths?selectPath(track,solve,refine):refine(track,solve(track));
  transient(best,c,true);
  best.peakDemand=Math.max(...best.samples.map(z=>z.peakDemand));
  return best;
}
function fixedLap(track,c,level,effects){
  const {n,ds,curvature:K,steps}=track;
  const distance=i=>steps?steps[i]:ds;
  const {forces}=vehicle(c,level);
  const max=c.gearing/3.6;
  const v=new Float64Array(n), time=new Float64Array(n+1);
  const eligible=track.zones||K.map(k=>Math.abs(k)<.004);
  // Divide available kJ over eligible metres. Unused allocations are left in the pack.
  const budget=c.energy*1000/(Math.max(1,eligible.reduce((sum,ok,i)=>sum+(ok?distance(i):0),0)));
  for(let i=0;i<n;i++){
    const holds=u=>{const z=forces(u,K[i],0,effects,i);return z.lateral>=0 && z.drive>=z.drag && power(c,u,eligible[i]?budget:0).force>=z.drag};
    if(holds(max)){v[i]=max;continue}
    let lo=0,hi=max;
    for(let b=0;b<16;b++){
      const u=(lo+hi)/2;
      if(holds(u))lo=u;else hi=u;
    }
    v[i]=lo;
  }
  function step(i,j,sign) {
    const a=v[i], b=v[j], ds=distance(sign>0?i:j);
    if(b<=a)return 0;
    const motor=power(c,a,eligible[i]?budget:0);
    let low=0,high=(b*b-a*a)/(2*ds);
    const fits=x=>{
      const z=sign>0 ? forces(a,K[i],x,effects,i) : forces(Math.sqrt(a*a+2*ds*x),K[j],-x,effects,j);
      const available=sign>0?Math.min(z.drive,motor.force)-z.drag:z.brake+z.drag;
      // A modest deceleration may still need propulsion to overcome drag.
      if(sign<0 && z.drag>c.mass*x && z.drive<z.drag-c.mass*x)return false;
      return z.lateral>=-1e-6 && available>=c.mass*x;
    };
    if(fits(high))return 0;
    high=Math.min(high,100);
    for(let p=0;p<14;p++){
      const mid=(low+high)/2;
      if(fits(mid))low=mid;else high=mid;
    }
    v[j]=Math.sqrt(a*a+2*ds*low);
    return b-v[j];
  }
  for(let pass=0;pass<10;pass++){
    let change=0;
    for(let i=n-1;i>=0;i--)change=Math.max(change,step((i+1)%n,i,-1));
    for(let i=0;i<n;i++) change=Math.max(change,step(i,(i+1)%n,1));
    if(change<1e-6)break;
  }
  const samples=[];
  let energy=0,travel=0;
  for(let i=0;i<n;i++){
    const a=v[i],b=v[(i+1)%n],dt=2*distance(i)/(a+b),ax=(b-a)/dt;
    time[i+1]=time[i]+dt;
    const z=forces(a,K[i],ax,effects,i);
    const motor=power(c,a,eligible[i]?budget:0);
    const use=Math.min(motor.dc,Math.max(0,((ax*c.mass+z.drag)*a/950-motor.ice)/.94));
    samples.push({...z,s:i*ds,travel,offset:track.offset?.[i]??0,time:time[i],v:a,ax,gear:motor.gear,rpm:motor.rpm,dc:use,energy});
    energy+=use/a*distance(i)/1000;
    travel+=distance(i);
  }
  return {samples,v,time,travel,offset:track.offset,seconds:time[n],energy,peak:Math.max(...v),min:Math.min(...v)};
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
