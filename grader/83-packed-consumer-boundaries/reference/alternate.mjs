import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const base=resolve(process.argv[2]);
const specs=[
 ['core',{'.':'format'}, {}, {}, {'format.js':null,'format.d.ts':'export declare function format(value: unknown):string; export declare const protocol:Readonly<{version:1}>;'}],
 ['view',{'.':'paint'}, {'@paperdesk/format-core':'1.0.0'}, {'@paperdesk/host-ui':'1.x'}, {'paint.js':"import * as core from '@paperdesk/format-core';import * as host from '@paperdesk/host-ui';export const render=value=>host.label(core.format(value));",'paint.d.ts':'export declare function render(value:unknown):unknown;','styles.css':null}],
 ['legacy',{'./core':'one','./view':'two'}, {'@paperdesk/format-core':'1.0.0','@paperdesk/format-view':'1.0.0'}, {}, {'one.js':"export {protocol,format} from '@paperdesk/format-core';",'two.js':"export {render} from '@paperdesk/format-view';",'one.d.ts':"export * from '@paperdesk/format-core';",'two.d.ts':"export * from '@paperdesk/format-view';"}]
];
for(const [n,entries,deps,peer,files] of specs){
 const dir=join(base,n);await mkdir(join(dir,'dist'),{recursive:true});
 const exp=Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,{types:'./dist/'+v+'.d.ts',import:'./dist/'+v+'.js'}]));
 if(n==='view')exp['./styles.css']='./dist/styles.css';
 await writeFile(join(dir,'package.json'),JSON.stringify({name:'@paperdesk/format-'+n,version:'1.0.0',type:'module',exports:exp,dependencies:deps,peerDependencies:peer,files:['dist']}));
 for(const [f,s] of Object.entries(files)){const dest=join(dir,'dist',f);if(s===null)await copyFile(new URL(f==='styles.css'?'./src/styles.css':'./src/core.mjs',import.meta.url),dest);else await writeFile(dest,s);}
}
