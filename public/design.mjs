// 2027 qualifying model, standard conditions. Fixed assumptions, not measured hardware.
export const fuelLoad=4, tireSet=46, minimum=726+tireSet;
export const rimWidths=[334,420.3],rimLimits=[603,525];
export function rimOrigins(c){
  // Inboard plane of centered rims at the configured camber and toe (mm).
  return [c.track,c.rearTrack].map((t,j)=>{
    const rad=Math.PI/180;
    return (t-rimWidths[j]*Math.cos((j?c.camberR:c.camberF)*rad)*Math.cos((j?c.toeR:c.toeF)*rad))/2;
  });
}
// Ideal steering knuckles with vertical axes. Positive steer is toward +lateral.
// Convert a virtual bicycle angle into angles at the individual road wheels.
export function steerAt(c,angle,side){
  return Math.atan2(Math.sin(angle),Math.cos(angle)-side*c.track/(2*c.wheelbase)*Math.sin(angle));
}
// Positive heading is right, side is -1 on the driver's left, +1 on the right.
// Toe-in points the two leading edges toward the vehicle centerline.
export function wheelHeading(c,angle,side,front,toe,gain=1){
  return (front?gain*steerAt(c,angle,side):0)-side*toe*Math.PI/180;
}
// The point mass has no steering state. Use the path radius only for its pose.
export function displaySteer(c,level,z){
  return level===0?Math.atan(c.wheelbase*.001*z.ay/(z.v*z.v)):z.steer;
}
export function screen(c){
  const issues=[],dry=c.mass-fuelLoad;
  if(!(dry>=minimum))issues.push('Minimum mass');
  if(!(dry*c.front/100>=minimum*.44 && dry*(1-c.front/100)>=minimum*.54))issues.push('Axle mass');
  if(!(c.wheelbase>0&&c.wheelbase<=3400))issues.push('Wheelbase');
  if(!(c.energy>=0&&c.energy<=4.5&&c.boost>=0&&c.boost<=300))issues.push('ERS envelope');
  if(rimOrigins(c).some((y,j)=>!(y>0&&y<=rimLimits[j])))issues.push('Rim position');
  if(!(c.damperF>0&&c.damperR>0&&c.rebound>=.1&&c.rebound<=10))issues.push('Damper response');
  if(!(c.wing>=4&&c.wing<=32))issues.push('Wing range');
  return issues;
}

// Opposed caliper pairs on two independent circuits. One and the same
// pressure command per axle. Total piston area counts both sides of a disc.
const torqueAtBar=(diameter,radius)=>6*Math.PI*(diameter/2)**2*1e5*.46*radius;
export const frontNmBar=torqueAtBar(.036,.14),rearNmBar=torqueAtBar(.033,.12);
export const rollingRadius=.357;
export function hydraulicLimit(bias){
  return 2*150/rollingRadius*Math.min(frontNmBar/bias,rearNmBar/(1-bias));
}
