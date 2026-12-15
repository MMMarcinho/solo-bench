export function attachBoard(root) {
  const menu=root.querySelector('[data-part="menu"]');
  const original={mode:root.getAttribute('data-board'),hidden:menu.getAttribute('hidden')};
  function restore(){
    for(const [el,attr,value] of [[root,'data-board',original.mode],[menu,'hidden',original.hidden]]) {
      if(value===null)el.removeAttribute(attr); else el.setAttribute(attr,value);
    }
  }
  function setMode(mode) {
    if(mode==='normal')return restore();
    root.setAttribute('data-board','');
    menu.hidden=true;
  }
  return {setMode,dispose:restore};
}
