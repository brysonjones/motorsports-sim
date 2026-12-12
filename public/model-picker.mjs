export const modelNotes=[
  'Treats the car as one mass with a shared grip limit. Ignores load transfer and steering.',
  'Splits grip between two axles. Adds steering, braking balance and front-to-rear load transfer.',
  'Tracks four wheel loads. Adds lateral weight transfer, roll stiffness, camber, toe and ride height.',
  'Adds downforce, drag and aero balance. The optional aero map responds to ride height, roll and cornering.',
  'Adds body and wheel motion over time, damping, bump stops and delayed tire response. The path is still prescribed.'
];

export function modelPicker(select){
  const toggle=document.getElementById('modelButton'),list=document.getElementById('modelList');
  const tip=document.getElementById('modelTip'),root=toggle.parentNode;
  const buttons=Array.from(select.options,(option,i)=>{
    const b=document.createElement('button');
    b.type='button';b.innerHTML='<strong></strong><span></span>';
    b.firstChild.textContent=option.text;b.lastChild.textContent=modelNotes[i];
    b.onclick=()=>{
      close();toggle.focus();
      if(select.selectedIndex===i)return;
      select.selectedIndex=i;select.dispatchEvent(new Event('change'));
    };
    list.append(b);
    return b;
  });
  function sync(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===select.selectedIndex));
    tip.textContent=modelNotes[select.selectedIndex];
  }
  function close(){
    list.hidden=true;toggle.setAttribute('aria-expanded','false');
  }
  function open(){
    list.hidden=false;toggle.setAttribute('aria-expanded','true');
    buttons[select.selectedIndex].focus({preventScroll:true});
  }
  toggle.onclick=()=>list.hidden?open():close();
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'){close();toggle.focus();return}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(list.hidden)open();
    const i=buttons.indexOf(document.activeElement),n=buttons.length;
    buttons[e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowDown'?1:-1)+n)%n].focus();
  });
  root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))close()});
  document.addEventListener('pointerdown',e=>{if(!root.contains(e.target))close()});
  select.addEventListener('change',sync);
  sync();
}
