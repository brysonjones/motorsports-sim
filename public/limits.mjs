// Equivalent single-track road-wheel angle, not steering wheel rotation.
// Illustrative high-lock package and actuator envelope, shared across circuits.
export const lockDegrees=23,rateDegrees=90;
export function checkLap(lap,c){
  const errors=new Set(),samples=lap.samples;
  const deg=180/Math.PI,L=c.wheelbase/1000;
  const geometric=z=>Math.atan(L*z.ay/(z.v*z.v));
  let lock=0,rate=0,clearance=Infinity,peakMismatch=0,sumSquared=0;
  const transient=lap.peakDemand!==undefined;
  let mapPeak=0,mapSquared=0;
  const mapped=samples[0]?.aeroFront!==undefined;
  for(let i=0;i<samples.length;i++){
    const z=samples[i],next=samples[(i+1)%samples.length];
    const dt=lap.time[i+1]-lap.time[i];
    const angle=geometric(z);
    lock=Math.max(lock,Math.abs(angle)*deg,Math.abs(z.steer)*deg);
    rate=Math.max(rate,Math.abs(geometric(next)-angle)*deg/dt,Math.abs(next.steer-z.steer)*deg/dt);
    const force=z.drag+c.mass*z.ax;
    if(!(dt>0&&z.v>0&&Number.isFinite(force+z.v+z.ay+z.steer)))errors.add('Invalid motion');
    if(!(z.lateral>=-.001&&force<=z.drive+.001&&-force<=z.brake+.001))errors.add('Force envelope');
    if(!(Math.min(z.fl,z.fr,z.rl,z.rr)>=-1e-6))errors.add('Wheel load');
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
    const available=950*(Math.min(3150,168+.284*z.rpm)*c.efficiency/360+.94*z.dc);
    if(!(force*z.v<=available+.1))errors.add('Power balance');
    if(!(z.dc>=0&&z.dc<=c.boost+1e-6))errors.add('Electric power');
  }
  if(!(lap.seconds>0&&Number.isFinite(lap.seconds)&&lap.energy>=0&&lap.energy<=c.energy+1e-6))errors.add('Time or energy');
  if(!(lock<=lockDegrees))errors.add('Steering lock');
  if(!(rate<=rateDegrees))errors.add('Steering rate');
  if(lap.peakDemand!==undefined&&!(lap.peakDemand<=100))errors.add('Tire grip');
  const rms=Math.sqrt(sumSquared/samples.length);
  if(transient&&!(clearance>=0))errors.add('Ride height');
  if(transient&&!(rms<=.01&&peakMismatch<=.10))errors.add('Tire force tracking');
  const mapRms=Math.sqrt(mapSquared/samples.length);
  if(mapped&&transient&&!(mapPeak<=5&&mapRms<=.5))errors.add('Aero convergence');
  lap.checks={lock,rate,errors:[...errors]};
  if(mapped&&transient)Object.assign(lap.checks,{mapPeak,mapRms});
  if(transient)Object.assign(lap.checks,{clearance,rms,peakMismatch});
  lap.valid=!errors.size;
  return lap;
}
