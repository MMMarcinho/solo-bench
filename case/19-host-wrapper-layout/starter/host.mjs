// Local sample host. The evaluator supplies the same public host contract.
export function sampleHost(doc, {nav=154, rail=105, left=22, top=39, width=740, navDepth=0, boardDepth=0, railDepth=0}={}) {
  const root=doc.createElement('main');
  root.className='shell';
  root.style.cssText='--menu-size:'+nav+'px;--rail-size:'+rail+'px;left:'+left+'px;top:'+top+'px;width:'+width+'px';
  const mk=(tag,part,label)=>{
    const e=doc.createElement(tag);
    e.dataset.part=part;
    if(label)e.textContent=label;
    return e;
  };
  const wrap=(key,el,depth)=>{
    if(!depth)return el;
    const slot=mk('div',key+'-slot');
    let n=slot;
    for(let i=1;i<depth;i++){
      const inner=doc.createElement('div');
      inner.className='layer';
      n.append(inner); n=inner;
    }
    n.append(el);
    return slot;
  };
  const menu=mk('nav','menu'), work=mk('section','work'),railPane=mk('aside','rail');
  menu.append(mk('button','browse','Browse'));
  work.append(mk('button','stamp','Stamp'),mk('button','spill','Edge probe'));
  railPane.append(mk('button','mark','Mark'));
  root.append(wrap('menu',menu,navDepth),wrap('work',work,boardDepth),wrap('rail',railPane,railDepth));
  return root;
}
