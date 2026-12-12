// Post-process an existing study. Every venue keeps its own independent setup.
export function score(rows,weights={}) {
  let total=0,delta=0,relative=0;
  const gaps=[];
  for(const row of rows){
    const w=weights[row.slug]??1;
    if(!Number.isFinite(w)||w<0||!(row.base>0&&row.time>0)||!Number.isFinite(row.base+row.time)||!row.valid||row.baseValid===false)return null;
    const difference=row.time-row.base;
    const pct=100*difference/row.base;
    gaps.push({slug:row.slug,pct});
    total+=w;
    delta+=w*difference;
    relative+=w*pct;
  }
  if(!(total>0)||!Number.isFinite(total+delta+relative))return null;
  // Keep the worst-round check independent of weights, including zero weights.
  gaps.sort((a,b)=>b.pct-a.pct);
  const tail=gaps.slice(0,Math.ceil(rows.length/5));
  return {meanDeltaSeconds:delta/total,meanDeltaPercent:relative/total,
    worst:gaps[0],tailCount:tail.length,tailMeanPercent:tail.reduce((s,g)=>s+g.pct,0)/tail.length};
}
