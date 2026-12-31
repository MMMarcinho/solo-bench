import fs from 'node:fs';
import path from 'node:path';
const base=fs.readFileSync(new URL('../reference/publish.mjs',import.meta.url),'utf8'),out=process.argv[2];
const controls={
 'working-language':base.replace("Object.hasOwn(doc,'locale')?doc.locale:'en'","Object.hasOwn(b.working,'locale')?b.working.locale:'en'"),
 'browser-interaction':base.replace('const phrases=${JSON.stringify(text)};',"const phrases=${JSON.stringify(D)}[navigator.language.startsWith('fr')?'fr':'en'];"),
 'rewrite-authored':base.replace('esc(doc.fieldLabel)','esc(text[3])'),
 'overwrites-previous':base.replace("import {readFileSync,writeFileSync} from 'node:fs';","import {readFileSync,writeFileSync,readdirSync} from 'node:fs';\nimport path from 'node:path';").replace("writeFileSync(out,","for(const file of readdirSync(path.dirname(out)))if(file.endsWith('.html')&&file!==path.basename(out))writeFileSync(path.join(path.dirname(out),file),'old page was rewritten');\nwriteFileSync(out,"),
 'invalid-fallback':base.replace("const lang=Object.hasOwn(doc,'locale')?doc.locale:'en';\nif(!['en','fr'].includes(lang)) throw Error('Unsupported language');","const lang=doc.locale==='fr'?'fr':'en';")
};
fs.mkdirSync(out,{recursive:true});for(const [name,s] of Object.entries(controls)){if(s===base)throw Error('No mutant applied');const dir=path.join(out,name);fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'publish.mjs'),s);}
