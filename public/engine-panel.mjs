const $=id=>document.getElementById(id);
const channels=[['throttle','Throttle'],['brakeInput','Brake'],['gear','Gear']];
export function enginePanel(seek){
  const chart=$('inputs');
  let current,baseline;
  function scrub(e){
    const box=chart.getBoundingClientRect();
    seek(Math.max(0,Math.min(1,(e.clientX-box.left)/box.width)));
  }
  chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);scrub(e)};
  chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))scrub(e)};
  const traces=channels.map(([key,label],index)=>{
    const row=document.createElement('div');
    row.className='inputChannel';
    row.innerHTML='<span>'+label+' <b></b></span><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">'+
      '<path class="priorInput"/><path class="liveInput"/><path class="inputCursor" d="M0 0V100"/></svg>';
    chart.append(row);
    const value=row.querySelector('b'),[prior,live,cursor]=row.querySelectorAll('path');
    function line(lap){
      if(!lap)return '';
      const n=lap.samples.length;
      return lap.samples.map((z,i)=>{
        const fraction=index===2?(z.gear-1)/7:z[key];
        return (i?'V':'M0 ')+(96-92*fraction).toFixed(1)+'H'+(1000*(i+1)/n).toFixed(2);
      }).join('');
    }
    return {
      draw(){live.setAttribute('d',line(current));prior.setAttribute('d',line(baseline))},
      tick(x,z){
        cursor.setAttribute('transform','translate('+x*1000+' 0)');
        value.textContent=index===2?z.gear:Math.round(z[key]*100)+'%';
      }
    };
  });
  function tick(x){
    if(!current||$('engineData').hidden)return;
    const z=current.samples[Math.floor(x*current.samples.length)%current.samples.length];
    traces.forEach(t=>t.tick(x,z));
    $('torqueOut').textContent=Math.round(z.torque)+' Nm';
  }
  function update(lap,base,x){
    $('engineData').hidden=!lap;
    if(!lap)return;
    if(current!==lap||baseline!==base){
      current=lap;baseline=base;
      traces.forEach(t=>t.draw());
      $('driverKey').textContent=base?'Dashed baseline':'Driver inputs';
      $('fuelOut').textContent=lap.fuel.toFixed(2)+' kg fuel';
      $('ersOut').textContent=lap.energy.toFixed(2)+' MJ ERS';
      $('brakingOut').textContent=lap.braking.toFixed(1)+' s braking';
      $('shiftsOut').textContent=lap.shifts+' shifts';
    }
    tick(x);
  }
  return {tick,update};
}
