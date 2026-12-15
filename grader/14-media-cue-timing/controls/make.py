"""Run on a disposable candidate created by tools/create-candidate.py."""
from pathlib import Path
import sys

candidate, scenario = Path(sys.argv[1]), sys.argv[2]
reference = Path(__file__).resolve().parents[3]/'reference'/'14-media-cue-timing'/'timing.py'
code = reference.read_text()
choices = {
    'fixed-rate': ('c * sample_rate','c * 48000'),
    'fixed-grid': ('c * fps','c * 24'),
    'late-both': ('c *','(c + 0.12) *'),
}
before,after=choices[scenario]
(candidate/'timing.py').write_text(code.replace(before,after))
