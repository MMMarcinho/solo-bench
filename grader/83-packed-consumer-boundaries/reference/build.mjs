import fs from 'node:fs/promises';
import path from 'node:path';
const output=process.argv[2];if(!output)throw Error('output');
const make=async (dir,name,exp,dependencies={},peers={})=>{
 const p=path.resolve(output,dir);await fs.mkdir(path.join(p,'dist'),{recursive:true});
 await fs.writeFile(path.join(p,'package.json'),JSON.stringify({name:'@paperdesk/format-'+name,version:'1.0.0',type:'module',files:['dist'],exports:exp,dependencies,peerDependencies:peers}));
 return async (n,d)=>fs.writeFile(path.join(p,'dist',n),d);
};
const cond=n=>({types:'./dist/'+n+'.d.ts',import:'./dist/'+n+'.mjs'});
const core=await make('core','core',{'.':cond('index')});
await core('index.mjs',await fs.readFile(new URL('./src/core.mjs',import.meta.url)));
await core('index.d.ts','export declare const protocol: Readonly<{version:1}>; export declare function format(value:unknown):string;');
const view=await make('view','view',{'.':cond('index'),'./styles.css':'./dist/styles.css'},{'@paperdesk/format-core':'1.0.0'},{'@paperdesk/host-ui':'^1.0.0'});
await view('index.mjs',"import {format} from '@paperdesk/format-core'; import {label} from '@paperdesk/host-ui'; export function render(value){return label(format(value));}");
await view('index.d.ts','export declare function render(value:unknown):unknown;');
await view('styles.css',await fs.readFile(new URL('./src/styles.css',import.meta.url)));
const legacy=await make('legacy','legacy',{'./core':cond('core'),'./view':cond('view')},{'@paperdesk/format-core':'1.0.0','@paperdesk/format-view':'1.0.0'});
for(const n of ['core','view'])for(const ext of ['mjs','d.ts'])await legacy(n+'.'+ext,"export * from '@paperdesk/format-"+n+"';");
