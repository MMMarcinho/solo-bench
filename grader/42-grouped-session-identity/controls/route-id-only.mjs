export function directory(state) {
  return state.groups.map(({id,title,entries})=>({
    id,title, entries:entries.flatMap(e=>{
      const current=state.active?.group===id&&state.active?.id===e.id;
      if(e.archived||e.internal||(e.blank&&!current))return [];
      return [{id:e.id,label:e.blank?'新建草稿':e.title?.trim()||'未命名',active:current,
        href:'/room?'+new URLSearchParams({group:state.active?.group??id,id:e.id})}];
    })
  }));
}
