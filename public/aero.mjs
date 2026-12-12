// Dimensionless floor efficiency. Columns are front and rows rear axle
// clearance, 0..100 mm at 20 mm spacing. Illustrative, not wind-tunnel data.
const floorGrid=[
  [.38,.56,.60,.59,.55,.51],
  [.56,.96,1.00,.94,.86,.77],
  [.63,1.11,1.09,1.00,.91,.81],
  [.60,1.06,1.10,1.04,.95,.85],
  [.54,.92,1.01,1.02,.96,.86],
  [.46,.79,.89,.94,.91,.84]
];
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
export function floorFactor(front,rear){
  const u=cap(front*.05,0,5),v=cap(rear*.05,0,5);
  const i=Math.min(4,Math.floor(u)),j=Math.min(4,Math.floor(v));
  const a=floorGrid[j],b=floorGrid[j+1],x=u-i,y=v-j;
  return (1-y)*(a[i]+x*(a[i+1]-a[i]))+y*(b[i]+x*(b[i+1]-b[i]));
}
export function aeroMap(c){
  const f=c.balance*.01;
  const angle=c.wing,excess=Math.max(0,angle-22);
  const wing=.105*(angle-.055*excess*excess);
  const wingDrag=.070/c.wingEfficiency;
  const profile=.00015*angle*angle+.0011*excess*excess;
  const shift=c.floorShift;
  function areas(front,rear,yaw,roll){
    const yaw2=(cap(yaw,-8,8)/5)**2;
    const roll2=Math.min(9,(roll*180/Math.PI)**2);
    const factor=floorFactor(front-shift,rear-shift);
    const floorArea=c.floor*factor*(1-c.yawLoss*.01*yaw2)*(1-.009*roll2);
    const wingArea=wing*(1-.012*yaw2);
    const cl=floorArea+wingArea;
    const rake=rear-front-10;
    const balance=cap(f+.00075*rake-.00027*(front-35)-.004*yaw2,.29,.59);
    const extra=wingDrag*wingArea*wingArea+.012*floorArea*floorArea;
    const flow=.012*yaw2+.002*roll2;
    const cd=c.drag+c.cooling+profile+extra+flow;
    return {cl,cd,balance,front,rear,yaw,wingArea,floorArea,induced:extra,profile,flow};
  }
  const yawFor=k=>cap(Math.atan(k*c.wheelbase/2000)*180/Math.PI,-8,8);
  function steady(q,k,transfer,roll){
    // Estimate running clearances from incremental spring compression.
    let total=q*(c.floor+wing),share=f;
    let front=c.rideF-(total*share-transfer)/(2*c.springF);
    let rear=c.rideR-(total*(1-share)+transfer)/(2*c.springR);
    const yaw=yawFor(k);
    const first=areas(front,rear,yaw,roll);
    total=q*first.cl;share=first.balance;
    front=.5*(front+c.rideF-(total*share-transfer)/(2*c.springF));
    rear=.5*(rear+c.rideR-(total*(1-share)+transfer)/(2*c.springR));
    return areas(front,rear,yaw,roll);
  }
  function moving(k,heave,pitch,roll){
    const front=c.rideF-heave*1000+pitch*c.wheelbase*(1-c.front/100);
    const rear=c.rideR-heave*1000-pitch*c.wheelbase*c.front/100;
    return areas(front,rear,yawFor(k),roll);
  }
  return {areas,steady,moving};
}
