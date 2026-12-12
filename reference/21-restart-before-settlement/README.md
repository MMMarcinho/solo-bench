# Reference

Overlay `host.mjs` onto a fresh candidate workspace. A record is replaced by rename before the IPC checkpoint, so killing the host does not undo the last committed transition. Only an empty/prepared record may dispatch. A separate completion receipt, not the worker exit status, settles an intent. A final journal retains the result after receipt rotation. This models abrupt **process** termination, not filesystem survival across a power failure.

`append-only-host.mjs` is an alternate reference using per-request events in a shared append log and an asynchronous worker. Copy it as `host.mjs` to run it via the same entry point. It assumes the stated serial invocation and tests termination at the declared barriers.
