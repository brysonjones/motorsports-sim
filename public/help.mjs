// Keep descriptions tied to the quantities in physics.mjs, including its simplifications.
export const explanations={
  mass:'Total mass during the lap. A heavier car needs more force to accelerate at the same rate.',
  front:'Percentage of the car’s weight on the front axle at rest. Increasing it puts more cornering demand on the front tires.',
  wheelbase:'Distance between the front and rear axles. A longer wheelbase reduces front-to-rear load transfer under braking and acceleration.',
  cg:'Height of the center of gravity above the road. A higher center of gravity increases load transfer as the car changes speed.',
  track:'Distance between the left and right wheel centers. A wider track reduces the load transferred to the outside tires in a turn.',
  springF:'Force needed to compress the suspension at a front wheel by 1 mm. A higher rate resists pitch and shifts more roll stiffness forward.',
  springR:'Force needed to compress the suspension at a rear wheel by 1 mm. A higher rate resists pitch and shifts more roll stiffness rearward.',
  barF:'How strongly the front anti-roll bar resists body roll. Stiffening it shifts more cornering load onto the outside front tire.',
  barR:'How strongly the rear anti-roll bar resists body roll. Stiffening it shifts more cornering load onto the outside rear tire.',
  efficiency:'Share of fuel energy converted into engine output. Higher efficiency delivers more power at the same fuel flow.',
  boost:'Maximum electric power the motor can add at once. A higher cap can improve acceleration if enough energy and grip are available.',
  energy:'Electrical energy available for one lap. A larger budget allows more assistance on straights and gentle bends, up to the power cap.',
  gearing:'Speed at maximum engine rpm in eighth gear. Raising it makes all eight gears taller and lowers rpm at a given speed in each gear.',
  wing:'Wing angle. More angle adds downforce for cornering but also increases drag on the straights.',
  balance:'Percentage of total downforce carried by the front axle. Increasing it shifts grip toward the front at speed.',
  floor:'Effective area that sets downforce before the wing contribution. Increasing it adds tire load at speed without a drag penalty in this model.',
  drag:'Effective drag area before the wing contribution. A larger value increases air resistance, especially at high speed.',
  grip:'Baseline grip between the tires and road. Higher values allow harder acceleration, braking and cornering.',
  sensitivity:'How quickly grip per unit of load falls as a tire carries more weight. Higher values penalize uneven tire loading more.',
  bias:'Percentage of braking force sent to the front axle. Too much in either direction makes one axle run out of grip early.'
};

// Each pair describes the selected solver, even when every control in a panel is inactive.
export function coverage(system,level){
  switch(system){
    case 'Chassis':
      if(level===0)return ['Total mass and the forces needed to follow the track.','Axle loads, steering and weight transfer.'];
      if(level===1)return ['Front and rear loads, steering and weight transfer under braking and acceleration.','Left-to-right load transfer and chassis flex.'];
      return ['Four wheel loads, steering and weight transfer in turns and under braking or acceleration.','Chassis flex and the time it takes the car to change direction.'];
    case 'Suspension':
      if(level<2)return [level===0?'The car acts as a single mass.':'Load shifts between the two axles as speed changes.','Springs, anti-roll bars and body motion. Switch to Full car to include them.'];
      return ['Wheel rates affect pitch. Together with anti-roll bars, they set body roll and the split of cornering loads.','Damper response, bumps and suspension travel limits.'];
    case 'Engine':
      return ['Eight gears, fuel flow limits and electric boost from a one-lap energy budget.','Energy recovery, shift delays and engine temperatures.'];
    case 'Aero':
      if(level<3)return ['Base drag increases with the square of speed.','Wing drag, downforce and aero balance. Switch to Full car + aero to include them.'];
      return ['Speed and wing angle set drag and downforce. Aero balance splits downforce between axles.','Active wings, wind and changes in airflow with ride height.'];
    case 'Tires & brakes':
      if(level===0)return ['Acceleration, braking and cornering share one grip limit.','Individual tire loads, brake bias, temperature and wear.'];
      return [level===1?'Grip varies with axle load. Brake bias splits braking force between axles.':'Grip varies with each tire’s load. Turning leaves less grip for braking or acceleration.',
        level===1?'Left-to-right load differences, tire wear and heat.':'Tire wear, temperature changes and brake fade.'];
  }
}
