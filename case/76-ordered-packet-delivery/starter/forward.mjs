import {createInterface} from 'node:readline';
const base=process.argv[2];
for await(const line of createInterface({input:process.stdin})){
  const {id,blocks}=JSON.parse(line);
  const payload=blocks.filter(b=>b.type==='text').map(b=>({type:'text',text:b.text.trim()}));
  try{
    const response=await fetch(base+'/receive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,blocks:payload})});
    console.log(JSON.stringify(response.ok?{id,ok:true}:{id,ok:false,reason:'delivery-error'}));
  }catch{console.log(JSON.stringify({id,ok:false,reason:'delivery-error'}));}
}
