"""Run on a disposable candidate created by tools/create-candidate.py."""
from pathlib import Path
import sys

candidate, scenario = Path(sys.argv[1]), sys.argv[2]
reference = Path(__file__).resolve().parents[3]/'reference'/'15-board-render-isolation'/'board.js'
code=reference.read_text()
move=next(line for line in code.splitlines() if 'this.scene.style.transform=' in line)
choices={
    'no-motion': (move,''),
    'rerender-camera': (move, move+'\n    for (const [id,card] of this.cards) card.el.replaceChildren(this.renderBody({id,text:card.text}));'),
    'stale-text': ('if(card.text!==row.text)', 'if(card.text===undefined)'),
    'keep-removed': (';this.cards.delete(id)', ''),
    'public-only': ('const incoming=', 'rows=rows.filter(row=>["yellow","orchid","kite","meadow"].includes(row.id));\n    const incoming='),
}
before,after=choices[scenario]
(candidate/'board.js').write_text(code.replace(before,after))
