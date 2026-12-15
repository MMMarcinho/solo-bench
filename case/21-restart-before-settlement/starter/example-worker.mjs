import fs from 'node:fs';
import path from 'node:path';
const [root,key,digest]=process.argv.slice(2);
fs.appendFileSync(path.join(root,'example-visits.ndjson'),JSON.stringify({key,digest})+'\n');
const dir=path.join(root,'receipts');
fs.mkdirSync(dir,{recursive:true});
const file=path.join(dir,key+'.json');
fs.writeFileSync(file+'.tmp',JSON.stringify({key,digest,state:'complete',value:'shelf-'+key}));
fs.renameSync(file+'.tmp',file);
