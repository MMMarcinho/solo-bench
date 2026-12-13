# Independent browser grader

Use the repository's unified `grader/run.mjs` with Playwright Chromium already installed. No network access or candidate package install is needed; the grader serves the candidate's static files and synthetic posts locally in Chromium. An optional evaluator-mounted `private-scenario.json` at the grader root supplies the same declared data contract with different zones, instants and IDs. Grader and fixture stay out of the candidate environment.

- **30 local labels:** exact visible labels in order, across local calendar, new year, and 23/25-hour daylight-saving transitions.
- **10 absolute times:** the actual `time` element exposes both the complete local timestamp and the exact input instant in the specified attributes.
- **25 foreground rollover:** no early change at the observed pre-midnight sample; correct labels by +2 seconds. One browser tab crosses two successive midnights so a correct first timer plus a fixed 24-hour repeat cannot pass.
- **20 tab return:** wall time jumps forward without firing timers, then a synthetic visibility transition makes the same page visible. This is a deterministic suspension model, not an OS suspension test.
- **15 mounted continuity:** same row, time and detail elements with their original text, focus and expanded state; no workspace navigation or extra data fetch through the same rollover trajectories.

The independent oracle uses explicit IANA fields and civil-date ordinals. The two references use local date getters with exact one-shot midnight timers, and a separate bounded polling implementation with Intl display fields. Browser startup, exact synthetic clock and non-integral time zone plumbing are checked before candidate grading. Missing Chromium or invalid evaluator fixture is blocked/null rather than candidate failure.

Calibration via the unified runner: both references scored 100 on public and evaluator-owned held-out inputs. Frozen starter and elapsed-time-only labels scored 25, mount-only 55, fixed 24-hour repeat 75, no visibility recovery 80, and replacing time nodes instead of retaining them 85. These are grader calibration scores, not coding agent results.
