import {races} from './race-data.mjs';
import {score} from './scoring.mjs';
import {clock,models} from './physics.mjs';
import {fields,adjustments} from './study.mjs';
const $=id=>document.getElementById(id);
const gain=seconds=>(seconds>0?'−':seconds<0?'+':'')+Math.abs(seconds).toFixed(3)+' s';
export function seasonPanel(calendar,store,options,apply,save){
  const dialog=$('seasonDialog'),book=store.book;
  let worker,outcome;
  const elements=new Map();
  const inputs=new Map();
  function showScores(){
    const valid=[...inputs.values()].every(input=>input.validity.valid);
    const stats=outcome&&valid?score(outcome.rows,book.weights):null;
    const pct=x=>(x>0?'+':'')+x.toFixed(3)+'%';
    $('scores').textContent=!valid||![...inputs.values()].some(i=>i.valueAsNumber>0)
      ? 'Use nonnegative weights with at least one positive value.'
      : !outcome?'Complete a season search to see the scores.'
      : !stats?'Scores unavailable. Review failed checks.'
      : 'Weighted mean '+gain(-stats.meanDeltaSeconds)+' / lap · '+pct(stats.meanDeltaPercent)
        +' · Worst '+outcome.rows.find(r=>r.slug===stats.worst.slug).name+' '+pct(stats.worst.pct)
        +' · Worst five mean '+pct(stats.tailMeanPercent);
    $('seasonExport').disabled=!valid||![...inputs.values()].some(i=>i.valueAsNumber>0);
  }
  for(const {name,slug} of calendar){
    const label=document.createElement('label'),input=document.createElement('input');
    Object.assign(input,{type:'number',min:0,step:'any',required:true,value:book.weights[slug]??1});
    label.append(name,input);
    inputs.set(slug,input);
    input.oninput=()=>{
      if(input.validity.valid){book.weights[slug]=input.valueAsNumber;store.save()}
      showScores();
    };
    $('weights').append(label);
  }
  $('equal').onclick=()=>{
    for(const input of inputs.values())input.value=1;
    book.weights={};store.save();showScores();
  };
  function setRow(row){
    const cells=elements.get(row.slug).children;
    cells[2].textContent=row.baseValid?clock(row.base):'Excluded';
    cells[3].textContent=row.valid?clock(row.time):'Excluded';
    cells[4].textContent=row.valid?(row.baseValid?gain(row.base-row.time):'—'):row.errors.join(', ');
    const details=cells[5].firstChild;
    details.hidden=false;
    const keys=Object.keys(row.changes);
    details.firstChild.textContent=keys.length+' edits';
    details.lastChild.textContent=keys.map(k=>{
      const [label,unit]=fields[k];
      return label+' '+(row.changes[k]>0?'+':'')+row.changes[k]+' '+unit;
    }).join(' · ')||'Baseline retained';
  }
  function reset(){
    outcome=null;showScores();
    $('seasonRows').replaceChildren();
    $('seasonApply').hidden=$('seasonExport').hidden=true;
    $('seasonProgress').value=0;
    for(const e of calendar){
      const tr=document.createElement('tr');
      const u=new URL(location.href);
      u.searchParams.delete('at');u.searchParams.set('track',e.slug);u.searchParams.set('view','garage');
      tr.innerHTML='<td><a></a></td><td></td><td>—</td><td>—</td><td>—</td><td><details hidden><summary></summary><p></p></details></td>';
      tr.querySelector('a').textContent=String(e.round).padStart(2,'0')+' '+e.name;
      tr.querySelector('a').href=u.href;
      const ref=races[e.slug];
      tr.children[1].textContent=ref.year+' · '+clock(Math.round(ref.median)/1000);
      elements.set(e.slug,tr);$('seasonRows').append(tr);
    }
  }
  function ready(){
    worker?.terminate();worker=null;
    $('seasonStart').textContent='Optimize season';
    $('seasonStart').disabled=!options().keys.length;
  }
  function render(result){
    // A saved season can predate a display-name change. Retain the study and its setup IDs.
    const names=new Map(calendar.map(e=>[e.slug,e.name]));
    for(const row of result.rows)row.name=names.get(row.slug)??row.name;
    outcome=result;showScores();
    result.rows.forEach(setRow);
    $('seasonProgress').value=result.rows.length;
    $('seasonReport').textContent=clock(result.before)+' → '+clock(result.after)+' · '+gain(result.before-result.after);
    if(!result.valid)$('seasonReport').textContent='Study incomplete · Review failed checks';
    else if(result.rows.some(r=>!r.baseValid))$('seasonReport').textContent=clock(result.after)+' · Baseline includes excluded laps';
    $('seasonApply').hidden=!result.valid;
    $('seasonExport').hidden=false;
  }
  function open(){
    if(!worker){
      reset();ready();
      const {level,keys,fast}=options();
      $('seasonModel').textContent=models[level]+(book.base.mapped&&level>=3?' · Aero map':'')+' · '+(fast?'Optimized lines':'Centerlines')+' · '+keys.length+' setup variables';
      const prior=book.study;
      $('seasonReport').textContent=keys.length?'One timed lap at each of 24 circuits.':'No adjustable inputs selected. Choose a higher model or check setup values.';
      if(prior&&prior.level===level&&prior.fast===fast&&prior.keys.join()===keys.join())render(prior);
    }
    dialog.showModal();
  }
  $('season').onclick=open;
  $('allTracks').onclick=open;
  $('dismissSeason').onclick=()=>dialog.close();
  $('seasonStart').onclick=()=>{
    if(worker){ready();$('seasonReport').textContent='Search stopped. Setups unchanged.';return}
    reset();
    $('seasonStart').textContent='Stop search';
    $('seasonReport').textContent='Running round 1 of 24…';
    const w=worker=new Worker(new URL('./season-worker.mjs',import.meta.url),{type:'module'});
    const args={calendar,base:book.base,...options()};
    const version=JSON.stringify(args.base);
    w.onmessage=({data})=>{
      if(worker!==w)return;
      if(data.progress){
        const {row,completed,before,after}=data.progress;setRow(row);
        $('seasonProgress').value=completed;
        $('seasonReport').textContent=completed+' / 24 · '+row.name+' · '+gain(before-after)+' total';
      }else{
        ready();
        const current=options();
        if(version!==JSON.stringify(book.base)||current.level!==args.level||current.fast!==args.fast||current.keys.join()!==args.keys.join()){
          $('seasonReport').textContent='Settings changed during search. Run again with the current settings.';return;
        }
        book.study=data.result;store.save();render(data.result);
      }
    };
    w.onerror=()=>{ready();$('seasonReport').textContent='Search failed. The previous setups are unchanged.'};
    w.postMessage(args);
  };
  $('seasonApply').onclick=()=>{
    if(!outcome?.valid)return;
    book.tunes=Object.fromEntries(outcome.rows.map(row=>[row.slug,row.changes]));
    store.save();apply();
    $('seasonReport').textContent='Applied 24 setups in this tab';
    $('seasonApply').hidden=true;
  };
  $('seasonExport').onclick=()=>save('flying-lap-2027.json',JSON.stringify({
    model:models[outcome.level],limits:adjustments,...outcome,
    weights:Object.fromEntries([...inputs].map(([slug,input])=>[slug,input.valueAsNumber])),
    scores:score(outcome.rows,book.weights)
  },null,2));
}
