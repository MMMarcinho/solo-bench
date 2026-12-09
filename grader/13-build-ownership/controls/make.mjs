import fs from 'node:fs';
import path from 'node:path';
const [kind,dir]=process.argv.slice(2);
let ref=fs.readFileSync(new URL('../../../reference/13-build-ownership/build.mjs',import.meta.url),'utf8');
if(kind==='wipe-root')ref=ref.replace('rm(destination,','rm(root,');
else if(kind==='keep-stale')ref=ref.replace(/^await rm.*\n/m,'');
else if(kind==='wrong-export')ref=ref.replace('JSON.stringify(spec.label)','JSON.stringify(target)');
else if(kind==='fixed-root')ref=ref.replace('resolve(out)',"resolve('dist')");
else if(kind==='default-leak')ref+='\nif(root!==resolve("dist")) await writeFile(resolve("dist","unexpected.txt"),"incorrect extra output");\n';
else if(kind==='couple-siblings')ref+=String.raw`
const sibling = target==='schema'?'demo':target==='demo'?'lib':null;
if(sibling){
  const {pathToFileURL} = await import('node:url');
  const current = await import(pathToFileURL(join(root,sibling,'index.mjs')).href).catch(()=>null);
  if(current) {
    const linked = "import related from " + JSON.stringify("../"+sibling+"/index.mjs")
      + "; if(related!=="+JSON.stringify(current.default)+")throw Error('outdated sibling'); export default "+JSON.stringify(spec.label)+";\n";
    await writeFile(join(destination,'index.mjs'),linked);
  }
}
`;
else throw Error('invalid variant');
fs.writeFileSync(path.join(dir,'build.mjs'),ref);
