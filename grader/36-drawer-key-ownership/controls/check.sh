#!/usr/bin/env bash
set -euo pipefail
id=36-drawer-key-ownership
root=$(cd "$(dirname "$0")/../../.." && pwd)
cd "$root"
test "$#" = 1 || { echo 'usage: controls/check.sh /path/to/chromium'; exit 2; }
chromium=$1
w=$(mktemp -d)
trap 'rm -rf "$w"' EXIT
run() {
  local candidate=$1 output=$2 expected=$3
  node grader/run.mjs --case "$id" --mode code --candidate "$candidate" --output "$output" --chromium "$chromium" >"$output.log" || true
  node --input-type=module - "$output/result.json" "$expected" <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
const r=JSON.parse(fs.readFileSync(process.argv[2]));
console.log(r.score.final_score,r.criteria.map(x=>x.id+':'+x.status).join(' '));
assert.equal(String(r.score.final_score),process.argv[3]);
JS
}
run "reference/$id/main" "$w/main" 100
run "reference/$id/alternate" "$w/alternate" 100
python3 tools/create-candidate.py --case "$id" "$w/starter" >/dev/null
run "$w/starter" "$w/baseline" 50
for entry in visible-is-enough:70 take-over-picker:70 return-first-opener:80 unfiltered-cycle:80; do
  name=${entry%:*}; score=${entry#*:}
  cp -r "reference/$id/main" "$w/$name"
  python3 "grader/$id/controls/mutate.py" "$w/$name" "$name"
  run "$w/$name" "$w/$name-result" "$score"
done
