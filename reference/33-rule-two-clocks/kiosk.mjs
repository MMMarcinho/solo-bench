import {readFileSync} from 'node:fs';

const maxDay = 1_000_000;
const validDay = n => Number.isInteger(n) && n >= 0 && n <= maxDay;
const validText = s => typeof s === 'string' && s.length > 0;
const fields = ['id','scope','value','effectiveDay','recordedDay'];
function cliDay(s) {
  const n = Number(s);
  if (!/^\d+$/.test(s) || !validDay(n)) throw Error('Invalid query day');
  return n;
}

try {
  const args = process.argv.slice(2);
  if (args.length !== 5 || args[0] !== 'query' || !validText(args[2])) throw Error('Usage: query ARCHIVE SCOPE EFFECTIVE KNOWN');
  const [,filename,scope,effectiveArg,knownArg] = args;
  const effective = cliDay(effectiveArg), known = cliDay(knownArg);
  const rows = JSON.parse(readFileSync(filename,'utf8'));
  if (!Array.isArray(rows)) throw Error('Archive must be an array');
  const seen = new Map();
  let selected = null;

  for (const row of rows) {
    if (!row || typeof row !== 'object' || Object.keys(row).length !== fields.length ||
        !fields.every(k => Object.hasOwn(row,k)) ||
        !validText(row.id) || !validText(row.scope) || !validText(row.value) ||
        !validDay(row.effectiveDay) || !validDay(row.recordedDay)) throw Error('Invalid archive record');
    const key = JSON.stringify([row.scope,row.effectiveDay,row.recordedDay]);
    const previous = seen.get(key);
    if (previous && (previous.id !== row.id || previous.value !== row.value)) throw Error('Conflicting archive records');
    seen.set(key,row);
    if (row.scope !== scope || row.recordedDay > known || row.effectiveDay > effective) continue;
    if (!selected || row.effectiveDay > selected.effectiveDay ||
        (row.effectiveDay === selected.effectiveDay && row.recordedDay > selected.recordedDay)) selected = row;
  }
  console.log(JSON.stringify(selected ? {id:selected.id,value:selected.value} : null));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
