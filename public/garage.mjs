import {displaySteer,wheelHeading} from './design.mjs';
import {enginePanel} from './engine-panel.mjs';
import {aeroPanel} from './aero-panel.mjs';
import {lockDegrees,rateDegrees} from './limits.mjs';
import {seasonPanel} from './calendar-ui.mjs';
import {explanations,coverage} from './help.mjs';
import {systems,tunable,fields,adjustments,bounds,adjusted} from './study.mjs';
import {models,clock,defaults,vehicle} from './physics.mjs';
const $=id=>document.getElementById(id);
function save(name,data,type='application/json'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function garage(route,update,seek,store,calendar) {
  const {book}=store;
  let design=false;
  const showMode=on=>{
    clear();design=on;
    $('editTrack').setAttribute('aria-pressed',!on);
    $('editBase').setAttribute('aria-pressed',on);
    $('restore').textContent=on?'Reset design':'Reset setup';
    update(on?{...book.base}:store.get());
  };
  $('mappedAero').title=explanations.mapped;
  $('basicAero').title='Use fixed aerodynamic areas for this setup and constant front balance.';
  $('editBase').onclick=()=>showMode(true);
  $('editTrack').onclick=()=>showMode(false);
  let config,level,result,system='Chassis',worker,study,preview=false,seed,base;
  let renderer,loading,frame,telemetryKey,last=0,gain=1,average=0;
  $('amplify').onclick=()=>{
    gain=gain===1?2:1;
    $('amplify').textContent='Motion '+gain+'×';
    $('amplify').setAttribute('aria-pressed',gain===2);
    if(frame){renderer?.frame(...frame);showWheels(frame[2])}
  };
  async function showCar(){
    if(loading)return;
    loading=true;
    try{
      const {createCar}=await import('./car.mjs');
      renderer=createCar($('vehicle'),route);
      renderer.resize();
      if(frame)renderer.frame(...frame);
      for(const b of $('angles').children)b.onclick=()=>{
        renderer.view(b.dataset.camera);
        $('wheelAngles').hidden=b.dataset.camera!=='chase';
        if(frame)showWheels(frame[2]);
        for(const btn of $('angles').children)btn.setAttribute('aria-pressed',btn===b);
        if(location.protocol!=='file:'){
          const u=new URL(location.href);
          u.searchParams.set('camera',b.dataset.camera);
          history.replaceState(null,'',u);
        }
      };
      const initial=new URL(location.href).searchParams.get('camera');
      [...$('angles').children].find(btn=>btn.dataset.camera===initial)?.click();
    }catch(error){
      $('vehicle').textContent='The 3D view needs WebGL 2. Lap calculations remain available.';
      $('angles').hidden=true;
    }
  }
  const paramsURL=new URL(location.href).searchParams;
  if(paramsURL.get('model')==='transient')system=paramsURL.get('system')==='tires'?'Tires & brakes':'Suspension';
  const selected=paramsURL.get('system');
  system=selected==='tires'?'Tires & brakes':Object.keys(systems).find(k=>k.toLowerCase()===selected)??system;
  const chart=aeroPanel(),engine=enginePanel(seek);
  let position=0;
  const setAero=mapped=>{
    if(book.base.mapped===mapped)return;
    clear();store.store({...book.base,mapped},true);
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      u.searchParams.set('aero',mapped?'map':'basic');
      history.replaceState(null,'',u);
    }
    update(design?{...book.base}:store.get());
  };
  $('basicAero').onclick=()=>setAero(0);
  $('mappedAero').onclick=()=>setAero(1);
  const wheels=['fl','fr','rl','rr'];
  const cells=wheels.map(id=>{
    const tr=document.createElement('tr');
    tr.innerHTML='<th scope="row">'+id.toUpperCase()+'</th><td></td><td></td><td></td><td></td><td></td>';
    $('cornerData').querySelector('tbody').append(tr);
    return tr.cells;
  });
  const checked=new Set(book.checked??tunable(4));
  const setupKeys=()=>tunable(level).filter(k=>adjustments[k]&&checked.has(k));
  const keys=()=>design?tunable(level).filter(k=>checked.has(k)):setupKeys();
  seasonPanel(calendar,store,()=>({level,keys:setupKeys(),fast:!!route.paths}),()=>showMode(false),save);
  const engineKeys=()=>keys().filter(k=>Object.hasOwn(systems.Engine,k));
  const params=()=>preview?seed:config;
  function view(open){
    $('overlay').hidden=true;$('compareTab').setAttribute('aria-pressed','false');
    document.body.classList.toggle('design',open);
    document.querySelector('.poster').hidden=open;
    $('workbench').hidden=!open;
    $('garage').setAttribute('aria-pressed',open);
    $('circuit').setAttribute('aria-pressed',!open);
    if(location.protocol!=='file:'){
      const u=new URL(location.href);
      if(open)u.searchParams.set('view','garage');else u.searchParams.delete('view');
      history.replaceState(null,'',u);
    }
    window.scrollTo(0,0);
    if(open)showCar();
    if(!open&&design)showMode(false);
    else if(config)update(config,false);
  }
  $('circuit').onclick=()=>view(false);
  $('garage').onclick=()=>view(true);
  view(new URL(location.href).searchParams.get('view')==='garage');
  function clear(){
    if(worker)worker.terminate();
    worker=study=base=null;preview=false;
    $('study').hidden=true;
    $('optimize').textContent='Optimize lap';
  }
  function status(){
    $('status').textContent=keys().length+' search variables';
    $('optimize').disabled=!result||!!worker||!keys().length;
    $('optimizeInputs').disabled=!result||!!worker||!engineKeys().length;
    $('optimizeInputs').textContent=design?'Optimize engine & inputs':'Optimize inputs';
  }
  function edit(key,value,delay=0){
    const c={...config,[key]:adjusted(key,value,design?null:book.base)};
    clear();store.store(c,design);update(c,false,delay);
  }
  let openHelp;
  function dismissHelp(){
    if(!openHelp)return;
    openHelp.tip.hidden=true;
    openHelp.button.setAttribute('aria-expanded','false');
    openHelp=null;
  }
  function addHelp(row,k,label,required,slider){
    const wrapper=document.createElement('span');
    wrapper.className='field-help';
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','About '+label);
    button.setAttribute('aria-expanded','false');
    button.innerHTML='<span aria-hidden="true">?</span>';
    const tip=document.createElement('span');
    tip.id='help-'+k;
    tip.setAttribute('role','tooltip');
    tip.hidden=true;
    tip.textContent=explanations[k];
    if(!design)tip.textContent+=adjustments[k]?' Track range '+bounds(k,book.base).join('–')+' '+fields[k][1]+'.':' Shared across the season. Edit in Base design.';
    if(level<required)tip.textContent+=' Requires '+models[required]+(required<3?' or higher.':'.');
    for(const control of [button,slider,...row.querySelectorAll('input')])
      control.setAttribute('aria-describedby',tip.id);
    wrapper.append(button,tip);
    row.querySelector('label').after(wrapper);
    function reveal(){
      if(openHelp?.button===button)return;
      dismissHelp();
      openHelp={wrapper,button,tip};
      button.setAttribute('aria-expanded','true');
      tip.hidden=false;
      const r=button.getBoundingClientRect();
      const x=r.left+(r.width-tip.offsetWidth)/2;
      tip.style.left=Math.max(10,Math.min(innerWidth-10-tip.offsetWidth,x))+'px';
      tip.style.top=(r.top>=tip.offsetHeight+10?r.top-tip.offsetHeight:r.bottom)+'px';
    }
    wrapper.onpointerenter=e=>{if(e.pointerType==='mouse')reveal()};
    wrapper.onpointerleave=e=>{
      if(e.pointerType==='mouse' && openHelp?.button===button && !button.matches(':focus-visible'))dismissHelp();
    };
    button.onfocus=()=>{if(button.matches(':focus-visible'))reveal()};
    button.onblur=()=>{if(openHelp?.button===button)dismissHelp()};
    let wasOpen=false;
    button.onpointerdown=()=>{wasOpen=openHelp?.button===button};
    button.onclick=e=>{
      if(e.pointerType!=='mouse' && e.detail && wasOpen && openHelp?.button===button)dismissHelp();
      else reveal();
    };
  }
  document.addEventListener('pointerdown',e=>{
    if(!openHelp?.wrapper.contains(e.target))dismissHelp();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismissHelp()});
  window.addEventListener('resize',dismissHelp);
  document.addEventListener('scroll',dismissHelp,{passive:true,capture:true});
  function subsystemView(){
    const active=system==='Aero'&&level>=3;
    $('aeroMode').hidden=!active;
    $('basicAero').setAttribute('aria-pressed',!config.mapped);
    $('mappedAero').setAttribute('aria-pressed',!!config.mapped);
    $('optimizeInputs').hidden=system!=='Engine';
    engine.update(system==='Engine'?result:null,preview?base:null,position);
    $('cornerData').hidden=system==='Engine'||level!==4||(active&&!!config.mapped);
    chart.update(config,active&&!!config.mapped);
  }
  function panel(){
    dismissHelp();
    subsystemView();
    const [included,excluded]=coverage(system,level,config.mapped);
    $('included').textContent=included;
    $('excluded').textContent=excluded;
    for(const b of $('systems').children)b.setAttribute('aria-pressed',b.textContent===system);
    $('fields').replaceChildren();
    const c=config;

    for(const [k,[label,unit,,,step,required,variable]] of Object.entries(systems[system])){
      if(required===4 && level<4)continue;
      if(k==='mapped'||(['floorShift','wingEfficiency','cooling','yawLoss'].includes(k)&&(!c.mapped||level<3)))continue;
      const [min,max]=bounds(k,design?null:book.base);
      const shared=!adjustments[k];
      const available=level>=required&&(design||!shared);

      const row=document.createElement('div');row.className='param'+(available?'':' off');
      const check=variable?'<input type="checkbox" id="free-'+k+'" aria-label="Optimize '+label+'">':'';
      row.innerHTML='<label>'+check+label+'</label><span><input type="number" id="value-'+k+'" aria-label="'+label+' value"> '+unit+'</span>';
      const input=row.querySelector('input[type=number]'),slider=document.createElement('input');
      slider.type='range';slider.id=k==='track'?'track-width':k;slider.setAttribute('aria-label',label);
      for(const control of [input,slider]){
        Object.assign(control,{min,max,step,value:c[k],disabled:!available});
      }
      const paint=()=>slider.style.setProperty('--pos',100*(slider.value-min)/(max-min)+'%');
      paint();
      slider.oninput=()=>{input.value=slider.value;paint();edit(k,slider.valueAsNumber,95)};
      input.onchange=()=>{
        const val=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:params()[k];
        input.value=slider.value=adjusted(k,val,design?null:book.base);paint();edit(k,val);
      };
      if(variable){
        const box=row.querySelector('input');
        box.checked=available && checked.has(k);box.disabled=!available;
        box.onchange=()=>{
          if(box.checked)checked.add(k);else checked.delete(k);
          book.checked=[...checked];store.save();
          const original=config;clear();update(original,false);
        };
      }
      addHelp(row,k,label,required,slider);
      if(!design&&shared){
        const tag=document.createElement('small');tag.className='fixedTag';tag.textContent='Shared';row.lastChild.before(tag);
      }
      $('fields').append(row,slider);
      if(!design&&shared)slider.hidden=true;
      if(design||!shared){
        const limits=document.createElement('div');limits.className='limits';
        limits.textContent=min+' – '+max+' '+unit+(design?'':' · Base '+book.base[k]);$('fields').append(limits);
      }
    }
    $('hint').textContent=system==='Engine'?'The search above varies checked Engine values only. Optimize lap includes all checked subsystems.':design?'Edits change the shared baseline for all 24 circuits. Checked values can vary in a one-lap design study.':'Shared values stay fixed. Checked setup values can vary within the ranges shown.';
    status();
  }
  for(const name of Object.keys(systems)){
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>{
      system=name;
      if(location.protocol!=='file:'){
        const u=new URL(location.href);
        u.searchParams.set('system',name==='Tires & brakes'?'tires':name.toLowerCase());
        history.replaceState(null,'',u);
      }
      panel();
      if(result&&frame)metrics(frame[2]);
    };$('systems').append(b);
  }
  const path=r=>Array.from(r.v,(v,i)=>(i?'L':'M')+(1000*i/route.n).toFixed(2)+' '+(160-v*3.6*.4).toFixed(2)).join('')+'L1000 '+(160-r.v[0]*3.6*.4);
  function prepare(c,l,rebuild){
    if(l===4 && level!==undefined && level!==4 && system==='Chassis')system='Suspension';
    config=c;level=l;result=null;frame=null;
    $('export').disabled=true;
    $('lapChecks').firstElementChild.textContent='Checking lap…';
    $('residual').textContent='';
    if(rebuild)panel();else status();
  }
  function refresh(c,l,r,rebuild=true){
    $('export').disabled=false;
    if(l===4 && level!==undefined && level!==4 && system==='Chassis')system='Suspension';
    config=c;level=l;result=r;
    average=r.samples.reduce((total,z)=>total+(l===4?z.heave*1000:z.down/(2*(c.springF+c.springR))),0)/r.samples.length;
    if(!rebuild)subsystemView();
    const checks=r.checks;
    $('lapChecks').firstElementChild.textContent=r.valid?'Lap checks · Within modeled limits':'Excluded · '+checks.errors.join(', ');
    const report=[
      'Qualifying model only · FIA inspection still required',
      'ERS reduction '+checks.peakTaper.toFixed(1)+' / 50 kW/s above 100 kW where applicable',
      'Peak front wheel '+checks.wheelLock.toFixed(1)+'°',
      'Peak steering '+checks.lock.toFixed(1)+'° / '+lockDegrees+'°',
      'Steering rate '+checks.rate.toFixed(1)+'°/s / '+rateDegrees+'°/s'
    ];
    if(l>0)report.push('Peak brake pressure '+checks.peakBar.toFixed(1)+' / 150 bar');
    if(l>=2&&l<=3)report.push('Minimum axle ride height '+checks.clearance.toFixed(1)+' mm');
    if(l===4)report.push('Peak tire demand '+r.peakDemand.toFixed(1)+'%',
      'Minimum axle ride height '+checks.clearance.toFixed(1)+' mm',
      'Tire force mismatch '+(100*checks.rms).toFixed(2)+'% RMS · '+(100*checks.peakMismatch).toFixed(2)+'% peak');
    if(checks.mapPeak!==undefined)report.push('Aero height mismatch '+checks.mapRms.toFixed(2)+' mm RMS · '+checks.mapPeak.toFixed(2)+' mm peak');
    $('residual').textContent=report.join(' · ');
    $('lineMode').textContent=route.paths?'Optimized line':'Centerline';
    if(rebuild)panel();else status();
    const s=path(r);
    $('line').setAttribute('d',s);
    $('line').style.stroke=preview?'var(--accent)':'currentColor';
    $('area').setAttribute('d',s+'V160H0Z');
    $('compare').setAttribute('d',preview?path(base):'');
    $('traceKey').textContent=preview?'Best / dashed baseline':'Current setup';
    telemetryKey=null;
  }
  function metrics(read){
    const z=key=>Math.round(read(key));
    const g=key=>(read(key)/9.80665).toFixed(2)+' g';
    const deg=key=>(read(key)*180/Math.PI).toFixed(2)+'°';
    const car=vehicle(config,level);
    const values={
      Chassis:[['Peak speed',Math.round(result.peak*3.6)+' km/h'],['Lateral',g('ay')],['Steering',level?deg('steer'):'—']],
      Suspension:[['Body roll',level>=2?deg('roll'):'—'],['Pitch',level>=2?deg('pitch'):'—'],['Front roll share',level>=2?(100*car.kf/(car.kf+car.kr)).toFixed(1)+'%':'—']],
      Alignment:[['Front camber',level>=2?config.camberF+'°':'—'],['Rear camber',level>=2?config.camberR+'°':'—'],['Static rake',level>=2?(config.rideR-config.rideF)+' mm':'—']],
      Engine:[['Engine speed',z('rpm')+' rpm'],['Engine power',z('iceKW')+' kW'],['Electric',z('dc')+' kW']],
      Aero:[['Downforce',z('down')+' N'],['Aero drag',z('aeroDrag')+' N'],level>=3&&config.mapped?
        ['Front share',read('aeroBalance').toFixed(1)+'%']:['Downforce area',car.cl.toFixed(2)+' m²']],
      'Tires & brakes':[['Front L / R',z('fl')+' / '+z('fr')+' N'],['Rear L / R',z('rl')+' / '+z('rr')+' N'],['Longitudinal',g('ax')]]
    }[system];
    chart.tick(read);
    if(level===4){
      if(system==='Suspension')values[2]=['Heave',(1000*read('heave')).toFixed(1)+' mm'];
      if(system==='Tires & brakes')values.splice(0,3,['Peak slip angle',Math.max(...wheels.map(id=>Math.abs(read(id+'Alpha')))).toFixed(2)+'°'],['Peak slip ratio',Math.max(...wheels.map(id=>Math.abs(read(id+'Slip')))).toFixed(2)+'%'],['Longitudinal',g('ax')]);
      $('demand').textContent='Demand '+read('peakDemand').toFixed(1)+'%';
      wheels.forEach((id,i)=>{
        const row=cells[i];
        row[1].textContent=z(id);
        row[2].textContent=read(id+'Travel').toFixed(1);
        row[3].textContent=read(id+'Alpha').toFixed(2);
        row[4].textContent=read(id+'Slip').toFixed(2);
        row[5].textContent=read(id+'Use').toFixed(1);
        row[5].style.setProperty('--used',read(id+'Use')+'%');
      });
    }
    if(telemetryKey!==system){
      $('insight').innerHTML=values.map(([label])=>'<div><small class="eyebrow">'+label+'</small><b></b></div>').join('');
      telemetryKey=system;
    }
    values.forEach(([,v],i)=>$('insight').children[i].lastChild.textContent=v);
  }
  function point(e){
    const rect=$('trace').getBoundingClientRect();
    seek(Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)));
  }
  $('trace').onpointerdown=e=>{$('trace').setPointerCapture(e.pointerId);point(e)};
  $('trace').onpointermove=e=>{if($('trace').hasPointerCapture(e.pointerId))point(e)};
  $('restore').onclick=()=>{clear();checked.clear();tunable(4).forEach(k=>checked.add(k));book.checked=[...checked];const c=design?{...defaults,mapped:book.base.mapped}:{...book.base};store.store(c,design);update(c)};
  $('export').onclick=()=>{
    const cols=Object.keys(result.samples[0]);
    save(route.slug+'-lap.csv',[cols.join(','),...result.samples.map(z=>cols.map(k=>z[k]).join(','))].join('\n'),'text/csv');
  };
  $('optimize').onclick=()=>search(keys());
  $('optimizeInputs').onclick=()=>search(engineKeys());
  function search(variables){
    const start=params(),baseline=preview?base:result;
    clear();update(start);
    seed={...start};base=baseline;
    $('study').hidden=false;$('decide').hidden=true;$('study').querySelector('details').hidden=true;
    $('report').textContent=route.paths?'Optimizing lines and vehicle setups…':'Running laps…';
    $('optimize').disabled=$('optimizeInputs').disabled=true;
    $('study').scrollIntoView({block:'nearest'});
    const w=worker=new Worker(new URL('./search.mjs',import.meta.url),{type:'module'});
    w.onerror=()=>{clear();$('study').hidden=false;$('report').textContent='Search failed. Reload and retry.';status()};
    w.onmessage=({data})=>{
      if(worker!==w)return;
      if(!data.study){$('report').textContent=data.count+' setups · '+(Number.isFinite(data.time)?'Best '+clock(data.time):'Checking physical limits…');return}
      study=data.study;worker.terminate();worker=null;
      status();
      if(!Number.isFinite(study.seconds)){
        $('report').textContent='All tested setups failed lap checks. Adjust the setup or unlock more variables.';
        return;
      }
      const diff=base.seconds-study.seconds;
      $('report').textContent=study.history.length+' setups · '+clock(base.seconds)+' → '+clock(study.seconds)+' · '+(diff>0?diff.toFixed(3)+' s faster':!base.valid?'Within modeled limits':'No improvement found');
      if(study.excluded)$('report').textContent+=' · '+study.excluded+' failed lap checks';
      $('decide').hidden=false;
      $('changes').replaceChildren();
      for(const k of study.keys){
        if(seed[k]===study.best[k])continue;
        const [name,unit]=fields[k],row=document.createElement('div');row.className='row';
        row.innerHTML='<span>'+name+'</span><span>'+seed[k]+' → '+study.best[k]+' '+unit+'</span>';
        $('changes').append(row);
      }
      $('study').querySelector('details').hidden=!$('changes').childElementCount;
      $('preview').textContent='Replay best';
      $('study').scrollIntoView({block:innerWidth<=760?'center':'nearest'});
    };
    w.postMessage({route,config:seed,level,keys:variables,base:design?null:book.base});
  };
  $('preview').onclick=()=>{
    preview=!preview;
    $('preview').textContent=preview?'View baseline':'Replay best';
    update(preview?study.best:seed);
  };
  $('apply').onclick=()=>{const winner=study.best;clear();store.store(winner,design);update(winner)};
  $('download').onclick=()=>save(route.slug+'-study.json',JSON.stringify({
    circuit:route.name,meters:route.length,stations:route.n,model:models[level],
    line:route.paths?'Optimized':'Centerline',solver:level===4?'Transient-4':'QSS-5',rules:'2027-C05 partial',seed,...study
  },null,2));
  function showWheels(read){
    if($('wheelAngles').hidden)return;
    const pose=read('pose');
    for(const side of [-1,1]){
      const name=side<0?'left':'right',x=side<0?25:85;
      const angle=wheelHeading(config,read('steer'),side,true,pose.toeF)*180/Math.PI;
      const shown=wheelHeading(config,read('steer'),side,true,pose.toeF,pose.gain)*180/Math.PI;
      $(name+'Tire').setAttribute('transform','rotate('+shown+' '+x+' 22)');
      $(name+'Angle').textContent=angle.toFixed(1)+'°';
    }
  }
  function tick(lap,z,interp,seeked){
    if($('workbench').hidden)return;
    const x=lap*route.n,i=Math.min(Math.floor(x),route.n-1);
    const travel=result.samples[i].travel+(x-i)*((result.samples[i+1]?.travel??result.travel)-result.samples[i].travel);
    const heave=level===4?interp('heave')*1000:interp('down')/(2*(config.springF+config.springR));
    const pitch=interp('pitch'), f=config.front/100;
    const front=level>=2&&level<=3?interp('rideFront'):(level>=2?config.rideF:65)-heave+pitch*config.wheelbase*(1-f);
    const rear=level>=2&&level<=3?interp('rideRear'):(level>=2?config.rideR:75)-heave-pitch*config.wheelbase*f;
    const start=displaySteer(config,level,z),end=displaySteer(config,level,result.samples[(i+1)%route.n]);
    const steer=start+(end-start)*(x%1);
    const query=k=>k==='steer'?steer:k==='pose'?{front,rear,average,gain,heave,braking:$('driveState').dataset.state==='brake',
      toeF:level>=2?config.toeF:0,toeR:level>=2?config.toeR:0,camberF:level>=2?config.camberF:0,camberR:level>=2?config.camberR:0}:interp(k);
    frame=[config,lap*route.length,query,travel];
    if(seeked||system==='Engine'||performance.now()-last>30||telemetryKey===null||$('play').title!=='Pause'){
      $('rideOut').textContent=level>=2?front.toFixed(1)+' / '+rear.toFixed(1)+' mm':'—';
      for(const [id,key] of [['pitchOut','pitch'],['rollOut','roll']])
        $(id).textContent=level>=2?(interp(key)*180/Math.PI).toFixed(2)+'°':'—';
      $('steerLabel').textContent=level===0?'Path steer':'Steer';
      $('steerOut').textContent=(steer*180/Math.PI).toFixed(2)+'°';
      showWheels(query);
      renderer?.frame(...frame);metrics(interp);last=performance.now();
    }
    position=lap;engine.tick(lap);
    $('cursor').setAttribute('transform','translate('+lap*1000+' 0)');
    $('readout').textContent=Math.round(interp('v')*3.6)+' km/h · '+(interp('ay')/9.80665).toFixed(2)+' g';
  }
  return {prepare,refresh,tick,resetModel:()=>{const c=params();clear();return c}};
}
