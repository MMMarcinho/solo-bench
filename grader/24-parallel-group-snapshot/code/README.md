# Independent scoring

Score the observable behavior of the real Node command, not its scheduler representation. The fixture records worker invocations and the independent loopback IPC gate waits for two distinct child processes before granting both permission to finish. A serial program cannot pass the gate, even if its output values are otherwise correct.

- 15: baseline sequential reads, output propagation, empty string.
- 25: all group readers see the pre-group value even when another member overwrites it; next steps see the committed updates.
- 25: neither a group assignment nor worker args may read a newly created sibling value; the two declaration orders must agree and no later callback runs.
- 25: independent process readiness, unchanged worker input, and exact post-join result.
- 10: worker nonzero status and invalid output stop downstream execution.

The generator-only `private-seed.txt` rotates keys, Unicode data, and worker declaration order. Keep candidate-only fixtures independent of grader files; repository visibility is not formal hidden-evaluation isolation. The subprocess and local gate preflight distinguish infrastructure failure (blocked/null) from candidate behavior. No real service or shell operation is required.

Unified runner calibration: reference and alternative both scored 100 on public and separately seeded inputs. Frozen starter and premature commit scored 50; serial waiting scored 75, losing only the readiness/join criterion. A public-key shortcut scored 100 publicly and 0 on varied data. Malformed evaluator seed produced blocked/null. No model run.
