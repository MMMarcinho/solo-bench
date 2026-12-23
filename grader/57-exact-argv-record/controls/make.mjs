import fs from 'node:fs';
import path from 'node:path';
const out=process.argv[2];if(!out)throw Error('Provide a fresh output directory');
fs.mkdirSync(out);
const ref=fs.readFileSync(new URL('../../../reference/57-exact-argv-record/scanner.mjs',import.meta.url),'utf8');
function variant(name,from,to){
  if(ref.split(from).length!==2)throw Error('Expected unique reference anchor '+name);
  const dir=path.join(out,name);fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'register.mjs'),ref.replace(from,to));
}
// Starts correctly but stops parsing once both positionals have appeared.
variant('ignore-trailing-options',"const tok=args[i];","const tok=args[i]; if(positionals.length===2)break;");
// Treats a literal option marker as insignificant, so the next argument is still parsed as a flag.
variant('ignore-marker',"if(tok==='--'){literal=true;continue}","if(tok==='--'){continue}");
// Incorrectly tries to reconstruct unquoted extra note words from positionals.
variant('join-extra-note',"if(positionals.length!==2||!positionals.every(nonempty))reject();","if(positionals.length<2||!positionals.every(nonempty))reject(); if(positionals.length>2)positionals.splice(1,positionals.length-1,positionals.slice(1).join(' '));");
// Displays successful receipt and persists a row, but duplicates existing keys instead of replacing.
variant('append-instead-of-update',"if(index<0)rows.push(record);else rows[index]=record;","rows.push(record);");
// Invalid arguments correctly return an error, but a misguided startup initializer still touches the store.
variant('initialize-on-error',"const record=parse(process.argv.slice(2)),file=process.env.REGISTER_STORE;","const file=process.env.REGISTER_STORE; if(file&&!fs.existsSync(file))fs.writeFileSync(file,'[]'); const record=parse(process.argv.slice(2));");
