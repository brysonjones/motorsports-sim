// Keep descriptions tied to the quantities in physics.mjs, including its simplifications.
export const explanations={
  mass:'Includes 4 kg of fuel held constant for lap dynamics. The qualifying mass check subtracts that fuel before checking either axle.',
  front:'Percentage of the car’s weight on the front axle at rest. Increasing it puts more cornering demand on the front tires.',
  wheelbase:'Distance between the front and rear axles. A longer wheelbase reduces front-to-rear load transfer under braking and acceleration.',
  cg:'Height of the center of gravity above the road. A higher center of gravity increases load transfer as the car changes speed.',
  track:'Distance between front wheel centers. A wider front axle changes steering geometry and reduces lateral load transfer at a given roll moment.',
  rearTrack:'Distance between rear wheel centers. Increasing it reduces rear load transfer for a given roll moment and changes rear roll stiffness.',
  springF:'Force needed to compress the suspension at a front wheel by 1 mm. A higher rate resists pitch and shifts more roll stiffness forward.',
  springR:'Force needed to compress the suspension at a rear wheel by 1 mm. A higher rate resists pitch and shifts more roll stiffness rearward.',
  barF:'How strongly the front anti-roll bar resists body roll. Stiffening it shifts more cornering load onto the outside front tire.',
  barR:'How strongly the rear anti-roll bar resists body roll. Stiffening it shifts more cornering load onto the outside rear tire.',
  damperF:'Resistance to front suspension compression. A higher value slows front travel and changes how quickly tire loads build under braking.',
  damperR:'Resistance to rear suspension compression. More damping slows rear squat on power and changes how the rear tires load up.',
  rebound:'Multiplies compression damping when a wheel extends. Higher values slow the return from compression at both axles.',
  bump:'Compression from static ride height before the progressive bump stop adds extra spring force. A smaller gap engages it sooner.',
  unsprung:'Mass at each wheel that moves separately from the body. Increasing it reduces the sprung share of the same total mass.',
  radial:'Vertical tire stiffness. A stiffer tire deflects less under load and changes the frequency of wheel motion.',
  cornering:'Lateral force per radian of small slip angle at 2 kN vertical load. More stiffness means less slip angle for the same cornering force.',
  longitudinal:'Drive or braking force per unit of slip ratio at 2 kN vertical load. Higher stiffness reduces the slip needed to transmit force.',
  relax:'Distance for lateral slip to reach about 63% of a step change. Longer distances delay the tire response when turning in.',
  camberF:'Front wheel tilt from vertical. Negative angles lean the tops inward. The grip estimate depends on angle and cornering load.',
  camberR:'Rear wheel tilt from vertical. Negative angles lean the tops inward. Tuning it changes the rear grip estimate in corners.',
  toeF:'Front wheel direction per side. Positive points the leading edges inward. Toe changes tire scrub and the front grip estimate.',
  toeR:'Rear wheel direction per side. Positive is toe-in. More toe can cost straight-line speed through tire scrub.',
  rideF:'Front floor height at rest. Changes ground clearance, center of gravity and the effective floor downforce in aero models.',
  rideR:'Rear floor height at rest. Relative to front height it sets static rake. It also changes the center of gravity and floor performance.',
  shiftRPM:'Target engine speed for an upshift. Higher values hold a lower gear longer. Downshifts use a lower threshold to prevent hunting.',
  pickupMs:'Time to ramp back to full throttle after a braking zone in the preview lap. Shorter ramps demand more rear grip on exit.',
  brakeUse:'Maximum share of available braking grip to use. A lower limit moves braking earlier and leaves more tire capacity in reserve.',
  exitBias:'Weights electric energy by speed. Positive values favor slower exits, zero spreads it evenly per meter and negative values favor high speeds.',
  torquePeak:'Engine speed at the top of the torque curve before fuel limits. Moving it up trades low-speed pull for high-speed output.',
  shiftMs:'Duration of the combustion torque dip during each upshift. Electric drive can still assist within the deployment budget.',
  efficiency:'Peak share of fuel energy converted into engine output. Higher efficiency delivers more power at the same fuel flow.',
  boost:'Maximum electric power the motor can add at once. A higher cap can improve acceleration if enough energy and grip are available.',
  energy:'Electrical energy available for one lap. A larger budget allows more assistance on straights and gentle bends, up to the power cap.',
  gearing:'Speed at maximum engine rpm in eighth gear. Raising it makes all eight gears taller and lowers rpm at a given speed in each gear.',
  wing:'Wing angle trades straight-line drag for cornering load. In the map model, extra angle eventually reduces downforce.',
  mapped:'Choose fixed force areas or a map that responds to ride heights, roll and estimated flow yaw. This choice applies across all circuits.',
  wingEfficiency:'Relative wing efficiency. A higher value reduces induced drag at a given wing load. It does not change the wing load itself.',
  floorShift:'Moves the floor response along both height axes. A positive value moves its best operating range to higher clearances.',
  yawLoss:'Percentage of floor load lost at 5° of estimated flow yaw. The loss scales with yaw squared and is symmetric in left and right turns.',
  cooling:'Extra drag area from cooling openings. Adds drag at speed. Temperatures and cooling capacity are outside the model.',
  balance:'Nominal front share of downforce. The map shifts this share as the car pitches, changes ride height or turns.',
  floor:'Reference floor downforce area. In map mode, floor load varies with both axle heights and adds induced drag.',
  drag:'Effective drag area before the wing contribution. A larger value increases air resistance, especially at high speed.',
  grip:'Baseline grip between the tires and road. Higher values allow harder acceleration, braking and cornering.',
  sensitivity:'How quickly grip per unit of load falls as a tire carries more weight. Higher values penalize uneven tire loading more.',
  bias:'Percentage of braking force sent to the front axle. Too much in either direction makes one axle run out of grip early.'
};

