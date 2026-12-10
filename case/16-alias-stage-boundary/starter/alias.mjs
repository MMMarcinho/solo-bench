// Route a request to its rewritten logical key, not to a disk path.
export function rewrite(request, rules) {
  for (const {from, to} of rules) {
    if (request.startsWith(from)) return to + request.slice(from.length);
  }
  return request;
}
