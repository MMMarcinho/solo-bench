import fs from 'node:fs';

try {
  const [mode,file,scope,applies,asOf,...rest] = process.argv.slice(2);
  const day = x => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 1e6;
  if (mode !== 'query' || !file || !scope || rest.length || !/^\d+$/.test(applies) ||
      !/^\d+$/.test(asOf) || !day(+applies) || !day(+asOf)) throw Error('Invalid query');
  const log = JSON.parse(fs.readFileSync(file,'utf8'));
  if (!Array.isArray(log)) throw Error('Invalid archive');
  for (const row of log) {
    if (!row || Object.keys(row).length !== 5 ||
      ['id','value','scope'].some(k => typeof row[k] !== 'string' || row[k] === '') ||
      !day(row.effectiveDay) || !day(row.recordedDay)) throw Error('Invalid row');
  }

  // Traverse receipts in chronological order and build one timeline per scope.
  const timelines = new Map();
  for (const r of log.toSorted((a,b) => a.recordedDay - b.recordedDay)) {
    const byEffective = timelines.get(r.scope) ?? new Map();
    timelines.set(r.scope,byEffective);
    const versions = byEffective.get(r.effectiveDay) ?? [];
    byEffective.set(r.effectiveDay,versions);
    const last = versions.at(-1);
    if (last?.recordedDay === r.recordedDay) {
      if (last.id !== r.id || last.value !== r.value) throw Error('Conflicting records');
    } else versions.push(r);
  }
  const matching = [...(timelines.get(scope) ?? new Map())].sort(([a],[b]) => b-a);
  let result = null;
  for (const [start,revisions] of matching) {
    if (start > +applies) continue;
    const latest = revisions.findLast(v => v.recordedDay <= +asOf);
    if (latest) {
      result = {value:latest.value,id:latest.id};
      break;
    }
  }
  process.stdout.write(JSON.stringify(result)+'\n');
} catch {
  process.exitCode = 2;
}
