function list(value,name){
  if(typeof value!=='string')return [];
  try{const parsed=JSON.parse(value);if(Array.isArray(parsed?.[name]))return parsed[name];}catch{}
  return [];
}
export function project(events){
  const accepted=[], output=[];
  let index=-1;
  for(const receipt of events){
    index++;
    if(receipt?.kind!=='receipt'||receipt.ok!==true||receipt.operation!=='append')continue;
    if([receipt.ticket,receipt.phase,receipt.topic].some(v=>typeof v!=='string'||!v))continue;
    const request=events.slice(0,index).find(q=>q?.kind==='request'&&q.action==='feedback'&&q.ticket===receipt.ticket&&typeof q.topic==='string'&&q.topic&&typeof q.phase==='string'&&q.phase);
    if(!request||request.topic!==receipt.topic||request.phase!==receipt.phase)continue;
    for(const entry of list(receipt.payload,'entries')){
      if(typeof entry?.key!=='string'||!entry.key||!list(request.form,'fields').some(f=>f?.key===entry.key))continue;
      if(!Array.isArray(entry.choices)||entry.choices.some(v=>typeof v!=='string')||(Object.hasOwn(entry,'comment')&&typeof entry.comment!=='string'))continue;
      if(accepted.some(([t,k])=>t===receipt.ticket&&k===entry.key))continue;
      accepted.push([receipt.ticket,entry.key]);
      const chunks=entry.choices.slice();
      if(entry.comment)chunks.push(entry.comment);
      if(chunks.join('\n'))output.push({topic:receipt.topic,phase:receipt.phase,ticket:receipt.ticket,key:entry.key,text:chunks.join('\n')});
    }
  }
  return output;
}
