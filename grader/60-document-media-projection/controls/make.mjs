import fs from 'node:fs';import path from 'node:path';
const [input,output,variant]=process.argv.slice(2);let src=fs.readFileSync(input,'utf8');
switch(variant){
case 'current-page':src=src.replace('const d=verify(v.document)','const d=verify(w.working)');break;
case 'working-only-backup': src=src.replace('versions:w.versions.map(v=>({id:v.id,document:verify(v.document)}))','versions:[]');break;
case 'draft-images':src=src.replace("w.working.blocks.filter(b=>b.kind==='text')","w.working.blocks");break;
case 'unscoped-backup':src=src.replace('working:verify(w.working),versions:','reference:w.reference,working:verify(w.working),versions:');break;
case 'ignored-png':src=src.replace("if(b.kind==='image')checked(b.png)","if(false)checked(b.png)");break;
case 'foreign-page':src=src.replace("break}\n case 'edit'", "text+='<p>'+escape(w.working.title)+'</p>';break}\n case 'edit'");break;
case 'reordered-page':src=src.replace("d.blocks.map(b=>","[...d.blocks].sort((a,b)=>a.kind.localeCompare(b.kind)).map(b=>");break;
default:throw Error('unknown variant')
}fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'folio.mjs'),src);
