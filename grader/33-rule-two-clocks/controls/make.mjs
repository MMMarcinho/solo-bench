import fs from 'node:fs';

const [destination,mode] = process.argv.slice(2);
const good = fs.readFileSync(new URL('../../../reference/33-rule-two-clocks/kiosk.mjs',import.meta.url),'utf8');
const mutations = {
  'ignore-known': [' || row.recordedDay > known',''],
  'ignore-effective': [' || row.effectiveDay > effective',''],
  'receipt-first': [
    'row.effectiveDay > selected.effectiveDay ||\n        (row.effectiveDay === selected.effectiveDay && row.recordedDay > selected.recordedDay)',
    'row.recordedDay > selected.recordedDay'
  ],
  'skip-correction': [' ||\n        (row.effectiveDay === selected.effectiveDay && row.recordedDay > selected.recordedDay)',''],
  'wrong-scope': ['row.scope !== scope || ',''],
  'silent-conflict': ["throw Error('Conflicting archive records')",'continue'],
  'rewrite-archive': ["const rows = JSON.parse(readFileSync(filename,'utf8'));","const rows = JSON.parse(readFileSync(filename,'utf8'));\n  if (Array.isArray(rows)) appendFileSync(filename,' ');"]
};
const edit = mutations[mode];
if (!edit || !destination || !good.includes(edit[0])) throw Error('Provide fresh path and a listed mutation');
let source = good.replace(...edit);
if (mode === 'rewrite-archive') source = source.replace('{readFileSync}','{readFileSync,appendFileSync}');
fs.mkdirSync(destination);
fs.writeFileSync(destination+'/kiosk.mjs',source);
