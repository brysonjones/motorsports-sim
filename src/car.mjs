import {ribbon} from './ribbon.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const P=(...p)=>new T.Vector3(...p);
const tau=Math.PI*2;
const group=(parent,x=0,y=0,z=0)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
};
function mesh(parent,geo,mat,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m;
}
function box(g,m,x,y,z,w,h,d,tilt=0){
  const b=mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);b.rotation.z=tilt;return b;
}
function oval(g,m,x,y,z,a,b,c){
  const o=mesh(g,new T.SphereGeometry(1,28,18),m,x,y,z);o.scale.set(a,b,c);return o;
}
function tube(g,m,a,b,r,r2=r){
  const d=P(...b).sub(P(...a)),mid=P(...a).lerp(P(...b),.5);
  const o=mesh(g,new T.CylinderGeometry(r2,r,d.length(),12),m,...mid.toArray());
  o.quaternion.setFromUnitVectors(P(0,1,0),d.normalize());
}
function rail(g,m,points,r){
  const path=new T.CatmullRomCurve3(points.map(p=>P(...p)));
  mesh(g,new T.TubeGeometry(path,40,r,8,false),m);
}
// Cross sections are [longitudinal, bottom, top, half-width, lateral center].
function loft(g,m,sections,exponent=.65){
  const xyz=[],ix=[],n=32;
  const power=a=>Math.sign(a)*Math.pow(Math.abs(a),exponent);
  sections.forEach(([x,lo,hi,w,z=0],j)=>{
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      xyz.push(x,(hi+lo)/2+(hi-lo)/2*power(Math.sin(a)),z+w*power(Math.cos(a)));
      const u=j*n+i,v=j*n+(i+1)%n;
      if(j)ix.push(u-n,u,v,v,v-n,u-n);
    }
  });
  const last=(sections.length-1)*n;
  for(let i=1;i<n-1;i++)ix.push(0,i,i+1,last,last+i+1,last+i);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(ix);geo.computeVertexNormals();
  mesh(g,geo,m);
}
// Batch rigid parts of each assembly. Wheel spindles and sprung mass move independently.
function batch(g){
  const mats=new Map();
  for(const obj of [...g.children]){
    if(!obj.isMesh)continue;
    obj.updateMatrix();
    const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry;
    geo.deleteAttribute('uv');geo.applyMatrix4(obj.matrix);
    if(!mats.has(obj.material))mats.set(obj.material,[]);
    mats.get(obj.material).push(geo);
    obj.geometry.dispose();g.remove(obj);
  }
  for(const [mat,geos] of mats){
    mesh(g,mergeGeometries(geos),mat);
    geos.forEach(a=>a.dispose());
  }
}
function rubber(g,m,w){
  const edge=w/2;
  const profile=[[.221,-edge],[.29,-edge],[.326,-edge+.003],[.346,-edge+.012],
    [.355,-edge+.026],[.357,0],[.355,edge-.026],[.346,edge-.012],[.326,edge-.003],
    [.29,edge],[.221,edge],[.221,-edge]].map(([r,y])=>new T.Vector2(r,y));
  mesh(g,new T.LatheGeometry(profile,56),m.tire).rotation.x=Math.PI/2;
  tube(g,m.dark,[0,0,-edge+.01],[0,0,edge-.01],.226);
  for(const s of [-1,1]){
    const z=s*edge;
    for(const [r,d,mat] of [[.222,.011,m.metal],[.265,.004,m.orange],[.315,.0025,m.white],[.18,.006,m.carbon]]){
      mesh(g,new T.TorusGeometry(r,d,6,52),mat,0,0,z);
    }
    tube(g,m.metal,[0,0,z-s*.015],[0,0,z+s*.011],.065);
    tube(g,m.orange,[0,0,z],[0,0,z+s*.022],.038);
    for(let i=0;i<10;i++){
      const a=i*tau/10;
      box(g,m.slate,.13*Math.cos(a),.13*Math.sin(a),z,.156,.023,.014,a+.09);
    }
    for(let i=0;i<3;i++){
      const a=i*tau/3;
      mesh(g,new T.TorusGeometry(.292,.008,5,10,.39),m.white,0,0,z+s*.003).rotation.z=a;
    }
  }
  batch(g);
}
function build(scene,c,m,shadow){
  const root=group(scene),body=group(root),wheels=[];
  const F=-c.wheelbase/2000,R=-F,t=c.track/2000;
  // Flat floor, diffuser and monocoque
  loft(body,m.carbon,[[F+.4,.064,.09,.32],[-.92,.054,.095,.74],[.73,.054,.095,.77],[1.18,.06,.14,.58],[R+.27,.21,.245,.48]],.22);
  loft(body,m.blue,[[F-.88,.17,.24,.067],[F-.75,.168,.27,.102],[F-.32,.23,.355,.125],
    [F,.266,.417,.155],[-1.14,.224,.53,.216],[-.71,.119,.619,.286],[-.25,.106,.627,.333],
    [.15,.106,.623,.342],[.77,.1,.504,.315],[R,.19,.433,.17],[R+.25,.22,.36,.128]]);
  loft(body,m.orange,[[F-.892,.19,.237,.06],[F-.76,.243,.277,.07],[F-.32,.332,.362,.078],
    [F,.39,.426,.083],[-1.14,.511,.539,.09],[-.73,.601,.623,.098],[-.58,.613,.631,.10]],.52);
  // Cockpit, driver, visor, halo and intake
  oval(body,m.dark,-.23,.6,0,.414,.092,.245);
  oval(body,m.orange,-.123,.714,0,.155,.166,.144);
  oval(body,m.dark,-.167,.742,0,.144,.068,.139);
  oval(body,m.white,-.095,.844,0,.077,.047,.078);
  rail(body,m.carbon,[[.123,.587,-.26],[.01,.818,-.244],[-.343,.863,-.214],[-.532,.861,0],[-.343,.863,.214],[.01,.818,.244],[.123,.587,.26]],.028);
  tube(body,m.carbon,[-.606,.591,0],[-.532,.861,0],.03,.021);
  loft(body,m.blue,[[.048,.51,.768,.178],[.14,.48,.964,.182],[.33,.415,.952,.173],[.65,.341,.79,.15],
    [1.14,.32,.587,.133],[R,.32,.438,.08]]);
  loft(body,m.white,[[.108,.86,.964,.141],[.18,.853,1.003,.145],[.46,.767,.895,.115],[.89,.618,.679,.05],[1.26,.543,.555,.022]]);
  oval(body,m.dark,.104,.911,0,.036,.068,.119);
  loft(body,m.orange,[[.31,.83,.941,.014],[.94,.611,.77,.014],[1.38,.49,.56,.014],[1.49,.47,.486,.014]]);
  tube(body,m.metal,[R-.02,.441,0],[R+.29,.476,0],.057);
  tube(body,m.dark,[R+.29,.476,0],[R+.3,.477,0],.05);
  for(const s of [-1,1]){
    // Sculpted sidepods, inlet shadows, mirrors and floor edges
    loft(body,m.blue,[[-.69,.358,.49,.139,.484*s],[-.575,.254,.534,.213,.491*s],[-.345,.17,.544,.238,.494*s],
      [.02,.14,.509,.246,.477*s],[.383,.12,.444,.207,.46*s],[.779,.113,.335,.165,.389*s],
      [1.25,.139,.269,.11,.268*s],[R-.115,.187,.26,.07,.16*s]]);
    oval(body,m.dark,-.69,.424,s*.496,.025,.06,.129);
    rail(body,m.orange,[[-.701,.486,.36*s],[-.58,.507,.66*s],[-.296,.485,.705*s],
      [.093,.43,.697*s],[.526,.338,.601*s],[1.04,.225,.453*s]],.026);
    for(let i=0;i<7;i++)box(body,m.dark,.065+i*.05,.505-i*.009,.442*s,.021,.01,.214,-.19);
    tube(body,m.carbon,[-.535,.553,.205*s],[-.549,.682,.59*s],.01);
    oval(body,m.orange,-.55,.691,.612*s,.051,.041,.106);
    box(body,m.orange,.023,.101,.745*s,1.54,.021,.021);
    for(let i=0;i<3;i++)box(body,m.carbon,R+.06,.155,(.177+i*.13)*s,.44,.108,.012,.21);
    // Contrasting hash mark on each sidepod
    for(let i=0;i<3;i++){
      const panel=box(body,m.white,-.29+i*.106,.329,s*(.734-i*.005),.059,.146,.015,-.38);
      panel.rotation.y=s*.052;
    }
    for(const front of [true,false]){
      const x=front?F:R,z=s*t;
      const pivot=group(root,x,.357,z),spin=group(pivot);
      rubber(spin,m,front?.28:.37);
      wheels.push({pivot,spin,front,id:(front?'f':'r')+(s>0?'l':'r')});
      for(const height of [.228,.425]){
        for(const end of [-1,1]){
          tube(body,m.carbon,[x+.327*end,height+.018,s*.143],[x,height,z-s*.092],.016);
        }
      }
      tube(body,m.slate,[x+.105,.484,.13*s],[x-.069,.214,z-s*.094],.017);
      tube(body,m.carbon,[x-.17,.312,.11*s],[x-.121,.324,z-s*.12],.012);
    }
    // Wing end plates and uprights
    box(body,m.blue,F-.616,.17,.893*s,.498,.18,.021,.09);
    box(body,m.orange,F-.657,.259,.893*s,.403,.02,.023,.09);
    box(body,m.blue,R+.271,.736,.518*s,.397,.304,.024,.026);
    box(body,m.orange,R+.269,.87,.521*s,.416,.055,.028,.026);
    tube(body,m.carbon,[R+.049,.338,s*.119],[R+.287,.761,s*.119],.024);
    tube(body,m.carbon,[F-.693,.193,.082*s],[F-.704,.115,s*.156],.021);
  }
  for(let j=0;j<3;j++){
    const angle=.08+j*.087+c.wing*.003;
    box(body,[m.carbon,m.blue,m.orange][j],F-.812+j*.147,.103+j*.043,0,.177,.024,1.804,angle);
    box(body,[m.blue,m.blue,m.orange][j],R+.124+j*.137,.74+j*.059,0,.153,.039,1.045,c.wing*Math.PI/180);
  }
  box(body,m.carbon,R+.218,.479,0,.205,.033,.976,.18);
  batch(body);
  const shade=(x,z,w,d,opacity)=>{
    const plane=mesh(root,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity,depthWrite:false}),x,0,z);
    plane.rotation.x=-Math.PI/2;
  };
  shade(-.09,0,5.9,2.31,.46);
  for(const {pivot} of wheels)shade(pivot.position.x,pivot.position.z,1.05,.66,.65);
  return {root,body,wheels};
}
export function createCar(element,route){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)throw Error('WebGL2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.1,60);
  scene.add(new T.HemisphereLight(0xf9fdff,0x8492a2,1.75));
  for(const [x,y,z,intensity] of [[-5,9,4,2.4],[6,4,-4,2.7]]){
    const l=new T.DirectionalLight(0xfff9eb,intensity);
    l.position.set(x,y,z);scene.add(l);
  }
  const paint=(color,metalness=.15,roughness=.36)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
  const mats={blue:paint(0x1146a5,.3),orange:paint(0xff5608),white:paint(0xe6f7ff),
    tire:paint(0x191c24,.03,.72),dark:paint(0x090e17),carbon:paint(0x202839,.36),
    slate:paint(0x434e5d,.63),metal:paint(0xa4acb4,.74)};
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const ctx=tile.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#081427');grad.addColorStop(.5,'#09192bb0');grad.addColorStop(1,'#09192b00');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const shadow=new T.CanvasTexture(tile);
  let track,chase=false,distance=0;
  let model,config,key,drag,az=-.63,el=.36,zoom=1;
  function rebuild(c){
    config=c;
    const next=[c.wheelbase,c.track,c.wing].join();
    if(key===next)return;
    if(model){
      scene.remove(model.root);
      model.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.material.map)o.material.dispose()}});
    }
    model=build(scene,c,mats,shadow);key=next;
  }
  function draw(){
    const w=element.clientWidth,h=element.clientHeight;
    if(!w||!h||!model)return;
    const aspect=w/h;
    if(chase){renderer.render(scene,track.follow(distance,aspect));return}
    const sx=5.2*Math.abs(Math.cos(az))+1.99*Math.abs(Math.sin(az));
    const sy=1.05*Math.cos(el)+Math.sin(el)*(5.2*Math.abs(Math.sin(az))+2*Math.abs(Math.cos(az)));
    const half=.53*Math.max(sy,sx/aspect)/zoom;
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
    camera.updateProjectionMatrix();
    camera.position.set(-.17+12*Math.sin(az)*Math.cos(el),.46+12*Math.sin(el),12*Math.cos(az)*Math.cos(el));
    camera.lookAt(-.17,.46,0);
    renderer.render(scene,camera);
  }
  function resize(){
    if(!element.clientWidth)return;
    renderer.setSize(element.clientWidth,element.clientHeight,false);draw();
  }
  element.append(canvas);
  new ResizeObserver(resize).observe(element);
  canvas.onpointerdown=e=>{
    if(chase)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,el];
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    az=drag[2]-(e.clientX-drag[0])*.009;
    el=Math.max(.025,Math.min(1.56,drag[3]+(e.clientY-drag[1])*.009));
    draw();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  function view(mode){
    chase=mode==='chase';
    if(chase && !track)track=ribbon(scene,route);
    track?.active(chase);
    canvas.style.cursor=chase?'default':'grab';
    if(chase){draw();return}
    [az,el,zoom]=({side:[0,.09,1],top:[0,1.56,1],orbit:[-.63,.36,1],front:[-1.57,.16,1]})[mode];
    draw();
  }
  function frame(c,s,read,travel){
    rebuild(c);
    distance=s;
    const dynamic=Number.isFinite(read('heave'));
    for(const {pivot,spin,front,id} of model.wheels){
      pivot.position.y=.357-(dynamic?read(id+'Wheel'):0);
      if(front)pivot.rotation.y=-read('steer');
      spin.rotation.z=travel/.357;
    }
    model.body.rotation.x=read('roll');
    model.body.rotation.z=-read('pitch');
    model.body.position.y=dynamic?-read('heave')+read('pitch')*config.wheelbase/1000*(.5-config.front/100)
      :-read('down')/(2000*(config.springF+config.springR));
    draw();
  }
  return {frame,view,resize};
}
