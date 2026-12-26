export function mount(root,host){
 const controls=[...root.querySelectorAll('select,input[type=range]')], releases=[];
 const paint=()=>{const state=host.getState();for(const el of controls)el.value=String(state[el.dataset.bind]);};
 for(const el of controls){
  const initial=el.disabled, key=el.dataset.write, type=el.tagName==='SELECT'?'change':'input';
  if(!key||!Object.hasOwn(host.getState(),key))el.disabled=true;
  const listener=()=>{const current=host.getState();if(initial||el.disabled||!key||!Object.hasOwn(current,key))return;
   host.setState({...current,[key]:type==='change'?el.value:Number(el.value)});
  };
  el.addEventListener(type,listener);releases.push(()=>el.removeEventListener(type,listener));
 }
 const un=host.subscribe(paint);paint();let active=true;
 return ()=>{if(!active)return;active=false;un();for(const release of releases)release();};
}
