export function attachBoard(root) {
  const rootStyle=root.style;
  const menu=root.querySelector('[data-part="menu"]');
  const work=root.querySelector('[data-part="work"]');
  const changes=[
    [rootStyle,'grid-template-columns','0 minmax(0,1fr) minmax(0,var(--rail-size))'],
    [menu.style,'visibility','hidden'],
    [work.style,'overflow-x','clip'],
    [work.style,'overflow-y','clip'],
  ].map(([style,key,next])=>({style,key,next,value:style.getPropertyValue(key),priority:style.getPropertyPriority(key)}));
  function normal(){
    for(const {style,key,value,priority} of changes){
      if(value)style.setProperty(key,value,priority); else style.removeProperty(key);
    }
  }
  return {setMode(mode){
    if(mode==='normal')return normal();
    for(const {style,key,next} of changes)style.setProperty(key,next);
  },dispose:normal};
}
