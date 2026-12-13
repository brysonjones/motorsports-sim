import {wheelHeading,rimWidths} from '../public/design.mjs';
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
// Inverted cambered section swept across the span. Each station controls
// half-span position, sweep, rise and chord scale at that point.
function foil(g,m,x,y,chord,angle,stations){
  const span=[...stations.slice(1).reverse().map(([z,...rest])=>[-z,...rest]),...stations];
  const xyz=[],ix=[],n=24;
  span.forEach(([z,sweep,rise,scale],j)=>{
    for(let i=0;i<n;i++){
      const a=tau*i/n,u=.5-.5*Math.cos(a);
      const dx=(u-.5)*chord*scale;
      const dy=(.036*Math.sin(a)*(1-.65*u)-.055*u*(1-u))*chord;
      xyz.push(sweep+dx*Math.cos(angle)-dy*Math.sin(angle),
        rise+dx*Math.sin(angle)+dy*Math.cos(angle),z);
      const p=j*n+i,q=j*n+(i+1)%n;
      if(j)ix.push(p-n,p,q,q,q-n,p-n);
    }
  });
  const last=(span.length-1)*n;
  for(let i=1;i<n-1;i++)ix.push(0,i+1,i,last,last+i,last+i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(ix);geo.computeVertexNormals();
  return mesh(g,geo,m,x,y);
}
function plate(g,m,x,z,outline){
  const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,v)));
  const geo=new T.ExtrudeGeometry(shape,{depth:.012,bevelThickness:.004,bevelSize:.004,bevelSegments:2});
  return mesh(g,geo,m,x,0,z-.006);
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
  // Narrow shoulder bands make the plane of the rolling tire legible.
  for(const s of [-1,1]){
    const band=mesh(g,new T.TorusGeometry(.354,.0038,6,56),m.slate,0,0,s*(edge-.035));
    band.scale.z=1.8;
  }
  tube(g,m.dark,[0,0,-edge+.035],[0,0,edge-.035],.226);
  for(const s of [-1,1]){
    const z=s*(edge+.002);
    for(const [r,d,mat] of [[.222,.009,m.slate],[.214,.003,m.metal],[.26,.005,m.orange],[.312,.003,m.white]]){
      mesh(g,new T.TorusGeometry(r,d,6,56),mat,0,0,z);
    }
    tube(g,m.slate,[0,0,z-s*.037],[0,0,z-s*.027],.172);
    tube(g,m.dark,[0,0,z-s*.028],[0,0,z-s*.025],.122);
    tube(g,m.metal,[0,0,z-s*.026],[0,0,z+s*.004],.068,.054);
    tube(g,m.orange,[0,0,z],[0,0,z+s*.015],.04);
    tube(g,m.dark,[0,0,z+s*.014],[0,0,z+s*.016],.022);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      for(const sign of [-1,1]){
        const b=a+sign*.1;
        box(g,m.carbon,.135*Math.cos(b),.135*Math.sin(b),z-s*.01,.174,.017,.022,a+sign*.16);
      }
    }
    for(let i=0;i<2;i++){
      const a=i*Math.PI;
      mesh(g,new T.TorusGeometry(.286,.009,6,16,.84),m.white,0,0,z+s*.002).rotation.z=a;
      for(let j=0;j<3;j++)box(g,m.orange,.285*Math.cos(a+1+j*.09),.285*Math.sin(a+1+j*.09),
        z+s*.002,.032,.012,.006,a+.7+j*.09);
    }
  }
  batch(g);
}
// Unbatched inspection geometry. Local X is longitudinal, Y is height,
// Z is lateral. All dimensions are metres relative to the axle planes.
export function bodywork(body,c,m){
  const F=-c.wheelbase/2000,R=-F;
  const front=[[0,0,0,1],[.1,.012,.004,1],[.4,.103,.035,1],[.665,.178,.055,1]];
  const rear=[[0,0,0,1],[.15,0,0,1],[.555,0,0,1]];
  const incidence=c.wing*Math.PI/180;
  // Locate each flap about its leading edge to keep its gap as it rotates.
  for(const [name,axle,span,profiles] of [
    ['front',F,front,[[-1.175,.103,.174,.072],[-1.01,.129,.128,.107],[-.891,.157,.114,.12+incidence*.24]]],
    ['rear',R,rear,[[.185,.797,.181,.035],[.376,.804,.103,.083],[.489,.813,.112,incidence]]]
  ]){
    profiles.forEach(([x,h,chord,a],j)=>{
      foil(body,[m.blue,m.carbon,m.orange][j],axle+x+chord/2*Math.cos(a),
        h+chord/2*Math.sin(a),chord,a,span).name=name+' profile';
    });
  }
  for(const s of [-1,1]){
    const fp=(mat,y,outline)=>{plate(body,mat,F,y*s,outline).name='front plate'};
    const rp=(mat,y,outline)=>{plate(body,mat,R,y*s,outline).name='rear plate'};
    fp(m.blue,.663,[[-1.016,.103],[-1.009,.186],[-.942,.237],[-.789,.295],[-.565,.285],[-.515,.112]]);
    fp(m.orange,.668,[[-1.009,.187],[-.942,.242],[-.789,.302],[-.565,.29],[-.583,.27],[-.787,.279],[-.936,.223]]);
    fp(m.carbon,.66,[[-1.016,.094],[-1.016,.111],[-.515,.12],[-.52,.099]]);
    rp(m.blue,.555,[[.171,.693],[.174,.811],[.224,.865],[.636,.865],[.636,.716],[.388,.665],[.263,.665]]);
    rp(m.orange,.559,[[.179,.814],[.224,.867],[.636,.867],[.636,.848],[.228,.849]]);
    for(let i=0;i<3;i++)box(body,m.white,R+.34+i*.049,.772,.566*s,.027,.079,.004,-.4).name='rear plate';
    rail(body,m.carbon,[[R+.082,.32,s*.083],[R+.156,.513,s*.083],[R+.242,.704,s*.083],[R+.252,.798,s*.083]],.016);
    tube(body,m.carbon,[F-.825,.213,.059*s],[F-.93,.139,.094*s],.018);
    box(body,m.light,R+.637,.784,.555*s,.006,.115,.015).name='wing light';
    box(body,m.light,-.581,.692,.687*s,.045,.016,.022).name='mirror light';
  }
  // Final drive centered on XR. Open, 2 mm wall tailpipe with a 100 mm bore.
  const wall=new T.LatheGeometry([[.05,-.03],[.052,-.03],[.052,.395],[.05,.395],[.05,-.03]]
    .map(([r,x])=>new T.Vector2(r,x)),48);
  const pipe=mesh(body,wall,m.metal,R,.457,0);
  pipe.rotation.z=-Math.PI/2;pipe.name='exhaust';
  box(body,m.carbon,R+.31,.383,0,.026,.055,.046);
  loft(body,m.carbon,[[R+.19,.25,.364,.104],[R+.54,.244,.37,.082],[R+.75,.25,.367,.072]],.26);
  box(body,m.light,R+.756,.30,0,.012,.065,.12).name='central light';
}
function build(scene,c,m,shadow){
  const root=group(scene),body=group(root),wheels=[];
  const F=-c.wheelbase/2000,R=-F;
  // Flat floor, diffuser and monocoque
  loft(body,m.carbon,[[F+.4,.064,.09,.32],[-.92,.054,.095,.74],[.73,.054,.095,.77],[1.18,.06,.14,.58],[R+.27,.21,.245,.48]],.22);
  loft(body,m.blue,[[F-.88,.17,.24,.067],[F-.75,.168,.27,.102],[F-.32,.23,.355,.125],
    [F,.266,.417,.155],[-1.14,.224,.53,.216],[-.71,.119,.619,.286],[-.25,.106,.627,.333],
    [.15,.106,.623,.342],[.77,.1,.504,.315],[R,.19,.433,.17],[R+.25,.22,.36,.128]]);
  loft(body,m.orange,[[F-.882,.19,.237,.06],[F-.76,.243,.277,.07],[F-.32,.332,.362,.078],
    [F,.39,.426,.083],[-1.14,.511,.539,.09],[-.73,.601,.623,.098],[-.58,.613,.631,.10]],.52);
  // Cockpit, driver, visor, halo and intake
  oval(body,m.dark,-.23,.592,0,.414,.083,.245);
  oval(body,m.orange,-.123,.714,0,.155,.166,.144);
  oval(body,m.dark,-.167,.746,0,.144,.063,.139);
  oval(body,m.white,-.127,.805,0,.14,.08,.129);
  oval(body,m.blue,-.118,.818,0,.115,.071,.06);
  rail(body,m.blue,[[.123,.536,-.26],[.01,.811,-.244],[-.343,.856,-.214],[-.532,.854,0],[-.343,.856,.214],[.01,.811,.244],[.123,.536,.26]],.033);
  rail(body,m.carbon,[[.123,.536,-.26],[.01,.818,-.244],[-.343,.863,-.214],[-.532,.861,0],[-.343,.863,.214],[.01,.818,.244],[.123,.536,.26]],.028);
  tube(body,m.carbon,[-.606,.591,0],[-.532,.861,0],.03,.021);
  loft(body,m.blue,[[.048,.51,.768,.178],[.14,.48,.964,.182],[.33,.415,.952,.173],[.65,.341,.79,.15],
    [1.14,.32,.587,.133],[R,.32,.438,.08]]);
  loft(body,m.white,[[.072,.844,.982,.135],[.16,.828,1.004,.151],[.35,.76,.985,.14],[.67,.652,.839,.11],
    [1.14,.502,.641,.075],[R,.407,.45,.04]]);
  loft(body,m.dark,[[.066,.857,.969,.12],[.078,.857,.969,.12]],.76);
  tube(body,m.white,[.06,.856,0],[.06,.968,0],.007);
  loft(body,m.orange,[[.31,.924,.986,.009],[.53,.82,.967,.009],[1.04,.628,.826,.009],
    [1.34,.534,.746,.009],[1.49,.468,.49,.009]],.26);
  bodywork(body,c,m);
  for(const s of [-1,1]){
    // Sculpted sidepods, inlet shadows, mirrors and floor edges
    loft(body,m.blue,[[-.69,.34,.498,.161,.498*s],[-.575,.306,.534,.213,.491*s],[-.345,.242,.544,.238,.494*s],
      [.02,.14,.509,.246,.477*s],[.383,.12,.444,.207,.46*s],[.779,.113,.335,.165,.389*s],
      [1.25,.139,.269,.11,.268*s],[R-.115,.187,.26,.07,.16*s]]);
    loft(body,m.dark,[[-.695,.355,.486,.146,.498*s],[-.681,.355,.486,.146,.498*s]],.48);
    loft(body,m.orange,[[-.735,.461,.485,.14,.497*s],[-.69,.449,.51,.165,.499*s],[-.56,.43,.529,.161,.525*s],
      [-.33,.421,.501,.07,.658*s],[.02,.377,.461,.061,.661*s],[.383,.306,.39,.058,.613*s],
      [.779,.256,.303,.055,.49*s],[1.18,.208,.229,.028,.363*s]],.5);
    for(let i=0;i<7;i++)box(body,m.dark,.049+i*.052,.505-i*.0096,.442*s,.024,.009,.172-i*.008,-.18);
    tube(body,m.carbon,[-.535,.553,.205*s],[-.549,.682,.59*s],.01);
    loft(body,m.orange,[[-.603,.683,.705,.082,.612*s],[-.57,.655,.726,.106,.612*s],[-.497,.655,.726,.106,.612*s]],.56);
    loft(body,m.metal,[[-.498,.663,.718,.097,.612*s],[-.494,.663,.718,.097,.612*s]],.56);
    box(body,m.orange,.023,.101,.745*s,1.54,.021,.021);
    for(let i=0;i<3;i++)box(body,m.carbon,R+.06,.155,(.177+i*.13)*s,.44,.108,.012,.21);
    // Contrasting hash mark on each sidepod
    for(let i=0;i<3;i++){
      const panel=box(body,m.white,-.29+i*.106,.353-i*.013,s*(.73-i*.003),.052,.12,.018,-.38);
      panel.rotation.y=s*.052;
    }
    for(const front of [true,false]){
      const x=front?F:R,z=s*(front?c.track:c.rearTrack)/2000;
      const pivot=group(root,x,.357,z),spin=group(pivot);
      rubber(spin,m,rimWidths[front?0:1]/1000);
      wheels.push({pivot,spin,front,id:(front?'f':'r')+(s>0?'l':'r')});
      // Inboard pickups follow the tapered nose and gearbox profiles.
      for(const upper of [true,false]){
        const h=upper?.425:.228;
        const mounts=front?
          [[x-.26,upper?.332:.248],[x+.328,upper?.423:.271]]:
          [[x-.321,upper?.418:.224],[x+.183,upper?.361:.243]];
        for(const [mx,my] of mounts)tube(body,m.carbon,[mx,my,s*.075],[x,h,z-s*.092],.016);
      }
      tube(body,m.slate,[x+(front?.165:-.163),.414,.08*s],[x-.069,.214,z-s*.094],.017);
      tube(body,m.carbon,[x-.17,.312,.08*s],[x-.121,.324,z-s*.12],.012);
    }
  }
  batch(body);
  const shade=(x,z,w,d,opacity)=>{
    const plane=mesh(root,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity,depthWrite:false}),x,0,z);
    plane.rotation.x=-Math.PI/2;
  };
  shade(-.09,0,5.9,2.41,.51);
  shade(-.035,0,3.82,1.86,.56);
  shade(F-.625,0,.85,2.39,.4);
  for(const {pivot} of wheels)shade(pivot.position.x,pivot.position.z,.86,.63,.85);
  return {root,body,wheels};
}
export function createCar(element,route){
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context)throw Error('WebGL2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.1,60);
  scene.add(new T.HemisphereLight(0xf9fdff,0x8492a2,1.55));
  for(const [x,y,z,intensity,color] of [[-5,9,4,2.6,0xfff9eb],[6,4,-4,2.8,0xdaedff],[2,1,6,.78,0xe4f0ff]]){
    const l=new T.DirectionalLight(color,intensity);
    l.position.set(x,y,z);scene.add(l);
  }
  const paint=(color,metalness=.15,roughness=.36)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
  const mats={light:new T.MeshBasicMaterial({color:0x391611}),blue:paint(0x1044ae,.32,.29),orange:paint(0xff5608,.2,.3),white:paint(0xe6f7ff),
    tire:paint(0x161920,.03,.65),dark:paint(0x060a14,.12,.26),carbon:paint(0x192234,.36),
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
    const next=[c.wheelbase,c.track,c.rearTrack,c.wing].join();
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
    const pose=read('pose'),gain=pose.gain;
    mats.light.color.setHex(pose.braking?0xff1910:0x391611);
    const dynamic=Number.isFinite(read('heave'));
    for(const {pivot,spin,front,id} of model.wheels){
      pivot.position.y=.357-(dynamic?read(id+'Wheel'):0);
      const side=pivot.position.z>0?1:-1;
      const toe=front?pose.toeF:pose.toeR,camber=front?pose.camberF:pose.camberR;
      pivot.rotation.order='YXZ';
      // This mesh faces -X, with +Z to the driver's left.
      pivot.rotation.y=-wheelHeading(config,read('steer'),-side,front,toe,gain);
      pivot.rotation.x=side*camber*Math.PI/180;
      spin.rotation.z=travel/.357;
    }
    model.body.rotation.x=gain*read('roll');
    model.body.rotation.z=(pose.rear-pose.front)/config.wheelbase-(gain-1)*read('pitch');
    model.body.position.y=((pose.front+pose.rear)/2-54+(gain-1)*(pose.average-pose.heave))/1000;
    draw();
  }
  return {frame,view,resize};
}
