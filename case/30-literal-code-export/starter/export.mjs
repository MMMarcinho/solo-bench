import {readFileSync} from 'node:fs';
const doc=JSON.parse(readFileSync(process.argv[2],'utf8'));
function inline(s){return "`"+s+"`";}
function block(s){return "```\n"+(s?s+"\n":"")+"```";}
process.stdout.write(doc.map(({kind,text})=>kind==='paragraph'?text:kind==='inline'?inline(text):block(text)).join('\n\n')+'\n');
