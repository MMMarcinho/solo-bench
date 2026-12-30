import fs from 'node:fs';
const filename=process.argv[2];
try {
 const req=JSON.parse(fs.readFileSync(0,'utf8')),store=JSON.parse(fs.readFileSync(filename,'utf8'));
 if(req.op==='save'){
  store.checkpoint={...req.state,workers:req.state.workers.slice(0,1),completed:[]};
  fs.writeFileSync(filename,JSON.stringify(store));console.log(JSON.stringify({ok:true}));
 }else console.log(JSON.stringify({ok:true,state:store.checkpoint??null}));
}catch{console.log(JSON.stringify({ok:false,error:'invalid'}))}
