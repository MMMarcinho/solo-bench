"""Apply one intentionally wrong simplification to a copy of reference main."""
from pathlib import Path
import argparse
p = argparse.ArgumentParser()
p.add_argument('candidate', type=Path)
p.add_argument('mutation', choices=['visible-is-enough','take-over-picker','return-first-opener','unfiltered-cycle'])
a = p.parse_args()
f = a.candidate / 'ownership.mjs'
s = f.read_text()
edits = {
 'visible-is-enough': (
    "if (portal?.dataset.owner===drawer.id && !portal.closest('[inert]') &&\n        portal.checkVisibility({visibilityProperty:true}) && active.checkVisibility({visibilityProperty:true})) return;",
    "if ([...document.querySelectorAll('[data-portal]')].some(el=>el.checkVisibility({visibilityProperty:true}))) return;"),
 'take-over-picker': (
    "if (portal?.dataset.owner===drawer.id && !portal.closest('[inert]') &&\n        portal.checkVisibility({visibilityProperty:true}) && active.checkVisibility({visibilityProperty:true})) return;",
    "if (portal?.dataset.owner===drawer.id && event.key!=='Escape') return;"),
 'return-first-opener': (
    "      closeDrawer();", "      closeDrawer();\n      document.querySelector('[data-open]').focus();"),
 'unfiltered-cycle': (
    'const list=drawerButtons().filter(usable);','const list=drawerButtons();'),
}
before,after = edits[a.mutation]
assert s.count(before) == 1, 'Use an unmodified copy of the primary reference'
f.write_text(s.replace(before,after,1))
