import {DatabaseSync} from 'node:sqlite';
const [path,mode,key]=process.argv.slice(2);
const db=new DatabaseSync(path);
const results=[];
try{
  const ids=mode==='--ids'?key.split(',').map(Number):[Number(key)||db.prepare('SELECT id FROM items WHERE label=?').get(key)?.id];
  for(const id of ids){
    const item=db.prepare('SELECT * FROM items WHERE id=?').get(id??-1);
    if(item)db.prepare('DELETE FROM items WHERE id=?').run(id);
    results.push({id:id??null,label:item?.label??null,status:item?'removed':'missing'});
  }
  console.log(JSON.stringify({results}));
}finally{db.close()}
