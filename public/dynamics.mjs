import {aeroMap} from './aero.mjs';
// Seven vertical degrees of freedom, perturbations about the static ride position.
// Positive heave is down. Positive roll compresses the left side. Pitch is nose up.
const g=9.80665;
export const corners=['fl','fr','rl','rr'];
const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
// Passive damper at a 1:1 motion ratio. At fixed nonzero velocity the
// magnitude increases strictly with compression. Gain stays in (0.8,1.2).
export function damping(rate,velocity,compression,rebound){
  return rate*velocity*(velocity>0?1:rebound)*(1+.2*compression/Math.hypot(.04,compression));
}
export function suspension(c){
  const f=c.front/100, L=c.wheelbase/1000, h=(c.cg+(c.rideF+c.rideR-140)/2)/1000, t=c.track/1000,tr=c.rearTrack/1000;
  const unsprung=c.unsprung, sprung=c.mass-4*unsprung;
  const Iroll=sprung*.56**2, Ipitch=sprung*1.32**2;
  const x=[-L*(1-f),-L*(1-f),L*f,L*f], y=[t/2,-t/2,tr/2,-tr/2];
  const pre=x.map((_,j)=>c.mass*g*(j<2?f:1-f)/2);
  const rate=x.map((_,j)=>(j<2?c.springF:c.springR)*1000);
  const damp=x.map((_,j)=>(j<2?c.damperF:c.damperR)*1000);
  const arb=x.map((_,j)=>(j<2?c.barF:c.barR)*1000/(j<2?t*t:tr*tr));
  const geo=y.map((v,j)=>Math.sign(v)*(j<2?.045*f:.075*(1-f))/(j<2?t:tr));
  const kt=c.radial*1000, stop=c.bump/1000;
  const four=()=>new Float64Array(4);
  const wheel=four(),speed=four(),travel=four(),velocity=four(),load=four(),acc=four();
  load.set(pre);
  let z=0,dz=0,roll=0,dr=0,pitch=0,dp=0;
  function step(dt,ax,ay,down,downF=down*c.balance/100){
    let F=down,M=c.mass*ay*(h-.045*f-.075*(1-f)),P=c.mass*ax*h+L*(down*f-downF);
    for(let j=0;j<4;j++){
      travel[j]=z+roll*y[j]+pitch*x[j]-wheel[j];
      velocity[j]=dz+dr*y[j]+dp*x[j]-speed[j];
    }
    for(let j=0;j<4;j++){
      const compression=travel[j];
      const bump=Math.max(0,compression-stop);
      const damper=damping(damp[j],velocity[j],compression,c.rebound);
      const elastic=rate[j]*compression+arb[j]*(compression-travel[j^1])+1.1e7*bump*bump;
      const reaction=elastic+damper;
      // Unilateral contact. Tire spring/damping forces cannot pull the road up.
      load[j]=Math.max(0,pre[j]+kt*wheel[j]+190*speed[j]);
      acc[j]=(reaction+c.mass*ay*geo[j]+pre[j]-load[j])/unsprung;
      F-=reaction;M-=reaction*y[j];P-=reaction*x[j];
    }
    dz+=dt*F/sprung;dr+=dt*M/Iroll;dp+=dt*P/Ipitch;
    z+=dt*dz;roll+=dt*dr;pitch+=dt*dp;
    for(let j=0;j<4;j++){
      speed[j]+=dt*acc[j];
      wheel[j]+=dt*speed[j];
    }
  }
  return {step,load,wheel,travel,velocity,
    get heave(){return z},get roll(){return roll},get pitch(){return pitch}};
}

// Isotropic brush law in scaled shear coordinates. Its slope at zero is 1.
// Integrate d(slip)/ds=(command-slip)/sigma exactly for a ramp in command.
export const brush=q=>1-(1-Math.min(1,Math.max(0,q/3)))**3;
export function relax(state,from,to,meters,sigma){
  if(meters<=0)return state;
  const decay=Math.exp(-meters/sigma);
  return to+(state-from)*decay-(to-from)*(sigma/meters)*(1-decay);
}
function command(q){
  return 3*(1-Math.cbrt(1-Math.min(.999,q)));
}
const capacity=(z,c)=>c.grip*z*Math.pow(Math.max(200,z)/2000,-c.sensitivity);

