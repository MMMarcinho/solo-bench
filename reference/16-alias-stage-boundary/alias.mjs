export function rewrite(key, rules) {
  for (const rule of rules) {
    if(key===rule.from) return rule.to;
    if(rule.kind!=='literal' && key.startsWith(rule.from+'/'))
      return rule.to+key.slice(rule.from.length);
  }
  return key;
}
