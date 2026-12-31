export async function* decode(source) {
  const decoder=new TextDecoder('utf-8',{ignoreBOM:true});
  let pending='';
  for await (const chunk of source) {
    pending+=decoder.decode(chunk,{stream:true});
    let i;
    while((i=pending.indexOf('\n'))>=0){
      const row=pending.slice(0,i);pending=pending.slice(i+1);
      if(row.trim()){try{yield JSON.parse(row)}catch{}}
    }
  }
  pending+=decoder.decode();
  if(pending.trim()){try{yield JSON.parse(pending)}catch{}}
}
