import {mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const [target, inputs, out = 'dist'] = process.argv.slice(2);
if (!['lib', 'schema', 'demo'].includes(target) || !inputs) throw Error('usage: node build.mjs <target> <input-dir> [output-dir]');
const spec = JSON.parse(await readFile(join(inputs, target + '.json'), 'utf8'));
const root = resolve(out);
const destination = join(root, target);
await rm(destination, {recursive:true, force:true});
await mkdir(destination, {recursive:true});
await writeFile(join(destination,'index.mjs'), 'export default '+JSON.stringify(spec.label)+';\n');
for (const [name, content] of Object.entries(spec.files)) await writeFile(join(destination,name), content, 'utf8');
