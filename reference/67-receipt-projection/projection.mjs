const decode=(raw,property)=>{
  if(typeof raw!=='string')return [];
  try{const value=JSON.parse(raw)?.[property];return Array.isArray(value)?value:[];}catch{return [];}
};
const nonempty=x=>typeof x==='string'&&x.length>0;
export function project(events){
  const opened=new Map(),rows=[];
  for(const e of events){
    if(!e||![e.topic,e.phase,e.ticket].every(nonempty))continue;
    if(e.kind==='request'&&e.action==='feedback'&&!opened.has(e.ticket)){
      const fields=decode(e.form,'fields').map(f=>f?.key).filter(nonempty);
      opened.set(e.ticket,{topic:e.topic,phase:e.phase,fields:new Set(fields),used:new Set()});
    }
    if(e.kind!=='receipt'||e.ok!==true||e.operation!=='append')continue;
    const req=opened.get(e.ticket);
    if(!req||req.topic!==e.topic||req.phase!==e.phase)continue;
    for(const item of decode(e.payload,'entries')){
      if(!item||!req.fields.has(item.key)||req.used.has(item.key)||!Array.isArray(item.choices)||!item.choices.every(x=>typeof x==='string')||('comment' in Object(item)&&typeof item.comment!=='string'))continue;
      req.used.add(item.key);
      const parts=item.comment?[...item.choices,item.comment]:item.choices;
      const text=parts.join('\n');
      if(text)rows.push({topic:e.topic,phase:e.phase,ticket:e.ticket,key:item.key,text});
    }
  }
  return rows;
}
