// Starter: displays every parseable response, without checking its origin.
export function project(events) {
  const rows=[];
  for(const e of events) {
    if(e?.kind!=='receipt') continue;
    try {
      for(const a of JSON.parse(e.payload).entries) {
        if(typeof a?.key!=='string'||!Array.isArray(a.choices))continue;
        const text=[...a.choices,a.comment||''].filter(Boolean).join('\n');
        if(text) rows.push({topic:e.topic,phase:e.phase,ticket:e.ticket,key:a.key,text});
      }
    } catch {}
  }
  return rows;
}
