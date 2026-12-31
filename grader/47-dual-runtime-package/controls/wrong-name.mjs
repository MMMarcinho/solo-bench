import { mkdir, readFile, writeFile } from 'node:fs/promises';
const at = name => new URL(name, import.meta.url);
const settings = JSON.parse(await readFile(at('./settings.json'), 'utf8'));
const helper = await readFile(at('./caption.mjs'), 'utf8');
await mkdir(at('./dist/'), { recursive: true });
const {name, label} = settings;
await writeFile(at('./dist/caption.mjs'), helper);
await writeFile(at('./dist/server.mjs'), "import {caption} from './caption.mjs';\nexport const identify = value => caption(" + JSON.stringify(label) + ",value);\n");
await writeFile(at('./dist/panel.js'), "register(" + JSON.stringify('workshop') + ", host => {\n" + helper.replace(/^export /m, '') + "\nreturn {render: value => host.paint(caption(" + JSON.stringify(label) + ",value))};\n});\n");
