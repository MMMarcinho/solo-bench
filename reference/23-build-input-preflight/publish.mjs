import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

const [list, input, output] = process.argv.slice(2);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function inventory(dir, prefix = '') {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await inventory(path.join(dir, entry.name), rel + '/'));
    else if (entry.isFile()) files.push(rel);
  }
  return files;
}
async function publish() {
  const { files } = JSON.parse(await fs.readFile(list, 'utf8'));
  const actual = new Set(await inventory(input));
  const listed = new Set(files.map(row => row.path));
  const prepare = [];
  for (const row of files) {
    if (!actual.has(row.path)) return 'missing ' + row.path;
    const bytes = await fs.readFile(path.join(input, row.path));
    if (hash(bytes) !== row.sha256) return 'changed ' + row.path;
    prepare.push([row.path, bytes]);
  }
  for (const rel of actual) if (!listed.has(rel)) return 'extra ' + rel;
  await fs.mkdir(output, { recursive: true });
  for (const [rel, bytes] of prepare) {
    const to = path.join(output, rel);
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, bytes);
  }
}
try {
  const problem = await publish();
  if (problem) {
    console.error(problem);
    process.exitCode = 2;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
