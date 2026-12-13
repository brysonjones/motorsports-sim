import * as T from 'three';
import {sample} from '../public/lines.mjs';

// Draw only the nearby branch of the map. The bridge has no surveyed height.
// Widths are estimates. Edge paint, grass and fences are illustrative.
export function ribbon(scene,route){
  const {n,X,Y,ds}=route;
  const curve=new T.CatmullRomCurve3(X.map((x,i)=>new T.Vector3(-x,0,-Y[i])),true,'catmullrom');
  const root=new T.Group();scene.add(root);
  const camera=new T.PerspectiveCamera(44,1,.1,165);
  const fog=new T.Fog(0xd6eaf4,24,112);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const segments=84, samples=n*6;
  const lanes=[
    [-6,0,-4.2,0,0x495463],[-4.2,0,4.2,0,0x424d5b],[4.2,0,6,0,0x495463]
  ];
  for(const s of [-1,1]){
    for(const [a,h,b,j,c,d] of [
      [5.8,.007,6,.007,0xfffaeb],[6,0,6.81,.025,0xe55037,0xf7f1df],
      [6.81,0,7.24,.01,0x249c90],[7.24,0,16,0,0x82a978,0x81a778],
      [9.5,0,9.5,.54,0xdee4e7,0xdce3e7],[9.5,.54,9.5,.68,0x7286a0],
      [9.5,.68,9.5,.81,0xfcf6df],[9.5,.81,9.65,.81,0xa8b5ba],
      [9.65,.8,10,2.55,0x9eafbb,0xb5c5cf],[10,2.55,10,2.67,0x344c69],
      [10,2.67,10,2.94,0xff671e,0x153981]
    ])lanes.push([s*a,h,s*b,j,c,d]);
  }
  const geo=new T.BufferGeometry(),count=lanes.length*segments;
  const xyz=new Float32Array(count*12),colors=new Float32Array(count*12),index=[];
  for(let i=0;i<count;i++){const j=i*4;index.push(j,j+1,j+2,j+1,j+2,j+3)}
  geo.setIndex(index);
  geo.setAttribute('position',new T.BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const road=new T.Mesh(geo,mat);road.frustumCulled=false;root.add(road);
  const shade=new T.Color();
  const pts=Array.from({length:samples},(_,i)=>{
    const pos=curve.getPoint(i/samples),dir=curve.getTangent(i/samples);
    return {x:pos.x,z:pos.z,dx:dir.z,dz:-dir.x,
      left:sample(route.left,i/6),right:sample(route.right,i/6)};
  });
  function lateral(a,p){
    const width=a<0?p.right:p.left;
    return Math.abs(a)<=6?a*width/6:Math.sign(a)*(width+Math.abs(a)-6);
  }
  let previous=-1;
  function refresh(start){
    if(previous===start)return;
    previous=start;
    let ptr=0;
    for(let j=0;j<segments;j++){
      const k=(start+j+samples)%samples;
      const p=pts[k],q=pts[(k+1)%samples];
      for(const [a,h,b,t,c,d] of lanes){
        shade.setHex(d && Math.floor(k/(h>2?8:2))%2?d:c);
        for(const point of [p,q]){
          const l=lateral(a,point),r=lateral(b,point);
          xyz[ptr]=point.x+l*point.dx;xyz[ptr+1]=h-.007;xyz[ptr+2]=point.z+l*point.dz;
          xyz[ptr+3]=point.x+r*point.dx;xyz[ptr+4]=t-.007;xyz[ptr+5]=point.z+r*point.dz;
          shade.toArray(colors,ptr);shade.toArray(colors,ptr+3);ptr+=6;
        }
      }
    }
    geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
  }
  let current,path;
  function follow(s,aspect){
    if(current!==route.current){
      current=route.current;
      path=new T.CatmullRomCurve3(X.map((x,i)=>new T.Vector3(
        -x-route.normals[i][0]*current[i],0,-Y[i]-route.normals[i][1]*current[i])),true,'catmullrom');
    }
    const t=(s/(n*ds))%1;
    refresh(Math.floor(t*samples)-9);
    const pos=path.getPoint(t),dir=path.getTangent(t);
    root.rotation.y=Math.atan2(dir.z,dir.x)-Math.PI;
    root.position.copy(pos.applyAxisAngle(new T.Vector3(0,1,0),root.rotation.y)).negate();
    camera.aspect=aspect;camera.updateProjectionMatrix();
    // Keep the front contact patches visible above the rear tires.
    camera.position.set(5.4,3.55,0);camera.lookAt(-.46,.24,0);
    return camera;
  }
  function active(on){
    root.visible=on;
    scene.fog=on?fog:null;
    scene.background=on?fog.color:null;
  }
  return {active,follow};
}