// Replay body and wheel states at every station. The last few seconds of the
// previous lap establish the initial state for this flying lap.
export function transient(lap,c,record=false,maxStep=.002){
  const {samples:a,time}=lap,n=a.length;
  // Limit the explicit velocity increment on light wheels at high rebound.
  const maxDamping=1200*Math.max(c.damperF,c.damperR)*c.rebound+190;
  maxStep=Math.min(maxStep,1.25*c.unsprung/maxDamping);
  const car=suspension(c),map=c.mapped?aeroMap(c):null;
  const effects={front:new Float64Array(n),rear:new Float64Array(n),loss:new Float64Array(n)};
  if(map)effects.air=[];
  const tires=corners.map(()=>({sx:0,sy:0,cx:0,cy:0,tx:0,ty:0}));
  const f=c.front/100;
  let warm=n-1;
  while(warm>0 && time[n]-time[warm]<4)warm--;
  for(let k=warm-n;k<n;k++){
    const i=(k+n)%n,b=(i+n-1)%n,p=a[b],z=a[i],dt=time[b+1]-time[b];
    if(!(dt>0 && dt<10 && maxStep>=.0001 && maxStep<=.004))throw Error('Invalid suspension time step');
    const steps=Math.ceil(dt/maxStep),dx=(p.v+z.v)*dt/2;
    for(let j=0;j<steps;j++){
      const w=(j+.5)/steps;
      car.step(dt/steps,p.ax+(z.ax-p.ax)*w,p.ay+(z.ay-p.ay)*w,p.down+(z.down-p.down)*w,p.downF+(z.downF-p.downF)*w);
    }
    if(map&&k>=0){
      const air=map.moving(z.ay/(z.v*z.v),car.heave,car.pitch,car.roll);
      effects.air[i]=air;
      if(record)z.mapError=Math.max(Math.abs(z.aeroFront-air.front),Math.abs(z.aeroRear-air.rear));
    }
    const drive=c.mass*z.ax+z.drag;
    const frontX=Math.min(0,drive)*c.bias/100;
    let loss=0,steering=0,peak=0;
    for(let axle=0;axle<2;axle++){
      const start=axle*2;
      const Fx=axle?drive-frontX:frontX, Fy=c.mass*z.ay*(axle?1-f:f);
      const scaleGrip=axle?z.rearScale:z.frontScale;
      const sumCap=Math.max(1,scaleGrip*(capacity(car.load[start],c)+capacity(car.load[start+1],c)));
      peak=Math.max(peak,Math.hypot(Fx/1.06,Fy)/sumCap);
      let staticCap=0,effective=0,slip=0;
      for(let j=start;j<start+2;j++){
        const name=corners[j],state=tires[j],Fz=car.load[j];
        staticCap+=scaleGrip*capacity(z[name],c);
        const maxY=scaleGrip*capacity(Fz,c),maxX=maxY*1.06,fraction=maxY/sumCap;
        const stiffness=Math.pow(Math.max(Fz,100)/2000,.86);
        const Cy=c.cornering*1000*stiffness,Cx=c.longitudinal*1000*stiffness;
        // Invert the brush curve for a target slip, then track that request with lag.
        const rx=Fx*fraction/Math.max(1,maxX),ry=Fy*fraction/Math.max(1,maxY);
        const demand=Math.hypot(rx,ry);
        const u=command(demand)/Math.max(demand,1e-9);
        // Preview the change in equilibrium slip along the prescribed path.
        // Invert the first-order lag approximately, with finite commands.
        const tx=rx*u*maxX/Cx,ty=ry*u*maxY/Cy;
        const ux=tx+(tx-state.tx)*.65*c.relax/dx;
        const uy=ty+(ty-state.ty)*c.relax/dx;
        state.tx=tx;state.ty=ty;
        const request=Math.hypot(Cx*ux/Math.max(1,maxX),Cy*uy/Math.max(1,maxY));
        const cap=Math.min(1,3/Math.max(1e-9,request));
        const cx=ux*cap,cy=uy*cap;
        state.sx=relax(state.sx,state.cx,cx,dx,c.relax*.65);
        state.sy=relax(state.sy,state.cy,cy,dx,c.relax);
        state.cx=cx;state.cy=cy;
        const qx=Cx*state.sx/Math.max(maxX,1),qy=Cy*state.sy/Math.max(maxY,1);
        const q=Math.hypot(qx,qy),use=brush(q);
        const fx=maxX*use*qx/Math.max(q,1e-9),fy=maxY*use*qy/Math.max(q,1e-9);
        const alpha=Math.atan(state.sy);
        loss+=Math.abs(fy*state.sy)+Math.max(0,fx)*Math.abs(state.sx);
        // Reserve grip for tracking error, excluding sustained demand beyond saturation.
        const scale=Math.min(1,.999/Math.max(1e-9,demand));
        const mismatch=Math.hypot(fx/1.06-rx*maxY*scale,fy-ry*maxY*scale);
        effective+=Math.max(0,maxY-mismatch);
        slip+=fraction*alpha;
        peak=Math.max(peak,demand);
        if(record && k>=0){
          z[name]=Fz;
          z[name+'Travel']=car.travel[j]*1000;
          z[name+'Wheel']=car.wheel[j];
          z[name+'Damper']=car.velocity[j];
          z[name+'Alpha']=alpha*180/Math.PI;
          z[name+'Slip']=100*state.sx;
          z[name+'Use']=100*use;
          z[name+'Demand']=100*demand;
          z[name+'Fx']=fx;z[name+'Fy']=fy;
        }
      }
      steering+=axle?-slip:slip;
      if(k>=0)effects[axle?'rear':'front'][i]=.97*limit(effective/Math.max(1,staticCap),.5,1.08);
    }
    if(k>=0){
      if(!Number.isFinite(peak+loss))throw Error('Unstable response');
      effects.loss[i]=loss/(z.v*z.v);
      if(record){
        z.heave=car.heave;z.roll=car.roll;z.pitch=car.pitch;z.slipLoss=loss;
        z.steer=Math.atan(z.ay*c.wheelbase/1000/(z.v*z.v))+steering;
        z.peakDemand=peak*100;
      }
    }
  }
  return effects;
}
