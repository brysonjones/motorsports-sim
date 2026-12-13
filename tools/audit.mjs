// Reconstruct motion from XY positions, times and forces without calling the
// lap planner, its curvature function or its feasibility checks.
export function audit(t,r,c,level){
  const n=t.n,m=c.mass,errors=new Set();
  const x=t.X.map((x,i)=>x+t.normals[i][0]*r.offset[i]);
  const y=t.Y.map((y,i)=>y+t.normals[i][1]*r.offset[i]);
  let fuel=0,allocated=0;
  let distance=0,energy=0,minRadius=Infinity,maxLatError=0,minMargin=Infinity;
  const require=(ok,key)=>{if(!ok)errors.add(key)};
  let lastShift=-Infinity;
  for(let i=0;i<n;i++)if(r.samples[i].shift>0)lastShift=r.time[i]-r.seconds;
  for(let i=0;i<n;i++){
    const a=(i+n-1)%n,b=(i+1)%n,z=r.samples[i],next=r.samples[b];
    const dt=r.time[i+1]-r.time[i];
    const ax=x[i]-x[a],ay=y[i]-y[a],bx=x[b]-x[i],by=y[b]-y[i];
    const ds=Math.hypot(bx,by),chord=Math.hypot(ax+bx,ay+by);
    const k=2*(ax*by-ay*bx)/(Math.hypot(ax,ay)*ds*chord);
    minRadius=Math.min(minRadius,1/Math.abs(k));
    maxLatError=Math.max(maxLatError,Math.abs(z.ay-z.v*z.v*k)/9.80665);
    require(Object.values(z).every(Number.isFinite)&&z.v>0&&dt>0,'nonfinite or reversed motion');
    require(Math.abs((z.v+next.v)*dt/2-ds)<1e-6,'distance vs time');
    require(Math.abs(next.v**2-z.v**2-2*z.ax*ds)<1e-5,'kinetic energy');
    require(Math.abs(z.travel-distance)<1e-5,'station distance');
    require(z.v*3.6<=c.gearing+1e-6&&z.gear>=1&&z.gear<=8,'gearing');
    const force=m*z.ax+z.drag;
    if(level){
      const torque=Math.max(0,-force)*.357/2;
      const front=z.frontBar*1e5*6*Math.PI*.018**2*.46*.14;
      const rear=z.rearBar*1e5*6*Math.PI*.0165**2*.46*.12;
      require(Math.max(z.frontBar,z.rearBar)<=150.0001&&Math.abs(front-torque*c.bias/100)<.001&&
        Math.abs(rear-torque*(1-c.bias/100))<.001,'hydraulic circuits');
    }
    if(z.dc>100.000001&&z.v*3.6>=210&&next.gear===z.gear&&m*next.ax+next.drag>=0){
      require(z.dc-next.dc<=50*dt+1e-6,'high-speed ERS reduction');
    }
    require(z.dc*.97*30000<=500*Math.PI*z.rpm+1e-6,'electric torque');
    const fuelKW=Math.min(3150,168+.284*z.rpm)/3.6;
    const rpm=3.6*z.v*12500/(c.gearing*[.32,.41,.51,.61,.715,.815,.91,1][z.gear-1]);
    require(Math.abs(rpm-z.rpm)<1e-5&&Math.max(1,next.v/z.v)*rpm<=12500.001,'rpm');
    if(z.gear>r.samples[a].gear)lastShift=r.time[i];
    const cut=.6*Math.max(0,Math.min(1,(lastShift+c.shiftMs/1000-r.time[i])/dt));
    require(Math.abs(z.cut-cut)<1e-6,'shift interruption');
    require(z.iceKW>=0&&z.iceKW<=fuelKW*c.efficiency/100*(1-cut)+1e-6&&
      Math.abs(z.torque*z.rpm*Math.PI/30000-z.iceKW)<1e-6,'shaft output');
    require(Math.abs(Math.max(0,force)*ds-950*(z.iceKW+z.dc*.94)*dt)<.01,'power balance');
    require(z.throttle>=0&&z.throttle<=z.pickup+1e-6&&z.pickup<=1&&z.brakeInput>=0&&
      z.brakeInput<=c.brakeUse/100+1e-6&&z.throttle*z.brakeInput===0,'pedals');
    require(z.dc>=0&&z.dc<=c.boost+1e-6&&z.dc*dt<=z.ersLimit*ds+1e-6,'ERS power');
    require(z.fuelRate*43000<=fuelKW+1e-6&&z.iceKW<=z.fuelRate*43000*c.efficiency/100+1e-6,'fuel flow');
    fuel+=z.fuelRate*dt;
    allocated+=z.ersLimit*ds/1000;
    energy+=z.dc*dt/1000;
    distance+=ds;
    const normal=m*9.80665+z.down;
    if(c.mapped&&level>=3){
      require(Math.abs(z.down-z.floorLoad-z.wingLoad)<1e-6,'floor and wing sum');
      require(Math.abs(z.downF-z.aeroBalance*z.down/100)<1e-6,'front share');
      require(Math.abs(z.aeroDrag-z.bodyDrag-z.coolingDrag-z.profileDrag-z.inducedDrag-z.flowDrag)<1e-6,'drag sum');
      require(z.down>=0&&z.aeroDrag>=0&&z.downF>=0&&z.downF<=z.down,'aero signs');
    }
    if(level<4)require(Math.abs(z.fl+z.fr+z.rl+z.rr-normal)<1e-5,'vertical balance');
    else for(const id of ['fl','fr','rl','rr']){
      const load=z[id],scale=id[0]==='f'?z.frontScale:z.rearScale;
      const cap=load*c.grip*scale*(Math.max(load,200)/2000)**(-c.sensitivity);
      require(load>=0&&Math.hypot(z[id+'Fx']/1.06,z[id+'Fy'])<=cap+.001,'combined tire force');
    }
    require(r.offset[i]>=1.55-t.left[i]-1e-6&&r.offset[i]<=t.right[i]-1.55+1e-6,'center clearance');
    // Project the nose, wheel and rear-light envelope onto nearby reference segments. Only
    // search locally so crossing the bridge cannot change the active branch.
    const ux=(ax+bx)/chord,uy=(ay+by)/chord;
    for(const h of [-c.wheelbase/2000-1.18,0,c.wheelbase/2000+.77])for(const side of [-1,1]){
      const px=x[i]+h*ux-side*uy,py=y[i]+h*uy+side*ux;
      let near=Infinity,margin=-Infinity;
      const radius=Math.ceil(6/t.ds)+1;
      for(let j=i-radius;j<=i+radius;j++){
        const p=(j+n)%n,q=(p+1)%n;
        const ex=t.X[q]-t.X[p],ey=t.Y[q]-t.Y[p],dx=px-t.X[p],dy=py-t.Y[p];
        const u=Math.max(0,Math.min(1,(dx*ex+dy*ey)/(ex*ex+ey*ey)));
        const d=Math.hypot(dx-u*ex,dy-u*ey);
        if(d>=near)continue;
        near=d;
        const widths=ex*dy-ey*dx>0?t.right:t.left;
        margin=widths[p]*(1-u)+widths[q]*u-d;
      }
      minMargin=Math.min(minMargin,margin);
    }
  }
  require(minMargin>=0,'body outside corridor');
  require(maxLatError<.05,'lateral acceleration vs three-point circle');
  require(Math.abs(distance-r.travel)<1e-5,'total distance');
  require(Math.abs(fuel-r.fuel)<1e-6&&allocated<=c.energy+1e-6,'fuel or allocation');
  require(energy<=c.energy+1e-6&&Math.abs(energy-r.energy)<1e-6,'energy budget');
  return {minRadius,maxLatError,minMargin,errors:[...errors]};
}
