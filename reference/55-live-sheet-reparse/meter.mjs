let work = 0;
export function takeWork() { const out = work; work = 0; return out; }
export function inspect(line) {
  work++;
  const i = line.indexOf(':');
  if (i < 1) return null;
  const name = line.slice(0, i);
  const count = line.slice(i+1);
  return /^[a-z][a-z0-9-]*$/.test(name) && /^(0|[1-9][0-9]{0,3})$/.test(count)
    ? { name, count: Number(count) } : null;
}
