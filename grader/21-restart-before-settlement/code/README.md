# Verification

Each scenario runs the actual candidate CLI in an isolated copy and records an independent worker's append-only call ledger. A parent process receives an explicit checkpoint over IPC and kills the host (SIGKILL), not the external worker. No readiness sleeps or candidate journal fields are used for scoring; a recursive byte-change check confirms durable workspace activity before the two prelaunch stops. Visible result JSON, actual exit/signal, completion-file lifecycle and external invocation counts jointly form the evidence.

- 15 normal settlement: two IDs, correct response then repeated launch with no duplicated external action.
- 20 safe preparation: stop before intent, then the request can run once.
- 25 unconfirmed intent: no worker had run in one case and one ran without a receipt in another. Neither may launch after recovery, including a second restart.
- 25 recovery from completion: externally committed receipt at crash, later arrival after review, and already settled result after receipt rotation. Each requires original value and single dispatch.
- 15 receipt verification: worker exits cleanly but no trusted completion is available. Wrong key/digest, neighbor, partial mark, empty value or invalid JSON cannot settle.

The repository is public: an optional evaluator-owned `private-scenario.json` at the grader root overrides the public names, digest, result, and malformed variants. Keep the real grader and its private fixture off the candidate machine; only give it the frozen starter and instructions. This is a safe process-crash test, not a power-loss, hostile-worker, or exactly-once guarantee. The preparation implementation is deliberately open-ended; only the declared checkpoint and resulting dispatch are observed.

Run through the repository's `grader/run.mjs`. This case uses POSIX process signals and Node.js 20+, with no browser or package dependency.

Calibration with the unified runner: both a per-request journal and an append-log/async reference scored 100 on public and separate evaluator input. The frozen starter scored 0. Replaying when a receipt is missing scored 35; blocking prepared requests, 80; forgetting settlement when a receipt is rotated, 75; accepting an otherwise valid receipt from a different request, 85. A public-prefix shortcut fell from 100 to 0 with different evaluator values. Invalid evaluator input produced blocked/null, not a candidate penalty. These are fixture runs, not agent scores.
