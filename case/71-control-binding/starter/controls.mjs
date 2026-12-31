export function mount(root,host){
 const controls=[...root.querySelectorAll('select,input[type=range]')];
 function paint(){for(const el of controls)el.value=host.getState()[el.dataset.bind];}
 paint();const unsubscribe=host.subscribe(paint);
 for(const el of controls){
  el.addEventListener(el.tagName==='SELECT'?'change':'input',()=>{
    host.setState({...host.getState(),[el.dataset.bind]:el.tagName==='SELECT'?el.value:Number(el.value)});
  });
 }
 return unsubscribe;
}
