From the repository root:

```sh
node grader/run.mjs --case 57-exact-argv-record --mode code --candidate <dir> --output <new-dir>
```

Node 20+ required. No dependencies, credentials or network. The evaluator copies the candidate into an isolated temporary directory, creates synthetic stores outside the candidate, and launches actual Node subprocesses with individual argv elements (not shell interpolation). Successful stdout is parsed as one JSON object and must match the independently constructed expected receipt and complete persisted data. Failure requires a completed nonzero exit, empty stdout, informative stderr and original bytes unchanged, even if there was no initial file. Evidence records each trial. Missing subprocess support/invalid evaluator configuration is blocked/null, not a candidate score; candidate crashes, timeouts and incorrect output are behavioral failures.

- 15 exact default literals (spaces, multiple words in one argv element, Unicode, punctuation).
- 25 normal option placement/forms (both options in different positions, one explicit option and one default).
- 15 end-of-options marker and option-like positionals.
- 25 invalid grammar/arity/value/duplicate/unknown arguments, no write to an old or absent store.
- 20 fresh-process update/append/default reset with unrelated records preserved in order.

Each criterion awards all its points only if all its trials pass. The evaluator can use a private `private-scenario.json` containing an integer `seed` between 1 and 99999999 to change values and ordering. Keep private seed and grader out of candidate input. The public contract, not a hidden feature or preferred parser library, defines acceptance. No noncontractual source matching.

Calibration through the unified runner on Node 24: both independent references score 100 on the public scenario and two additional held-out seed sets, with the frozen starter at 15 for each. On all three scenario sets the negative controls score 30 if trailing options are ignored after the second positional, 60 if the option terminator is ignored, 75 if extra words are joined into a note, 75 if an error still creates an absent store, and 80 if duplicate keys are appended rather than updated. An invalid evaluator seed is blocked/null. These are local controlled implementations, not measured agent outcomes.
