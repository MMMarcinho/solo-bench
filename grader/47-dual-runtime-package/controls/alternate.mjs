import { mkdir, readFile, writeFile } from 'node:fs/promises';
const at = name => new URL(name, import.meta.url);
const settings = JSON.parse(await readFile(at('./settings.json'), 'utf8'));
const helper = await readFile(at('./caption.mjs'), 'utf8');
await mkdir(at('./dist/'), { recursive: true });
const {name, label} = settings;
const inline = helper.replace(/^export /m, '');
await writeFile(at('./dist/server.mjs'), inline + "\nexport function identify(value) {return caption(" + JSON.stringify(label) + ",value);}\n");
await writeFile(at('./dist/panel.js'), "register(" + JSON.stringify(name) + ", function (surface) {\n" + inline + "\nreturn {render(value) {return surface.paint(caption(" + JSON.stringify(label) + ",value));}};\n});\n");
