import {screen,fuelLoad,wheelHeading,displaySteer,frontNmBar,rearNmBar,rollingRadius} from './design.mjs';
import {fallRate,rampApplies,power,gearAt,capacity,delivered,shiftTime} from './powertrain.mjs';
// Equivalent single-track road-wheel angle, not steering wheel rotation.
// Illustrative high-lock package and actuator envelope, shared across circuits.
export const lockDegrees=23,rateDegrees=90;
export function checkLap(lap,c){
  const errors=new Set(screen(c)),samples=lap.samples;
  const deg=180/Math.PI,L=c.wheelbase/1000;
  const geometric=z=>Math.atan(L*z.ay/(z.v*z.v));
  let fuel=0,energy=0,allocated=0;
  let peakBar=0,wheelLock=0,peakTaper=0,peakTorque=0,lock=0,rate=0,clearance=Infinity,peakMismatch=0,sumSquared=0;
  const transient=lap.peakDemand!==undefined;
  let mapPeak=0,mapSquared=0;
  const gearAtIndex=i=>samples[i].gear,speed=i=>samples[i].v;
  const length=i=>(speed(i)+speed((i+1)%samples.length))*(lap.time[i+1]-lap.time[i])/2;
  const steadyRide=samples[0]?.rideFront!==undefined;
  const mapped=samples[0]?.aeroFront!==undefined;
  for(let i=0;i<samples.length;i++){
    const z=samples[i],next=samples[(i+1)%samples.length];
    const dt=lap.time[i+1]-lap.time[i];
    const angle=geometric(z);
    lock=Math.max(lock,Math.abs(angle)*deg,Math.abs(z.steer)*deg);
    rate=Math.max(rate,Math.abs(geometric(next)-angle)*deg/dt,Math.abs(next.steer-z.steer)*deg/dt);
    for(const side of [-1,1]){
      wheelLock=Math.max(wheelLock,Math.abs(wheelHeading(c,displaySteer(c,lap.level,z),side,true,lap.level<2?0:c.toeF)*deg));
    }
    const force=z.drag+c.mass*z.ax;
    peakBar=Math.max(peakBar,z.frontBar,z.rearBar);
    if(!(peakBar<=150.0001&&Math.min(z.frontBar,z.rearBar)>=0))errors.add('Brake pressure');
    if(lap.hydraulics){
      const torque=Math.max(0,-force)*rollingRadius/2;
      if(!(Math.abs(z.frontBar*frontNmBar-torque*c.bias/100)<.001&&
        Math.abs(z.rearBar*rearNmBar-torque*(1-c.bias/100))<.001))errors.add('Brake torque');
    }
    if(z.dc>100+1e-6&&rampApplies(z.v,next.drag+c.mass*next.ax,next.shift)){
      peakTaper=Math.max(peakTaper,(z.dc-next.dc)/dt);
      if(z.dc-next.dc>fallRate*dt+1e-6)errors.add('ERS ramp');
    }
    const flow=z.fuelRate*43000*3.6;
    if(!(flow>=0&&flow<=Math.min(3150,168+.284*z.rpm,869+9.78*z.iceKW)+1e-5))errors.add('Fuel flow');
    peakTorque=Math.max(peakTorque,z.dc*.97*30000/(Math.PI*z.rpm));
    if(!(peakTorque<=500&&z.dc<=300&&Math.abs(z.energy-energy)<1e-6))errors.add('ERS envelope');
    if(!(dt>0&&z.v>0&&Number.isFinite(force+z.v+z.ay+z.steer)))errors.add('Invalid motion');
    if(!(z.lateral>=-.001&&force<=z.drive+.001&&-force<=z.brake+.001))errors.add('Force envelope');
    if(!(Math.min(z.fl,z.fr,z.rl,z.rr)>=-1e-6))errors.add('Wheel load');
    if(steadyRide)clearance=Math.min(clearance,z.rideFront,z.rideRear);
    if(mapped){
      if(!(z.aeroFront>=0&&z.aeroRear>=0))errors.add('Aero clearance');
      if(!(z.downF>=0&&z.downF<=z.down&&z.aeroDrag>=0))errors.add('Aero load');
      if(transient){
        mapPeak=Math.max(mapPeak,z.mapError);
        mapSquared+=z.mapError*z.mapError;
      }
    }
    if(transient){
      const f=c.front/100;
      clearance=Math.min(clearance,c.rideF-z.heave*1000+z.pitch*c.wheelbase*(1-f),
        c.rideR-z.heave*1000-z.pitch*c.wheelbase*f);
      const error=Math.hypot(z.flFx+z.frFx+z.rlFx+z.rrFx-force,
        z.flFy+z.frFy+z.rlFy+z.rrFy-c.mass*z.ay)/(c.mass*9.80665+z.down);
      peakMismatch=Math.max(peakMismatch,error);
      sumSquared+=error*error;
    }
    const prev=samples[(i+samples.length-1)%samples.length];
    const mean=(z.v+next.v)/2,ds=dt*mean;
    const gear=gearAt(c,z.v,prev.gear),motor=power(c,z.v,0,gear);
    const remaining=shiftTime(c,i,gearAtIndex,speed,length,samples.length);
    const cap=capacity(c,motor,mean,ds,remaining,z.pickup,z.ersLimit);
    const expected=delivered(motor,cap,force,mean);
    if(!(z.gear===gear&&z.shift===gear-prev.gear&&Math.abs(motor.rpm-z.rpm)<1e-5&&
      motor.rpm*Math.max(1,next.v/z.v)<=12500.001&&Math.abs(cap.cut-z.cut)<1e-6))errors.add('Gear schedule');
    if(!(force<=cap.force+.001&&Math.abs(Math.max(0,force)*mean-950*(z.iceKW+.94*z.dc))<.1))errors.add('Power balance');
    if(!(z.pickup>=0&&z.pickup<=1&&z.throttle>=0&&z.throttle<=z.pickup+1e-6&&
      Math.abs(z.throttle-expected.throttle)<1e-6&&z.brakeInput>=0&&z.brakeInput<=c.brakeUse/100+1e-6&&
      Math.abs(z.brakeInput*z.brake-Math.max(0,-force))<.001&&!(z.throttle*z.brakeInput)))errors.add('Pedal limits');
    if(!(z.dc>=0&&z.dc<=cap.dc+1e-6&&z.ersLimit>=0&&Math.abs(z.dc-expected.dc)<1e-6))errors.add('Electric power');
    if(!(Math.abs(z.fuelRate-expected.fuelRate)<1e-8&&Math.abs(z.fuel-fuel)<1e-6&&
      Math.abs(z.torque-expected.torque)<1e-5))errors.add('Fuel or torque');
    allocated+=z.ersLimit*ds/1000;
    energy+=z.dc*dt/1000;
    fuel+=z.fuelRate*dt;
  }
  if(!(Math.abs(lap.fuel-fuel)<1e-6&&Math.abs(lap.energy-energy)<1e-6&&allocated<=c.energy+1e-6&&lap.seconds>0&&Number.isFinite(lap.seconds)&&lap.energy>=0&&lap.energy<=c.energy+1e-6))errors.add('Time or energy');
  if(!(fuel<=fuelLoad))errors.add('Fuel load');
  if(!(wheelLock<=30))errors.add('Wheel angle');
  if(!(lock<=lockDegrees))errors.add('Steering lock');
  if(!(rate<=rateDegrees))errors.add('Steering rate');
  if(lap.peakDemand!==undefined&&!(lap.peakDemand<=100))errors.add('Tire grip');
  const rms=Math.sqrt(sumSquared/samples.length);
  if((steadyRide||transient)&&!(clearance>=0))errors.add('Ride height');
  if(transient&&!(rms<=.01&&peakMismatch<=.10))errors.add('Tire force tracking');
  const mapRms=Math.sqrt(mapSquared/samples.length);
  if(mapped&&transient&&!(mapPeak<=5&&mapRms<=.5))errors.add('Aero convergence');
  lap.checks={lock,rate,peakBar,wheelLock,peakTaper,peakTorque,errors:[...errors]};
  if(mapped&&transient)Object.assign(lap.checks,{mapPeak,mapRms});
  if(steadyRide||transient)lap.checks.clearance=clearance;
  if(transient)Object.assign(lap.checks,{rms,peakMismatch});
  lap.valid=!errors.size;
  return lap;
}
