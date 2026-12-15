import fs from 'node:fs';
import path from 'node:path';
const [variant, dest] = process.argv.slice(2);
const ref = new URL('../../../reference/23-build-input-preflight/publish.mjs', import.meta.url);
let code = fs.readFileSync(ref, 'utf8');
switch (variant) {
  case 'no-extra':
    code = code.replace("for (const rel of actual) if (!listed.has(rel)) return 'extra ' + rel;", '');
    break;
  case 'existence-only':
    code = code.replace("if (hash(bytes) !== row.sha256) return 'changed ' + row.path;", '');
    break;
  case 'transient':
    code = code.replace("const problem = await publish();", `let missing = false;
  try { await fs.stat(output); } catch(e) { if(e.code !== 'ENOENT') throw e; missing = true; }
  if(missing) {
    await fs.mkdir(output, { recursive: true });
    await fs.rmdir(output);
  } else {
    const draft = path.join(output, '_transient.edit');
    await fs.writeFile(draft, 'intermediate');
    await fs.unlink(draft);
  }
  const problem = await publish();`);
    break;
  case 'public-root':
    code = code.replace("const actual = new Set(await inventory(input));",
      "if (path.basename(input) !== 'raw') return;\n  const actual = new Set(await inventory(input));");
    break;
  default:
    throw Error('Choose no-extra, existence-only, transient, or public-root');
}
const file = path.join(fs.realpathSync(dest), 'publish.mjs');
if (!fs.existsSync(file)) throw Error('Expected an existing candidate created by tools/create-candidate.py');
fs.writeFileSync(file, code);
