# Run locally

Node.js 20 or newer on a POSIX host. No dependencies, account, or network. From the candidate directory:

```sh
mkdir -p sample-space
node host.mjs sample-space example-request.json example-worker.mjs
```

Use an empty workspace for a fresh request. The example worker is supplied and records real invocations. The grader supplies its own worker; do not rely on sample values. The evaluator uses a Node IPC channel and SIGKILL to reproduce an ungraceful host-process stop, not an OS/power failure.
