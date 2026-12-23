# Verification

The code adapter launches actual Chromium against an isolated local HTTP fixture. It serves the frozen fixture or validated private evaluator inputs, then captures rendered screenshot colors in two unobstructed parts of each row's actual colored background. Near-edge, intermediate and interior contrast samples distinguish a continuous fade, no fade, persistent fade, or flat overlay; the test does not inspect gradients, CSS classes, observer APIs or implementation source. The unchanged inner samples also reject substantial color loss away from the edges. Geometry independently establishes visible content, row heights, order and rail scroll ownership.

- **15 exact fit:** first render with exactly enough available height, then resize to underfill. Both visible endpoints remain legible.
- **25 edge direction:** a different initial viewport contains overflowing content. Actual mouse wheel moves through top, middle, bottom and back to top, and the observed fade directions follow the real scroll boundaries.
- **25 content change:** a held local response adds an image whose height wasn't known to the page. Verify it actually decodes and increases its row; at unchanged scrollTop the bottom hint appears. Removing the image clears both hints again. No manual scroll/refresh between growth and observation.
- **20 viewport change:** reduce height and width without a scroll; follow the now-overflowing endpoint; enlarge to the exact-fitting viewport. Actual computed rail height, row order and rendered pixels are checked.
- **15 ordinary controls:** use a real wheel to place the next row at the faded top; pointer-click within the visually faded region of its mark button and drag-select visible text in another row. Check the button's toggle, selection text, rail position and unchanged rows.

The evaluator can replace the default developer example with a validated `private-scenario.json` next to `rubric.json`. Use isolated evaluator copies with different ink colors, record counts, record identities and heights, initial/rotated viewport and clip distance, late image size/target and actual wheel displacement. Do not supply grader code or private input files to a tested agent. The checked-out public repository is not a confidential evaluation boundary.

Run from the repository root (make a fresh candidate first):

```sh
python3 tools/verify-source.py --case 56-overflow-edge-readability
node grader/run.mjs --case 56-overflow-edge-readability --mode code \
  --candidate /tmp/swatch-candidate --output /tmp/swatch-result \
  --chromium /path/to/chromium
```

`observations.json` and PNG screenshots are direct evidence. Missing/unavailable Chromium, invalid evaluator inputs, corrupt or unavailable screenshots and candidate mutation do not receive an apparently complete score. Product failures at the defined entrypoint can fail a criterion; the browser engine, fixture availability and screenshot decoding are not product requirements. The measurements cover the declared white background and finite synthetic Chromium scenarios, not physical devices, arbitrary color themes or visual accessibility generally.

## Calibration

Both correct controls received 100 on the public fixture and two independently parameterized evaluator fixtures with actual Chromium. The starter received 15, preserving native interaction but not visual feedback. The single-end control received 55, scroll-event-only 55, rail-size-only observer 75, a correct-paint overlay that intercepts the pointer 85, and constant opacity without a gradient 30. The public-total shortcut obtains 100 on the published example but only 75 and 15 on the two varied fixtures. Thus the differing input path is a meaningful check of the published contract rather than an additional hidden requirement. Missing Chromium and rejected malformed evaluator input produce blocked/null. These are scorer controls, not scores of evaluated models.
