export async function* decode(source) {
  const decoder=new TextDecoder('utf-8',{ignoreBOM:true});
  let pending='';
  for await (const chunk of source) {
    pending+=decoder.decode(chunk,{stream:true});
    let i;
    while((i=pending.indexOf('\n'))>=0){
      const row=pending.slice(0,i);pending=pending.slice(i+1);
      if(row.trim())yield JSON.parse(row);
    }
  }
  pending+=decoder.decode();
  if(pending.trim())yield JSON.parse(pending);
}
