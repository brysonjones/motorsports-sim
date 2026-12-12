import {floorFactor} from './aero.mjs';

const $=id=>document.getElementById(id);
const percent=x=>Math.max(0,Math.min(100,x))+'%';
export function aeroPanel(){
  const canvas=$('floorGrid'),ctx=canvas.getContext('2d');
  const outputs=[
    ['Front / rear load','downF','down'],['Floor / wing','floorLoad','wingLoad'],
    ['Body / cooling','bodyDrag','coolingDrag'],['Induced drag','inducedDrag'],
    ['Profile / flow drag','profileDrag','flowDrag'],['Flow yaw','flowYaw']
  ].map(([label,key,other])=>{
    const el=document.createElement('div'),value=document.createElement('b');
    el.append(label,value);$('aeroForces').append(el);
    return read=>{
      const a=read(key),b=other&&read(other);
      value.textContent=key==='flowYaw'?a.toFixed(1)+'°':Math.round(a)+(other?' / '+Math.round(key==='downF'?b-a:b):'')+' N';
    };
  });
  let shift,ink;
  function update(c,on){
    $('aeroData').hidden=!on;
    if(!on)return;
    const color=getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    if(shift===c.floorShift&&color===ink)return;
    ink=color;
    shift=c.floorShift;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle=ink;
    for(let i=0;i<100;i++)for(let j=0;j<100;j++){
      ctx.globalAlpha=Math.max(.04,Math.min(.95,(floorFactor(i+.5-shift,j+.5-shift)-.34)*1.14));
      ctx.fillRect(i*3,(99-j)*2,3,2);
    }
    ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    ctx.globalAlpha=.5;
    for(let i=1;i<5;i++){
      ctx.fillRect(i*60,0,1,200);ctx.fillRect(0,i*40,300,1);
    }
    ctx.globalAlpha=1;
  }
  function tick(read){
    if($('aeroData').hidden)return;
    const x=read('aeroFront'),y=read('aeroRear');
    $('aeroDot').style.left=percent(x);
    $('aeroDot').style.bottom=percent(y);
    $('floorValue').textContent=floorFactor(x-shift,y-shift).toFixed(2)+'×';
    $('mapRead').textContent='F '+x.toFixed(1)+' / R '+y.toFixed(1)+' mm';
    outputs.forEach(set=>set(read));
  }
  new MutationObserver(()=>{if(!$('aeroData').hidden)update({floorShift:shift},true)})
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-palette']});
  return {update,tick};
}
