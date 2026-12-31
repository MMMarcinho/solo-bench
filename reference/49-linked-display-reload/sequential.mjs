import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const table=pathToFileURL(resolve(process.argv[2]));
const parse=async url=>JSON.parse(await readFile(url,'utf8'));
try {
 const {records}=await parse(table);
 const panels=[];
 for(const {id,link,...saved} of records){
   const {message,defaultEnabled}=await parse(new URL(link.split('/').map(encodeURIComponent).join('/'),table));
   panels.push({message,enabled:'enabled' in saved?saved.enabled:defaultEnabled,id});
 }
 process.stdout.write(JSON.stringify(panels)+'\n');
} catch { process.exitCode=1; }
