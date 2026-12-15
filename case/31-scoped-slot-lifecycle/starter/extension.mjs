export function enable(host) {
 host.overlay('detail',state=>{
  const el=document.createElement('p');
  el.setAttribute('data-enhanced','');
  el.textContent='Shift: '+state.shiftId;
  return el;
 });
 return ()=>{};
}
