# Scope and baselines

The frozen starter incorrectly treats every invocation as fresh and considers a zero worker exit code sufficient. This legacy behavior intentionally fails safe recovery. Abrupt host-process termination is exercised locally; handling external workers that are hostile, concurrent invocation, filesystem/power failure, platform-specific durability, and distributed delivery are outside the task.
