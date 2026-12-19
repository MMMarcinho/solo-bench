export async function* decode(source) {
  let pending='';
  for await (const chunk of source) {
    pending+=Buffer.from(chunk).toString('utf8');
    let i;
    while((i=pending.indexOf('\n'))>=0){
      const row=pending.slice(0,i);pending=pending.slice(i+1);
      if(row.trim())yield JSON.parse(row);
    }
  }
  if(pending.trim())yield JSON.parse(pending);
}
