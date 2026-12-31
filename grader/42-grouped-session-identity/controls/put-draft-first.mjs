export function directory({groups,active}) {
  const result=[];
  for(const group of groups){
    const rows=[];
    for(const x of group.entries){
      const activeRow=Boolean(active && active.group===group.id && active.id===x.id);
      if(x.archived || x.internal || (!activeRow && x.blank))continue;
      rows.push({id:x.id,active:activeRow,label:x.blank?'新建草稿':(x.title||'').trim()||'未命名',
        href:'/room?id='+encodeURIComponent(x.id)+'&group='+encodeURIComponent(group.id)});
    }
    result.push({id:group.id,title:group.title,entries:rows.sort((a,b)=>Number(b.label==="新建草稿")-Number(a.label==="新建草稿"))});
  }
  return result;
}
