import {createInterface} from 'node:readline';
const base=process.argv[2], allowed=new Set(['image/png','image/jpeg','image/webp','image/gif']);
async function prepare(block){
  if(block.type==='text')return block.text.trim()?{type:'text',text:block.text}:null;
  if(block.type!=='image')throw 'unsupported';
  let response;
  try{response=await fetch(base+'/assets/'+block.asset);}catch{throw 'read-error';}
  if(response.status===404)throw 'missing';
  if(!response.ok)throw 'read-error';
  const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if(!allowed.has(mime))throw 'unsupported';
  let bytes;
  try{bytes=Buffer.from(await response.arrayBuffer());}catch{throw 'read-error';}
  return {type:'image',mime,base64:bytes.toString('base64')};
}
async function settle({id,blocks}){
  try{
    const payload=[];for(const block of blocks){const value=await prepare(block);if(value)payload.push(value);}
    if(!payload.length)throw 'empty';
    const sent=await fetch(base+'/receive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,blocks:payload})}).catch(()=>null);
    if(!sent?.ok)throw 'delivery-error';
    return {id,ok:true};
  }catch(reason){return {id,ok:false,reason};}
}
for await(const line of createInterface({input:process.stdin})){console.log(JSON.stringify(await settle(JSON.parse(line))));}
