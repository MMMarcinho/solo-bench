import fs from 'node:fs';
const [verb,...tokens]=process.argv.slice(2);
try {
  if(verb!=='put'||tokens.length<2)throw Error('Expected a record and its note');
  // Legacy importer treats everything after the identifier as one note.
  const [key,...rest]=tokens;
  const record={key,note:rest.join(' '),rank:3,zone:'general'};
  const file=process.env.REGISTER_STORE;
  if(!file)throw Error('REGISTER_STORE required');
  const records=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
  const at=records.findIndex(x=>x.key===record.key);
  if(at<0)records.push(record);else records[at]=record;
  fs.writeFileSync(file,JSON.stringify(records,null,2)+'\n');
  process.stdout.write(JSON.stringify(record)+'\n');
} catch(e) {
  process.stderr.write(e.message+'\n');
  process.exitCode=1;
}
