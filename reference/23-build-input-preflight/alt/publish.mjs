import { readFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const [list, input, output] = process.argv.slice(2);
function verifyThenCopy() {
  const expected = new Map(JSON.parse(readFileSync(list, 'utf8')).files.map(({ path, sha256 }) => [path, sha256]));
  const files = [], queue = [''];
  for (let i = 0; i < queue.length; i++) {
    const folder = queue[i];
    for (const e of readdirSync(join(input, folder), { withFileTypes: true })) {
      const rel = folder === '' ? e.name : folder + '/' + e.name;
      if (e.isDirectory()) queue.push(rel);
      else if (e.isFile()) files.push(rel);
    }
  }
  for (const rel of files) {
    if (!expected.has(rel)) return 'extra ' + rel;
    const actual = createHash('sha256').update(readFileSync(join(input, rel))).digest('hex');
    if (actual !== expected.get(rel)) return 'changed ' + rel;
    expected.delete(rel);
  }
  if (expected.size) return 'missing ' + expected.keys().next().value;
  mkdirSync(output, { recursive: true });
  for (const rel of files) {
    const dest = join(output, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(input, rel), dest);
  }
}
try {
  const fault = verifyThenCopy();
  if (fault) { console.error(fault); process.exitCode = 2; }
} catch (e) {
  console.error(e.message); process.exitCode = 1;
}
