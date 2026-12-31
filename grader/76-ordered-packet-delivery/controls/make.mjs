import fs from 'node:fs';
import path from 'node:path';
const source=fs.readFileSync(new URL('../../../reference/76-ordered-packet-delivery/forward.mjs',import.meta.url),'utf8');
const [kind,dest]=process.argv.slice(2);
const edits={
 'trim-text':["{type:'text',text:block.text}","{type:'text',text:block.text.trim()}"],
 'reorder':["if(!payload.length)throw 'empty';","if(!payload.length)throw 'empty';if(payload.some(x=>x.type==='image'))payload.sort((a,b)=>a.type.localeCompare(b.type));"],
 'skip-unsupported':["const value=await prepare(block);if(value)payload.push(value);","try{const value=await prepare(block);if(value)payload.push(value);}catch(e){if(e!=='unsupported')throw e;}"],
 'skip-read-failure':["const value=await prepare(block);if(value)payload.push(value);","try{const value=await prepare(block);if(value)payload.push(value);}catch(e){if(e!=='missing'&&e!=='read-error')throw e;}"],
 'false-success':["if(!sent?.ok)throw 'delivery-error';","if(!sent?.ok)return {id,ok:true};"]
};
if(!edits[kind]||!dest)throw Error('Usage make.mjs <kind> <candidate directory>');
const [a,b]=edits[kind];if(!source.includes(a))throw Error('Control marker missing');
fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'forward.mjs'),source.replace(a,b));
