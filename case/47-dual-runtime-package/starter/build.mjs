import { mkdir, readFile, writeFile } from 'node:fs/promises';
const at = name => new URL(name, import.meta.url);
const settings = JSON.parse(await readFile(at('./settings.json'), 'utf8'));
const helper = await readFile(at('./caption.mjs'), 'utf8');
await mkdir(at('./dist/'), { recursive: true });
await writeFile(at('./dist/server.mjs'), "export const identify = () => " + JSON.stringify(settings.label) + ";\n");
await writeFile(at('./dist/panel.js'), helper);
