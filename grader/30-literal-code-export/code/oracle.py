import json
import sys
from markdown_it import MarkdownIt, __version__
if __version__ != '3.0.0':
    raise SystemExit('Evaluator requires markdown-it-py==3.0.0')
tokens = MarkdownIt('commonmark').parse(sys.stdin.read())
out = []
for t in tokens:
    if t.type == 'fence':
        out.append(dict(kind='block', text=t.content, info=t.info))
    elif t.type == 'inline' and t.level == 1:
        xs = t.children
        if len(xs) == 1 and xs[0].type in ('code_inline','text'):
            out.append(dict(kind='inline' if xs[0].type == 'code_inline' else 'paragraph', text=xs[0].content))
        else:
            out.append(dict(kind='other', text=t.content))
    elif t.type not in ('paragraph_open','paragraph_close'):
        out.append(dict(kind='other', text=t.type))
print(json.dumps(out))
