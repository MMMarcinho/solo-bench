export function makeHost(root, detail, notice) {
 const routes=new Map(), overlays=new Map(), state={shiftId:null};
 const capabilities={shiftDetail:detail};
 for(const key of new Set([detail??'main',notice])){
  const region=document.createElement('section');
  region.setAttribute('data-region',key);root.append(region);
  routes.set(key,{region,native:'Unavailable'});
 }
 const plain=text=>{const el=document.createElement('p');el.textContent=text;return el;};
 function paint(){
  for(const [key,route] of routes){
   const fallback=()=>plain(route.native);
   const handlers=overlays.get(key)??[];
   route.region.replaceChildren((handlers.at(-1)?.render(state,fallback))??fallback());
  }
 }
 return {capabilities,
  native(key,text){routes.get(key).native=text;paint();},
  shift(value){state.shiftId=value;paint();},
  overlay(key,render){
   const slot=overlays.get(key)??[];
   const item={render};slot.push(item);overlays.set(key,slot);paint();
   return ()=>{const index=slot.indexOf(item);if(index!==-1){slot.splice(index,1);paint();}};
  }
 };
}
