import {explanations,coverage} from './help.mjs';
import {systems,tunable,fields,snap} from './study.mjs';
import {models,clock,defaults,vehicle} from './physics.mjs';
const $=id=>document.getElementById(id);
function save(name,data,type='application/json'){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function garage(route,update,seek) {
  let config,level,result,system='Chassis',worker,study,preview=false,seed,base;
  let renderer,loading,frame,telemetryKey,last=0;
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
  const checked=new Set(tunable(3));
  const keys=()=>tunable(level).filter(k=>checked.has(k));
  const params=()=>preview?seed:config;
  function view(open){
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
    if(result)update(config,false);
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
    $('optimize').disabled=!!worker||!keys().length;
  }
  function edit(key,value,rebuild=false){
    const c={...config,[key]:snap(key,value)};
    clear();update(c,rebuild);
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
  window.addEventListener('scroll',dismissHelp,{passive:true});
  function panel(){
    dismissHelp();
    const [included,excluded]=coverage(system,level);
    $('included').textContent=included;
    $('excluded').textContent=excluded;
    for(const b of $('systems').children)b.setAttribute('aria-pressed',b.textContent===system);
    $('fields').replaceChildren();
    const c=config;
    let disabled=0;
    for(const [k,[label,unit,min,max,step,required,variable]] of Object.entries(systems[system])){
      const available=level>=required;
      if(!available)disabled++;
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
      slider.oninput=()=>{input.value=slider.value;paint();edit(k,slider.valueAsNumber)};
      input.onchange=()=>{
        const val=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:params()[k];
        input.value=slider.value=snap(k,val);paint();edit(k,val);
      };
      if(variable){
        const box=row.querySelector('input');
        box.checked=available && checked.has(k);box.disabled=!available;
        box.onchange=()=>{
          if(box.checked)checked.add(k);else checked.delete(k);
          const original=config;clear();update(original,false);
        };
      }
      addHelp(row,k,label,required,slider);
      $('fields').append(row,slider);
    }
    $('hint').textContent=disabled?'Dimmed inputs are inactive. Only checked values can change during optimization.':'Only checked values can change during optimization.';
    status();
  }
  for(const name of Object.keys(systems)){
    const b=document.createElement('button');b.textContent=name;b.onclick=()=>{system=name;panel();if(frame)metrics(frame[2])};$('systems').append(b);
  }
  const path=r=>Array.from(r.v,(v,i)=>(i?'L':'M')+(1000*i/route.n).toFixed(2)+' '+(160-v*3.6*.4).toFixed(2)).join('')+'L1000 '+(160-r.v[0]*3.6*.4);
  function refresh(c,l,r,rebuild=true){
    config=c;level=l;result=r;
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
      Engine:[['Engine speed',z('rpm')+' rpm'],['Electric',z('dc')+' kW'],['Lap use',result.energy.toFixed(2)+' MJ']],
      Aero:[['Downforce',z('down')+' N'],['Aero drag',Math.round(.6*read('v')**2*car.cd)+' N'],['Downforce area',car.cl.toFixed(2)+' m²']],
      'Tires & brakes':[['Front L / R',z('fl')+' / '+z('fr')+' N'],['Rear L / R',z('rl')+' / '+z('rr')+' N'],['Longitudinal',g('ax')]]
    }[system];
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
  $('restore').onclick=()=>{clear();checked.clear();tunable(3).forEach(k=>checked.add(k));update({...defaults})};
  $('export').onclick=()=>{
    const cols=Object.keys(result.samples[0]);
    save('suzuka-lap.csv',[cols.join(','),...result.samples.map(z=>cols.map(k=>z[k]).join(','))].join('\n'),'text/csv');
  };
  $('optimize').onclick=()=>{
    const start=params();clear();update(start);
    seed={...config};base=result;
    $('study').hidden=false;$('decide').hidden=true;$('study').querySelector('details').hidden=true;
    $('report').textContent=route.paths?'Optimizing lines and vehicle setups…':'Running Suzuka laps…';
    $('optimize').disabled=true;
    const w=worker=new Worker(new URL('./search.mjs',import.meta.url),{type:'module'});
    w.onerror=()=>{clear();$('study').hidden=false;$('report').textContent='Search failed. Reload and retry.';status()};
    w.onmessage=({data})=>{
      if(worker!==w)return;
      if(!data.study){$('report').textContent=data.count+' setups · Best '+clock(data.time);return}
      study=data.study;worker.terminate();worker=null;
      status();
      const diff=base.seconds-study.seconds;
      $('report').textContent=study.history.length+' setups · '+clock(base.seconds)+' → '+clock(study.seconds)+' · '+(diff>0?diff.toFixed(3)+' s faster':'No improvement found');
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
      if(innerWidth<=760)$('study').scrollIntoView({block:'center'});
    };
    w.postMessage({route,config:seed,level,keys:keys()});
  };
  $('preview').onclick=()=>{
    preview=!preview;
    $('preview').textContent=preview?'View baseline':'Replay best';
    update(preview?study.best:seed);
  };
  $('apply').onclick=()=>{const winner=study.best;clear();update(winner)};
  $('download').onclick=()=>save('suzuka-study.json',JSON.stringify({
    circuit:'Suzuka',meters:route.length,stations:route.n,model:models[level],
    line:route.paths?'Optimized':'Centerline',solver:'QSS-2',rules:'2027-C05 partial',seed,...study
  },null,2));
  function tick(lap,z,interp){
    if($('workbench').hidden)return;
    const x=lap*route.n,i=Math.min(Math.floor(x),route.n-1);
    const travel=result.samples[i].travel+(x-i)*((result.samples[i+1]?.travel??result.travel)-result.samples[i].travel);
    frame=[config,lap*route.length,interp,travel];
    if(performance.now()-last>30||telemetryKey===null||$('play').title!=='Pause'){
      renderer?.frame(...frame);metrics(interp);last=performance.now();
    }
    $('cursor').setAttribute('transform','translate('+lap*1000+' 0)');
    $('readout').textContent=Math.round(interp('v')*3.6)+' km/h · '+(interp('ay')/9.80665).toFixed(2)+' g';
  }
  return {refresh,tick,resetModel:()=>{const c=params();clear();return c}};
}
