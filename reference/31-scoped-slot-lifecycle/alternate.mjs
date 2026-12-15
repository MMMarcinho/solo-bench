export function enable(host) {
 const target=host.capabilities.shiftDetail;
 if(target===null)return function(){};
 return host.overlay(target,(state,next)=>{
  if(state.shiftId===null)return next();
  const p=document.createElement('p');
  p.setAttribute('data-enhanced','');
  p.append('Shift: ',state.shiftId);
  return p;
 });
}
