"""Run on a disposable candidate created by tools/create-candidate.py."""
from pathlib import Path
import sys

candidate, scenario = Path(sys.argv[1]), sys.argv[2]
reference = Path(__file__).resolve().parents[3]/'reference'/'16-alias-stage-boundary'/'alias.mjs'
code=reference.read_text()
choices={
    'exact-only': ("    if(rule.kind!=='literal' && key.startsWith(rule.from+'/'))\n      return rule.to+key.slice(rule.from.length);\n",''),
    'raw-prefix': ("rule.kind!=='literal' && key.startsWith(rule.from+'/')", "key.startsWith(rule.from)"),
    'reverse-order': ('of rules','of [...rules].reverse()'),
    'public-only': ('of rules) {','of rules) {\n    if(!["#","./pin","/visual","n","@field/paint","/track","/track/nest/cell","/chain","declared"].includes(rule.from)) continue;'),
}
before,after=choices[scenario]
(candidate/'alias.mjs').write_text(code.replace(before,after))
