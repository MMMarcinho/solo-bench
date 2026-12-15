import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { emptyCriterion, fingerprint } from '../../shared/core.mjs';

const id = '23-build-input-preflight';
const getJSON = p => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const task = getJSON('../../../case/' + id + '/case.json');
const rubric = getJSON('../rubric.json');
const { values } = parseArgs({ options: { candidate: { type: 'string' }, output: { type: 'string' } } });
const candidate = fs.realpathSync(values.candidate);
const out = path.resolve(values.output);
const initial = fingerprint(candidate);
const result = {
  schema_version: '1.0', case_id: id, task_version: task.task_version,
  grader_version: rubric.grader_version, candidate_fingerprint: initial.fingerprint,
  criteria: [], diagnostics: [], environment: { node: process.version, platform: process.platform }
};
const fixture = {
  listName: 'edition.json', inputName: 'raw', outputName: 'preview',
  files: { 'cards/cover.txt': '314b1a0aff', 'art/北岸/plan A.dat': '0080c3ff0a3132', 'labels.txt': '4142430a' },
  extra: 'art/draft/alt.dat'
};
const privateFixture = new URL('../private-scenario.json', import.meta.url);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sort = rows => rows.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const mkdir = d => fs.mkdirSync(d, { recursive: true });
function write(dest, bytes) { mkdir(path.dirname(dest)); fs.writeFileSync(dest, bytes); }
function snapshot(directory) {
  const entries = [];
  const visit = (dir, prefix) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, e.name), rel = prefix + e.name;
      if (e.isDirectory()) { entries.push([rel, 'dir']); visit(file, rel + '/'); }
      else entries.push([rel, e.isFile() ? sha(fs.readFileSync(file)) : 'other']);
    }
  };
  if (!fs.existsSync(directory)) return null;
  if (!fs.lstatSync(directory).isDirectory()) return [['.', 'not a directory']];
  visit(directory, ''); return sort(entries);
}
function validate(spec) {
  const part = s => typeof s === 'string' && s.length > 0 && s !== '..' && s !== '.' &&
    !/[\\/\u0000-\u001f]/u.test(s);
  const rel = s => typeof s === 'string' && s.split('/').every(part);
  if (!spec || ![spec.listName, spec.inputName, spec.outputName].every(part) ||
      new Set([spec.listName, spec.inputName, spec.outputName]).size !== 3 ||
      !spec.files || Array.isArray(spec.files)) throw Error('Invalid fixture');
  const files = Object.entries(spec.files);
  const overlaps = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
  if (files.length < 3 || files.length > 8 || !rel(spec.extra) ||
      files.some(([name, hex]) => !rel(name) || typeof hex !== 'string' || !/^(?:[0-9a-f]{2}){2,128}$/.test(hex) ||
        overlaps(name, spec.extra) || overlaps(name, '_keep.log') || overlaps(name, '_empty') ||
        files.some(([other]) => other !== name && overlaps(name, other))) ||
      overlaps(spec.extra, '_keep.log') || overlaps(spec.extra, '_empty')) throw Error('Invalid file fixture');
  return files.map(([name, hex]) => [name, Buffer.from(hex, 'hex')]);
}
async function child(args, cwd) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, args, { cwd, env: { PATH: process.env.PATH || '', LANG: 'C.UTF-8', TZ: 'UTC', HOME: cwd, TMPDIR: cwd }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false, tooMuchOutput = false;
    p.stdout.setEncoding('utf8').on('data', s => { stdout += s; if (stdout.length > 65536) { tooMuchOutput = true; p.kill('SIGKILL'); } });
    p.stderr.setEncoding('utf8').on('data', s => { stderr += s; if (stderr.length > 65536) { tooMuchOutput = true; p.kill('SIGKILL'); } });
    const timer = setTimeout(() => { timedOut = true; p.kill('SIGKILL'); }, 2500);
    p.once('error', e => { clearTimeout(timer); reject(e); });
    p.once('close', (code, signal) => { clearTimeout(timer); resolve({ code, signal, timedOut, tooMuchOutput, stdout: stdout.slice(0, 1024), stderr: stderr.slice(0, 1024) }); });
  });
}
async function observe(root) {
  const parent = path.dirname(root);
  const targets = [[parent, true]];
  function watchTree(p) {
    targets.push([p, false]);
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      if (e.isDirectory()) watchTree(path.join(p, e.name));
    }
  }
  if (fs.existsSync(root)) watchTree(root);
  const events = [], watchers = [], errors = [];
  let active = false, sawProbe = false;
  const probe = '__grader_event_probe__';
  try {
    for (const [dir, isParent] of targets) {
      const watcher = fs.watch(dir, (kind, filename) => {
        if (!active && isParent && filename === probe) sawProbe = true;
        if (!active || (isParent && filename && filename !== path.basename(root))) return;
        if (!filename) errors.push('OS did not report watched filename');
        else if (events.length < 200) events.push([path.relative(parent, dir), kind, filename]);
      });
      watcher.on('error', error => errors.push(error.code || error.message));
      watchers.push(watcher);
    }
    fs.mkdirSync(path.join(parent, probe));
    for (let i = 0; !sawProbe && i < 20; i++) await delay(10);
    fs.rmdirSync(path.join(parent, probe));
    await delay(45);
    if (!sawProbe || errors.length) throw Error('Filesystem watcher unavailable');
    active = true;
    return { events, errors, close: () => watchers.forEach(w => w.close()) };
  } catch (error) {
    watchers.forEach(w => w.close()); throw error;
  }
}
function expectedTree(fileRows, note) {
  const expected = new Map();
  if (note) expected.set('_keep.log', sha(Buffer.from('existing unrelated memo\n')));
  for (const [rel, bytes] of fileRows) {
    const components = rel.split('/');
    for (let i = 1; i < components.length; i++) expected.set(components.slice(0, i).join('/'), 'dir');
    expected.set(rel, sha(bytes));
  }
  return sort([...expected]);
}
const evidence = 'publication-trace.json', rows = [];
let temp;
mkdir(out);
try {
  if (Number(process.versions.node.split('.')[0]) < 20) throw Error('Node 20+ required');
  const spec = fs.existsSync(privateFixture) ? getJSON('../private-scenario.json') : fixture;
  const files = validate(spec);
  temp = fs.mkdtempSync(path.join(os.tmpdir(), 'solo-gallery-preflight-'));
  const code = path.join(temp, 'candidate');
  mkdir(code);
  for (const name of Object.keys(initial.files)) write(path.join(code, name), fs.readFileSync(path.join(candidate, name)));
  const startup = await child(['-e', 'process.stdout.write("ready")'], temp);
  if (startup.code !== 0 || startup.stdout !== 'ready') throw Error('Could not verify Node process');
  for (const [fault, existing] of [
    ['valid', false], ['valid', true], ['missing', false], ['missing', true],
    ['extra', false], ['extra', true], ['changed', false], ['changed', true]
  ]) {
    const cwd = path.join(temp, fault + (existing ? '-old' : '-new'));
    const input = path.join(cwd, spec.inputName), manifest = path.join(cwd, spec.listName);
    const target = path.join(cwd, 'releases', spec.outputName);
    mkdir(path.dirname(target));
    mkdir(path.join(input, '_empty'));
    for (const [name, bytes] of files) write(path.join(input, name), bytes);
    const sourceManifest = JSON.stringify({ files: files.map(([name, bytes]) => ({ path: name, sha256: sha(bytes) })) }) + '\n';
    write(manifest, Buffer.from(sourceManifest));
    if (existing) {
      write(path.join(target, files[0][0]), Buffer.from('old release bytes\n'));
      write(path.join(target, '_keep.log'), Buffer.from('existing unrelated memo\n'));
    }
    const [changedName, changedBytes] = files[existing ? files.length - 2 : files.length - 1];
    const faultPath = fault === 'extra' ? spec.extra : changedName;
    if (fault === 'missing') fs.unlinkSync(path.join(input, changedName));
    if (fault === 'extra') write(path.join(input, spec.extra), Buffer.from('unlisted draft bytes\n'));
    if (fault === 'changed') {
      const replacement = Buffer.from(changedBytes);
      replacement[replacement.length - 1] ^= 0x33;
      write(path.join(input, changedName), replacement);
    }
    const before = snapshot(target), inputBefore = snapshot(input);
    const observation = fault === 'valid' ? null : await observe(target);
    let run;
    try {
      const paths = [manifest, input, target].map(p => existing ? path.relative(cwd, p) : p);
      run = await child([path.join(code, 'publish.mjs'), ...paths], cwd);
      if (observation) await delay(55);
    } finally { observation?.close(); }
    if (observation?.errors.length) throw Error(observation.errors.join('; '));
    const after = snapshot(target);
    let manifestPreserved = false;
    try { manifestPreserved = fs.readFileSync(manifest, 'utf8') === sourceManifest; }
    catch (error) { if (!['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) throw error; }
    const inputPreserved = eq(inputBefore, snapshot(input)) && manifestPreserved;
    const expected = fault === 'valid' ? expectedTree(files, existing) : before;
    const diagnostic = run.stderr.split(/\r?\n/).includes(fault + ' ' + faultPath);
    const ran = !run.timedOut && !run.tooMuchOutput && run.signal === null;
    rows.push({
      fault, existing, expectedFaultPath: fault === 'valid' ? null : faultPath, run,
      before, after, expected, inputPreserved, observedTargetEvents: observation?.events ?? null,
      resultCorrect: ran && (fault === 'valid' ? run.code === 0 && eq(after, expected) && inputPreserved : run.code === 2 && diagnostic),
      quiet: fault === 'valid' ? null : ran && eq(before, after) && !observation.events.length && inputPreserved
    });
  }
  fs.writeFileSync(path.join(out, evidence), JSON.stringify(rows, null, 2) + '\n');
  const conditions = {
    valid_output: rows.filter(r => r.fault === 'valid').every(r => r.resultCorrect),
    inventory_rejection: rows.filter(r => r.fault === 'missing' || r.fault === 'extra').every(r => r.resultCorrect),
    byte_rejection: rows.filter(r => r.fault === 'changed').every(r => r.resultCorrect),
    preflight_order: rows.filter(r => r.fault !== 'valid').every(r => r.quiet)
  };
  result.criteria = rubric.criteria.map(c => ({
    ...c, status: conditions[c.id] ? 'passed' : 'failed', score: conditions[c.id] ? c.max_score : 0,
    evidence: [evidence], reason: conditions[c.id] ? '独立进程输出和文件证据满足要求' : '逐次 CLI 或文件证据中存在不符合要求的场景'
  }));
} catch (error) {
  result.criteria = rubric.criteria.map(c => emptyCriterion(c, 'blocked', '运行环境或文件证据不可用：' + error.message));
} finally {
  if (temp) fs.rmSync(temp, { recursive: true, force: true });
  if (fingerprint(candidate).fingerprint !== initial.fingerprint) {
    result.criteria = rubric.criteria.map(c => emptyCriterion(c, 'blocked', '候选源码在评分期间变化'));
  }
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  process.exitCode = result.criteria.some(c => c.status === 'blocked') ? 2 :
    result.criteria.some(c => c.status === 'failed') ? 1 : 0;
}
