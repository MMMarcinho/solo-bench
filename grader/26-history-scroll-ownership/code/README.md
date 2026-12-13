# Verification

The grader serves the candidate locally and observes real Chromium positions. It uses actual pointer interaction to send and wheel, plus fixture events for background updates. The evaluator holds a local image response until its scenario is ready, then verifies that the image decoded. It never dispatches a fake wheel or assigns the candidate's scroll position; evaluation initiates only the surrounding page's initial offset.

- 20 latest send: the initial archive update is inert; two rapid new notes in a single group keep their identity and the second gets the rail anchor.
- 15 smooth travel: multiple measurable intermediate positions with no jump past and rebound to the endpoint. No fixed easing curve.
- 15 active growth: late image increases height above the target while a background memo below it does not steal the anchor.
- 25 reader hold: observe an in-flight position where implementation provides one, then deliver a real up-wheel (instant motion is penalized separately). The rail moves to an interior older row; subsequent stream and late media leave that row at its observed offset.
- 10 re-arm: a new deliberate send after reading follows again.
- 5 rail only: document offset stays constant during passive and programmed movement.
- 10 reduced motion: same target lands quickly, without tracked intermediate motion.

The public fixture is a developer example, not a secret. A grader-owned `private-scenario.json` changes identifiers, viewport, row heights, marker size and wheel magnitude. Expose the published contract and starter only to the candidate. These observations cover the tested Chromium geometry and playback, not Safari or hardware.

```sh
node grader/run.mjs --case 26-history-scroll-ownership --mode code \
  --candidate /tmp/dispatch-candidate --output /tmp/dispatch-result --chromium /path/to/chromium
```

Both references scored 100 on the public and evaluator-owned scenarios. The frozen starter scored 5. Keeping the first note by group ID lost only latest-send (80), instant movement only smooth-travel (85), ignoring growth only active-growth (85), ignoring wheel only reader-hold (75), and never returning control to the sender only re-arm (90). A public-ID shortcut fell from 100 to 5 when the evaluator changed the fixture. Missing Chromium was blocked/null.
