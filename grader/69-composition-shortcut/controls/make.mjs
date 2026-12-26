import fs from 'node:fs';import path from 'node:path';
const [source,out,kind]=process.argv.slice(2);fs.cpSync(source,out,{recursive:true});
const p=path.join(out,'editor.mjs');let s=fs.readFileSync(p,'utf8');
if(kind==='no-legacy')s=s.replace('||event.keyCode===229','');
else if(kind==='flag-only')s=s.replace('||composing||event.isComposing||event.keyCode===229','||event.isComposing');
else if(kind==='cooldown')s=s.replace("let composing=false;",'let composing=false,ended=-Infinity;').replace("()=>composing=false","()=>{composing=false;ended=performance.now();}").replace('event.defaultPrevented||','performance.now()-ended<400||event.defaultPrevented||');
else if(kind==='never-shortcut')s=s.replace('void send();\n }','/* missing shortcut */\n }');
else throw Error('Unknown control');
fs.writeFileSync(p,s);
