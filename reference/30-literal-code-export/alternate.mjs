import {readFileSync} from 'node:fs';
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
function inline(s){let d='`';while(s.includes(d))d+='`';if(!/^ +$/.test(s))s=' '+s+' ';return d+s+d;}
function block(s){let d='```';while(s.includes(d))d+='`';return d+'\n'+(s?s+'\n':'')+d;}
process.stdout.write(doc.map(({kind,text})=>kind==='paragraph'?text:kind==='inline'?inline(text):block(text)).join('\n\n')+'\n');
