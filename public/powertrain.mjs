// Illustrative engine calibration, SI except rpm, kW, kJ/m and milliseconds.
export const ratios=[.32,.41,.51,.61,.715,.815,.91,1];
export const redline=12500, fuelKJkg=43000;
export function gearAt(c,v,previous=1){
  const request=v*3.6*redline/(c.gearing*c.shiftRPM);
  let gear=previous;
  while(gear>1 && request<.94*ratios[gear-2])gear--;
  while(gear<8 && request>=ratios[gear-1])gear++;
  return gear;
}
export function engine(c,rpm){
  // A broad boost plateau, with low-speed spool and high-speed breathing losses.
  const x=rpm/c.torquePeak;
  const torque=Math.max(50,396-440*(x-1)**2-(x<.72?170*(.72-x):0));
  const fuelCap=Math.min(3150,168+.284*rpm)/3.6;
  const efficiency=c.efficiency/100*(1-.055*((rpm-10400)/5200)**2);
  const ice=Math.min(torque*rpm*Math.PI/30000,efficiency*fuelCap);
  return {ice,efficiency,fuelCap};
}
const torqueLimit=rpm=>500*Math.PI*rpm/(30000*.97);
export function power(c,v,limit,gear=gearAt(c,v)){
  const rpm=v*3.6*redline/(ratios[gear-1]*c.gearing);
  const map=engine(c,rpm),dc=v>0&&c.energy>0?Math.min(c.boost,limit*v,torqueLimit(rpm)):0;
  return {...map,gear,rpm,dc,force:v>0?(map.ice+dc*.94)*950/v:0};
}
// Carry a cut across mesh boundaries, including station zero on a flying lap.
export function shiftTime(c,i,gear,speed,distance,n){
  let left=c.shiftMs*.001;
  for(let k=0;k<n&&left>0;k++){
    const prev=(i+n-1)%n;
    if(gear(i)>gear(prev))return left;
    left-=2*distance(prev)/(speed(prev)+speed(i));
    i=prev;
  }
  return 0;
}
// Limit total propulsive work over the segment. Torque interruption affects
// combustion only. The electric motor can fill the gap within its own budget.
export function capacity(c,motor,mean,ds,remaining,pickup,allocation){
  const cut=Math.min(1,remaining*mean/ds)*.6;
  const ice=motor.ice*(1-cut);
  const dc=Math.min(c.boost,allocation*mean,torqueLimit(motor.rpm));
  return {cut,ice,dc,force:pickup*(ice+.94*dc)*950/mean};
}
export function delivered(motor,cap,force,mean){
  const demand=Math.max(0,force)*mean/950;
  const iceKW=Math.min(cap.ice,demand);
  const dc=Math.min(cap.dc,Math.max(0,demand-iceKW)/.94);
  const throttle=demand/(cap.ice+.94*cap.dc||1);
  // Part-load pumping loss, deceleration fuel cut. Flow falls monotonically
  // with output and never exceeds the full-load fuel limit.
  const load=iceKW/(cap.ice||1);
  const fuelRate=iceKW/(motor.efficiency*(.78+.22*load)*fuelKJkg);
  const torque=motor.rpm>0?iceKW*30000/(Math.PI*motor.rpm):0;
  return {iceKW,dc,throttle,torque,fuelRate,cut:cap.cut};
}

// Preview the available grip at each station with unrestricted deployment.
// Allocate kJ only where the engine alone cannot meet that preview. Redistribute
// saturated allocations to the remaining stations. Keep zones fixed across lines.
export function controls(c,v,distance,eligible,drag,gears){
  const n=v.length,pickup=new Float64Array(n).fill(1),limit=new Float64Array(n);
  const weights=new Float64Array(n),caps=new Float64Array(n);
  let elapsed=Infinity,remaining=c.energy*1000;
  for(let k=-n;k<n;k++){
    const i=(k+n)%n,a=v[i],b=v[(i+1)%n],mean=(a+b)/2,ds=distance(i),dt=ds/mean;
    const force=c.mass*(b-a)/dt+drag[i];
    if(force < -100)elapsed=0;
    else{
      const ramp=c.pickupMs*.001;
      if(k>=0&&elapsed<ramp){
        // Exact mean of a linear ramp that may reach full demand in this cell.
        const rise=Math.min(dt,ramp-elapsed);
        pickup[i]=1-rise/dt*(1-(elapsed+rise/2)/ramp);
      }
      elapsed+=dt;
    }
    if(k<0||!eligible[i]||force<=0)continue;
    const needed=(force*mean/950-power(c,a,0,gears[i]).ice)/.94;
    if(needed<=0)continue;
    caps[i]=Math.min(c.boost,needed)/mean;
    weights[i]=(60/mean)**c.exitBias;
  }
  for(let pass=0;pass<12&&remaining>1e-7;pass++){
    let sum=0;
    for(let i=0;i<n;i++)if(limit[i]<caps[i])sum+=weights[i]*distance(i);
    if(!sum)break;
    const scale=remaining/sum;
    for(let i=0;i<n;i++){
      const add=Math.min(caps[i]-limit[i],scale*weights[i]);
      limit[i]+=add;
      remaining-=add*distance(i);
    }
  }
  return {limit,pickup};
}

// A conservative 50 kW/s fall-rate envelope above 100 kW. Do not assume
// event-specific exemptions. Negative driver demand and shifts can interrupt it.
export const fallRate=50;
export function rampApplies(speed,nextForce,nextShift){
  return speed*3.6>=210 && nextForce>=0 && !nextShift;
}
// Work backwards around the lap so that an approaching lift or deployment
// boundary also limits the preceding cells. This reduces the solver's kJ/m
// allowance, never rewrites the reported output after the fact.
export function taper(limit,v,dc,force,gears,distance){
  const n=v.length;
  let changed=false,allowed=dc[0];
  for(let k=2*n-1;k>=0;k--){
    const i=k%n,j=(i+1)%n,mean=(v[i]+v[j])/2;
    if(rampApplies(v[i],force[j],gears[i]!==gears[j])){
      const dt=distance(i)/mean;
      // Target 47 kW/s to leave room for the finite speed solve. Audit at 50.
      const ceiling=Math.max(100,allowed+(fallRate-3)*dt);
      if(dc[i]>Math.max(100,allowed+(fallRate-.5)*dt)+1e-7){
        limit[i]=Math.min(limit[i],ceiling/mean);
        changed=true;
      }
      allowed=Math.min(dc[i],limit[i]*mean);
    }else allowed=dc[i];
  }
  return changed;
}
