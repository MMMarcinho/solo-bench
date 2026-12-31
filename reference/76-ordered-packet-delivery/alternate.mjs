import {createInterface} from 'node:readline';
const base=new URL(process.argv[2]);
function fail(reason){return {reason};}
async function convert(b){
  if(b.type==='text')return b.text.trim()?{value:{type:'text',text:b.text}}:{};
  if(b.type!=='image')return fail('unsupported');
  try{
    const r=await fetch(new URL('/assets/'+b.asset,base));
    if(r.status===404)return fail('missing');
    if(!r.ok)return fail('read-error');
    const mime=r.headers.get('content-type')?.split(';',1)[0].toLowerCase().trim();
    if(!['image/png','image/jpeg','image/webp','image/gif'].includes(mime))return fail('unsupported');
    return {value:{type:'image',mime,base64:Buffer.from(await r.arrayBuffer()).toString('base64')}};
  }catch{return fail('read-error');}
}
for await(const line of createInterface({input:process.stdin})){
  const {id,blocks}=JSON.parse(line);
  const items=await Promise.all(blocks.map(convert));
  const values=items.flatMap(x=>x.value?[x.value]:[]);
  let reason=items.find(x=>x.reason)?.reason;
  if(!reason&&!values.length)reason='empty';
  if(!reason){
    try{
      const r=await fetch(new URL('/receive',base),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,blocks:values})});
      if(!r.ok)reason='delivery-error';
    }catch{reason='delivery-error';}
  }
  console.log(JSON.stringify(reason?{id,ok:false,reason}:{id,ok:true}));
}
