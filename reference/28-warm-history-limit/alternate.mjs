import { readFile } from 'node:fs/promises';
import path from 'node:path';
const [folder, endpoint, prompt] = process.argv.slice(2);
const load = async name => JSON.parse(await readFile(path.join(folder, name), 'utf8'));
const config = await load('settings.json');
const archive = await load('archive.json');
const request = { prompt, preference: config.preference, history: archive.filter((_, i) => i < config.limit) };
const res = await fetch(endpoint, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify(request), redirect: 'error'
});
if (!res.ok) process.exitCode = 1;
else process.stdout.write(await res.text());
