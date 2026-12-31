import fs from 'node:fs';
import path from 'node:path';
const [candidate,ref,mode]=process.argv.slice(2);
let s=fs.readFileSync(ref,'utf8');
const replacements={
 'dup-legacy':["for(const n of ['core','view'])for(const ext of ['mjs','d.ts'])await legacy(n+'.'+ext,\"export * from '@paperdesk/format-\"+n+\"';\");","await legacy('core.mjs',await fs.readFile(new URL('./src/core.mjs',import.meta.url)));await legacy('view.mjs',\"export * from '@paperdesk/format-view';\");for(const n of ['core','view'])await legacy(n+'.d.ts',\"export * from '@paperdesk/format-\"+n+\"';\");"],
 'fake-host':["return label(format(value));","return {text:format(value)};"],
 'no-css':["'./styles.css':'./dist/styles.css'","'./theme.css':'./dist/styles.css'"],
 'wrong-peer':["'^1.0.0'","'^2.0.0'"],
 'core-host':["await core('index.mjs',await fs.readFile(new URL('./src/core.mjs',import.meta.url)));","await core('index.mjs',\"import '@paperdesk/host-ui';\\n\"+await fs.readFile(new URL('./src/core.mjs',import.meta.url),'utf8'));"],
 'no-types':["types:'./dist/'+n+'.d.ts',",""]
};
const r=replacements[mode];if(!r||!s.includes(r[0]))throw Error('Unknown control or changed reference');s=s.replace(r[0],r[1]);
fs.writeFileSync(path.join(candidate,'build.mjs'),s);
