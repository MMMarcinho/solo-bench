import {readFileSync} from 'node:fs';

const [, , action, archive, scope, effective, known] = process.argv;
try {
  if (action !== 'query' || !archive || !scope || !effective || !known) throw Error('Usage: query ARCHIVE SCOPE EFFECTIVE KNOWN');
  const rows = JSON.parse(readFileSync(archive, 'utf8'));
  // The archive is not ordered by the day when a rule starts applying.
  const row = rows.filter(r => r.scope === scope)
    .sort((a,b) => b.recordedDay - a.recordedDay)[0];
  console.log(JSON.stringify(row ? {id:row.id, value:row.value} : null));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
