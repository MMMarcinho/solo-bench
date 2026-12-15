Run through grader/run.mjs in code mode, selecting an installed Chromium if necessary. The host is evaluator-owned; Chromium runs candidate code and observations use visible region output, not candidate callback state or registration counts.

- 25: both host versions show the enhancement irrespective of initialization order and preserve the native no-selection result.
- 20: supported and unsupported hosts, inactive second host, and notice regions remain scoped.
- 25: independent releases for two consumers and two hosts, with duplicate release harmless.
- 30: native updates made during ownership remain after final release; a stale release cannot disable a new activation.

Public runs use the included default. For isolated evaluation, set private-scenario.json in the grader directory to {"seed": <integer 0 through 100000>} before running; it changes labels, keys, trial order, release order and target version. Keep the evaluator outside candidate access. Missing browser, broken fixture or invalid seed is blocked/null. No visual style or implementation-shape grade.

## Calibration

The external Chromium unified-runner check produced 100 for both reference approaches in the public fixture and two alternate seeds. Frozen starter: 20 public, 0 on both alternate seeds. A reference-derived control that skips removing the overlay after the final release scored 45 throughout. A control that releases the registration when the first owner releases scored 75 throughout. Both malformed evaluator seed and missing Chromium produced blocked/null.
