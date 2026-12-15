import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {rewrite} from './alias.mjs';

const [config, ...requests] = process.argv.slice(2);
const manifest = JSON.parse(await fs.readFile(config, 'utf8'));
const root = path.dirname(path.resolve(config));
const rows = [];
for (const request of requests) {
  const key = rewrite(request, manifest.aliases);
  if (!Object.hasOwn(manifest.modules, key)) {
    rows.push({request, key, status: 'missing'});
    continue;
  }
  const file = manifest.modules[key];
  const module = await import(pathToFileURL(path.resolve(root, file)).href);
  rows.push({request, key, status: 'loaded', marker: module.default});
}
process.stdout.write(JSON.stringify(rows) + '\n');
