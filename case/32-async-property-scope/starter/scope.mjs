export async function withTemporary(target, key, value, callback) {
  const old = target[key];
  target[key] = value;
  const result = await callback();
  target[key] = old;
  return result;
}
