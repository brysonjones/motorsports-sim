// Positive lateral offset points to the driver's right in the map frame.
export const clearance=1.55; // half of 2 m vehicle envelope plus 0.55 m reserve
export function sample(a,x){
  const i=Math.floor(x),j=((i%a.length)+a.length)%a.length;
  return a[j]+(a[(j+1)%a.length]-a[j])*(x-i);
}
export function prepare(track,csv,profile){
  const raw=csv?csv.trim().split(/\r?\n/).slice(1).map(s=>s.split(',').map(Number)):null;
  const {n,X,Y}=track;
  // Circular least-squares alignment against the map offsets the CSV start by 47 rows.
  function width(column){
    if(!raw&&!profile)return new Array(n).fill(6);
    const p=raw?raw.map(row=>row[column]):profile.map(row=>row[column-2]);
    return Array.from({length:n},(_,i)=>{
      const u=(i+(track.startIndex||0))*p.length/n+(raw?47:0);
      return (sample(p,u-1)+2*sample(p,u)+sample(p,u+1))/4;
    });
  }
  track.assumedWidth=!raw&&!profile;
  track.right=width(2);track.left=width(3);
  track.normals=X.map((x,i)=>{
    const a=(i+n-1)%n,b=(i+1)%n,dx=X[b]-X[a],dy=Y[b]-Y[a];
    const d=Math.hypot(dx,dy);
    return [-dy/d,dx/d];
  });
  track.offset=new Float64Array(n);
  // Fixed electrical deployment zones prevent a change of line from unlocking boost.
  track.zones=track.curvature.map(k=>Math.abs(k)<.004);
  const paths=[];
  for(const cost of [-.012,-.006,-.003,0,.005]){
    const lateral=fit(track,cost);
    paths.push(trajectory(track,lateral));
    if(cost===0){
      for(const delay of [-.35,.35]){
        paths.push(trajectory(track,lateral.map((_,i)=>sample(lateral,i-delay))));
      }
    }
  }
  return paths;
}

// Projected accelerated gradient on discrete bending energy and path length.
// Optimize in Cartesian coordinates along the normal at each reference station.
function fit(t,penalty){
  const {n,X,Y,normals}=t;
  const blank=()=>new Float64Array(n);
  const prev=blank(),d=blank(),x=blank(),y=blank(),ddx=blank(),ddy=blank();
  // Keep length weighting and smoothing scale comparable under refinement.
  const resolution=n/720,weight=2+penalty/(resolution*resolution);
  for(let step=0;step<520*resolution*resolution;step++){
    for(let i=0;i<n;i++){
      x[i]=X[i]+d[i]*normals[i][0];
      y[i]=Y[i]+d[i]*normals[i][1];
    }
    for(let i=0;i<n;i++){
      const a=(i+n-1)%n,b=(i+1)%n;
      ddx[i]=x[a]+x[b]-2*x[i];ddy[i]=y[a]+y[b]-2*y[i];
    }
    for(let i=0;i<n;i++){
      const a=(i+n-1)%n,b=(i+1)%n;
      const gx=ddx[a]+ddx[b]-weight*ddx[i];
      const gy=ddy[a]+ddy[b]-weight*ddy[i];
      const next=bounded(t,i,d[i]-.058*(gx*normals[i][0]+gy*normals[i][1]));
      d[i]=next+step/(step+3)*(next-prev[i]);
      prev[i]=next;
    }
  }
  return prev;
}
const bounded=(t,i,d)=>Math.max(clearance-t.left[i],Math.min(t.right[i]-clearance,d));
export function trajectory(t,lateral){
  const {n,X,Y,normals,ds}=t;
  const offset=lateral.map((v,i)=>bounded(t,i,v));
  const x=X.map((v,i)=>v+normals[i][0]*offset[i]);
  const y=Y.map((v,i)=>v+normals[i][1]*offset[i]);
  const steps=new Float64Array(n),angles=new Float64Array(n),curvature=new Float64Array(n);
  for(let i=0;i<n;i++){
    const j=(i+1)%n,dx=x[j]-x[i],dy=y[j]-y[i];
    steps[i]=Math.hypot(dx,dy);
    angles[i]=Math.atan2(dy,dx);
  }
  for(let i=0;i<n;i++){
    const a=(i+n-1)%n,turn=angles[i]-angles[a];
    curvature[i]=2*Math.atan2(Math.sin(turn),Math.cos(turn))/(steps[i]+steps[a]);
  }
  return {offset,steps,curvature,zones:t.zones,ds,n,length:t.length};
}
export function selectPath(t,solve,refine){
  const options=[t,...t.paths];
  const laps=options.map(solve);
  // Infeasible traces can be inspected but never outrank feasible laps.
  const compare=(a,b)=>Number(!a.valid)-Number(!b.valid)||a.seconds-b.seconds;
  const fastest=(a,b)=>compare(a,b)<=0?a:b;
  let best=laps.reduce(fastest);
  // Blend independently fast sectors over ~130 m around low-curvature joins.
  // Always re-solve the complete blended lap so braking can propagate across joins.
  // Hold blend windows fixed to the geometry when the clock origin changes.
  const station=i=>(i+t.n-(t.startIndex||0))%t.n;
  const cuts=t.name&&t.slug!=='suzuka'?[0,...Array.from({length:8},(_,j)=>{
    const middle=Math.round(t.n*(j+1)/9);
    let at=middle;
    for(let i=middle-18;i<=middle+18;i++)if(Math.abs(t.curvature[station(i)])<Math.abs(t.curvature[station(at)]))at=i;
    return at;
  }),t.n]:[0,775,1470,1950,2430,2860,3460,4090,4880,5807].map(m=>Math.round(m*t.n/5807));
  const d=new Float64Array(t.n),sectors=[];
  for(let j=1;j<cuts.length;j++){
    const a=station(cuts[j-1]),b=station(cuts[j]);
    const duration=r=>r.time[b]-r.time[a]+(b<=a?r.seconds:0);
    const winner=laps.reduce((l,r)=>l.valid!==r.valid?fastest(l,r):duration(l)<duration(r)?l:r);
    sectors.push(winner);
    for(let i=cuts[j-1];i<cuts[j];i++)d[station(i)]=winner.offset[station(i)];
  }
  for(let sector=0;sector<sectors.length;sector++){
    const k=station(cuts[sector]),left=sectors[(sector+sectors.length-1)%sectors.length],right=sectors[sector];
    for(let j=-Math.round(t.n/90);j<=Math.round(t.n/90);j++){
      const i=(k+j+t.n)%t.n,w=.5+.5*Math.sin(Math.PI*j*45/t.n);
      d[i]=left.offset[i]*(1-w)+right.offset[i]*w;
    }
  }
  const blend=trajectory(t,d);
  const blended=solve(blend);
  if(refine){
    // Screen with the aero envelope, then replay the two quickest distinct
    // alternatives and the reference with time-dependent states.
    const pool=options.map((track,i)=>({track,lap:laps[i]})).slice(1);
    pool.push({track:blend,lap:blended});
    pool.sort((a,b)=>compare(a.lap,b.lap));
    const center=refine(t,laps[0]);
    best=center;
    for(const {track,lap} of pool.slice(0,2))best=fastest(best,refine(track,lap));
    best.centerSeconds=center.seconds;
  }else{
    best=fastest(best,blended);
    best.centerSeconds=laps[0].seconds;
  }
  return best;
}
