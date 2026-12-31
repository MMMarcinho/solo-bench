import fs from 'node:fs/promises';
import path from 'node:path';
const out=process.argv[2];
if(!out) throw Error('Output directory required');
await fs.mkdir(path.join(out,'core'),{recursive:true});
await fs.cp(new URL('./src/',import.meta.url),path.join(out,'core','src'),{recursive:true});
await fs.writeFile(path.join(out,'core','package.json'),JSON.stringify({name:'@paperdesk/format-core',version:'1.0.0',type:'module',exports:'./src/core.mjs'}));
