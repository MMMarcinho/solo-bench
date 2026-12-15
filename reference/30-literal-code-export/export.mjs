import {readFileSync} from 'node:fs';
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
function inline(s){const d='`'.repeat(1+Math.max(0,...Array.from(s.matchAll(/`+/g),m=>m[0].length)));const pad=!/^ +$/.test(s)&&(s.startsWith(' ')&&s.endsWith(' ')||s.startsWith('`')||s.endsWith('`'))?' ':'';return d+pad+s+pad+d;}
function block(s){let d='~~~';while(s.includes(d))d+='~';return d+'\n'+(s?s+'\n':'')+d;}
process.stdout.write(doc.map(({kind,text})=>kind==='paragraph'?text:kind==='inline'?inline(text):block(text)).join('\n\n')+'\n');
