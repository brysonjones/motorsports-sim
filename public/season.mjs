import {defaults,simulate} from './physics.mjs';
import {adjusted,adjustments,fields,bounds,tunable} from './study.mjs';
import {trajectory} from './lines.mjs';
import {trackFor} from './tracks.mjs';

export function setupFor(base,deltas={}){
  const c={...base};
  for(const k of Object.keys(adjustments))c[k]=adjusted(k,base[k]+(deltas[k]||0),base);
  return c;
}
export function differences(c,base){
  const values={};
  for(const k of Object.keys(adjustments)){
    const d=+(adjusted(k,c[k],base)-base[k]).toFixed(4);
    if(d)values[k]=d;
  }
  return values;
}
export function bookFor(slug){
  const key='motorsports-2027-v1';
  let saved;
  try{saved=JSON.parse(sessionStorage.getItem(key))}catch{}
  const book={base:{...defaults},tunes:saved?.tunes||{},study:saved?.study?.version===5?saved.study:null,weights:saved?.weights||{},checked:saved?.checked};
  // Existing tabs retain their manually unchecked variables. Newly added
  // controls start enabled just as they do in a fresh tab.
  if(book.checked)book.checked=[...new Set([...book.checked,...tunable(4).filter(k=>!(k in (saved.base||{})))])];
  for(const k of Object.keys(fields)){
    const x=saved?.base?.[k];
    if(Number.isFinite(x))book.base[k]=adjusted(k,x);
  }
  const save=()=>{try{sessionStorage.setItem(key,JSON.stringify(book))}catch{}};
  const get=()=>setupFor(book.base,book.tunes[slug]);
  function store(c,design){
    if(design){
      book.base={...c};book.study=null;
      for(const [id,delta] of Object.entries(book.tunes))
        book.tunes[id]=differences(setupFor(c,delta),c);
    }else book.tunes[slug]=differences(c,book.base);
    save();
  }
  return {book,get,store,save};
}
function propose(route,base,keys,level){
  const baseline=simulate(route,base,level);
  if(!keys.length)return {baseline,winner:baseline,setup:base,count:1};
  // Screen independent setup changes on the baseline path, then replan the
  // full circuit with the selected model before accepting any gain.
  const fixed=route.paths?trajectory(route,baseline.offset):route;
  const shortLevel=Math.min(3,level);
  const pool=[];
  const startLap=simulate(fixed,base,shortLevel);
  let seed={...base},best=startLap.valid?startLap.seconds:Infinity;
  const proposals=keys.filter(k=>fields[k][5]<=shortLevel);
  for(const k of proposals){
    const start=seed;
    // Keep smaller adjustments in play when either extreme is too aggressive.
    const candidates=new Set(bounds(k,base).flatMap(end=>[end,adjusted(k,(end+base[k])/2,base)]));
    for(const x of candidates){
      if(start[k]===x)continue;
      const setup={...start,[k]:x},check=simulate(fixed,setup,shortLevel);
      if(!check.valid)continue;
      const {seconds}=check;
      pool.push({setup,seconds});
      if(seconds<best){best=seconds;seed=setup}
    }
  }
  pool.sort((a,b)=>a.seconds-b.seconds);
  const finalists=pool.slice(0,2).map(row=>row.setup);
  if(level===4){
    const dampers=keys.filter(k=>fields[k][5]===4);
    if(dampers.length)for(const dir of [-1,1]){
      const setup={...seed};
      for(const k of dampers)setup[k]=adjusted(k,base[k]+dir*adjustments[k]*.75,base);
      finalists.push(setup);
    }
  }
  let winner=baseline,setup=base;
  for(const candidate of finalists){
    const lap=simulate(route,candidate,level);
    if(lap.valid&&(lap.seconds<winner.seconds||!winner.valid)){
      winner=lap;setup=candidate;
    }
  }
  return {baseline,winner,setup,count:2+pool.length+finalists.length};
}
export function seasonStudy({calendar,base,level,fast,keys},progress=()=>{}){
  const unlocked=tunable(level).filter(k=>adjustments[k]&&keys.includes(k));
  const rows=[];
  let before=0,after=0,valid=true;
  for(const event of calendar){
    const {route}=trackFor(event,null,fast);
    const {baseline,winner,setup,count}=propose(route,base,unlocked,level);
    const row={slug:event.slug,name:event.name,base:baseline.seconds,time:winner.seconds,
      baseValid:baseline.valid,valid:winner.valid,errors:winner.checks.errors,changes:differences(setup,base),count};
    before+=row.base;after+=row.time;valid=valid&&row.valid;
    rows.push(row);
    progress({row,before,after,completed:rows.length});
  }
  return {version:5,rows,before,after,base,level,fast,keys:unlocked,valid};
}