// Each pair describes the selected solver, even when every control in a panel is inactive.
export function coverage(system,level,mapped=false){
  switch(system){
    case 'Chassis':
      if(level===4)return ['Body heave, pitch and roll evolve over time. The wheels move independently in the vertical direction.','Chassis flex, free yaw and driver steering corrections.'];
      if(level===0)return ['Total mass and the forces needed to follow the track.','Axle loads, steering and weight transfer.'];
      if(level===1)return ['Front and rear loads, steering and weight transfer under braking and acceleration.','Left-to-right load transfer and chassis flex.'];
      return ['Four wheel loads, steering and weight transfer in turns and under braking or acceleration.','Chassis flex and the time it takes the car to change direction.'];
    case 'Suspension':
      if(level===4)return ['Springs, anti-roll bars, travel-sensitive damping, bump stops and four unsprung masses.','Road bumps, linkage geometry, damper heating and hard travel limits.'];
      if(level<2)return [level===0?'The car acts as a single mass.':'Load shifts between the two axles as speed changes.','Springs, anti-roll bars and body motion. Switch to Full car to include them.'];
      return ['Wheel rates affect pitch. Together with anti-roll bars, they set body roll and the split of cornering loads.','Damper response, bumps and suspension travel limits.'];
    case 'Alignment':
      if(level<2)return ['Standard grip and mass settings.','Camber, toe and ride height. Switch to Full car or higher to include them.'];
      return ['Static wheel angles, ride height, toe drag and an approximate grip response to cornering load.','Measured camber curves, bump steer and suspension linkage motion.'];
    case 'Engine':
      return ['RPM and load maps, fuel use, shift cuts, throttle pickup, braking points and one-lap ERS allocation with a power taper.','Regeneration, turbo lag, temperatures, fuel mass change or a calibrated team engine map.'];
    case 'Aero':
      if(level<3)return ['Base drag increases with the square of speed.','Wing drag, downforce and aero balance. Switch to Full car + aero to include them.'];
      if(mapped)return [level===4?'Simulated ride heights, roll and estimated flow yaw change floor load, drag and aero balance.':'Spring compression, roll and estimated flow yaw change floor load, drag and aero balance.',
        'Measured aero data, wake, crosswind, active wings, side force and unsteady flow.'];
      return ['Speed and wing angle set drag and downforce. Aero balance splits downforce between axles.','Active wings, wind and changes in airflow with ride height.'];
    case 'Tires & brakes':
      if(level===4)return ['Vertical tire compliance, load-sensitive combined slip, force buildup over distance and two hydraulic brake circuits.','Wheel spin dynamics, tire wear, temperatures, dynamic camber and brake fade.'];
      if(level===0)return ['Acceleration, braking and cornering share one grip limit.','Individual tire loads, brake bias, temperature and wear.'];
      return [level===1?'Grip varies with axle load. Brake bias splits braking force between axles.':'Grip varies with each tire’s load. Turning leaves less grip for braking or acceleration.',
        level===1?'Left-to-right load differences, tire wear and heat.':'Tire wear, temperature changes and brake fade.'];
  }
}
