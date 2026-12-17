# Task: diagnose why a child guarded by a context gate does not appear (settle.gates 28C-03)

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

This task finds a cause and says what kind of failure it is. It does not repair anything.

## The failure

`yarn test:engine` exits 1 on exactly one case that is not in the expected-failure list:

`src/core/engine/settle/__tests__/settle.gates.test.ts`, `settle gate calculation > 28C-03 context slot supplies @ independently of host extras`.

The form has a gate that reads the form context (`@`). The form is admitted, the context is set, a write goes through, and the child the gate guards is not there: `expected undefined to be defined`. The case, its schema, operations and values are described in section 6 of `agents-workflow/steps/00-floor/records/H1c-APPLY.md`.

Before commit `e4eefcdd3` forms like this were refused when built, with the refusal name `gate`, so the test counted as "not served yet". That commit restored a judgment lost when the engine was moved into this branch (`hasCompleteExpressionReads` admits a static member chain on the context, such as `@.enabled`); its cause report is `agents-workflow/steps/00-floor/records/A1-CAUSE.md`. Since then the form is admitted and the test fails on a value.

## The question

Step 00 separates two kinds of failing test (`agents-workflow/steps/00-floor/README.md`, Goal): a feature the engine does not serve yet, which must fail by a named refusal, and a behavior that is broken. Which is this one?

Answer one of:

1. **The engine is wrong.** The form is one the engine is meant to serve, and it computes the wrong result. Name the mechanism: which code decides the gate, what it reads for `@`, when, and why the guarded child is absent. Say whether the fault came from the move into this branch (compare with the original outside the repository where a copy exists: `tools/step-engine/settle/` is the engine as it was before the move, and `tools/step-engine/core-m1/` holds replaced files), from commit `e4eefcdd3`, or from a later commit (`git log e4eefcdd3..HEAD -- src/core/engine` lists them).
2. **The form should still be refused.** The admission judgment lets through a form whose gate the engine cannot serve yet. Name what distinguishes this form from the ones `e4eefcdd3` was right to admit (the four standing checks `gateContextAssertions`, `gateContextCounts`, `gateContextProof`, `guardSeedAdmissionProbe` pass on admitted context gates), and which step of `agents-workflow/steps/` owns serving it.
3. **The test expects something the decisions do not say.** Then quote the decision or model sentence (`agents-workflow/behavior/DECISIONS.md`, `src/core/engine/assets/MODEL.md`) and say what the test should expect.

Check what the independent reference interpreter (`src/core/engine/__tests__/step-reference/`) gives for the same schema and operations, and what the scene judge's admitted context scenes cover, and say whether they agree with the test's expectation.

## How to work

- Reproduce first: run the one test file (`node ../../../node_modules/vitest/vitest.mjs --run --project unit src/core/engine/settle/__tests__/settle.gates.test.ts` from the package directory) and show the failure.
- Trace by reading and by small runs, not by guessing from names. A temporary log line or a scratch script under `$TMPDIR` is fine; remove every temporary edit and end with `git status --porcelain` showing nothing of yours under `src/`.
- Another worker is building a speed harness under `bench/speed/` in this workspace. Do not touch that directory, and run nothing heavier than single test files and the four standing checks named above (one at a time: `zsh tools/step-engine/harness/standingChecks.sh diag <name>`).
- Do not repair, do not edit a test or an expectation, do not edit the expected-failure list. Do NOT commit, push, stash or reset.
- `git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc.
- If the answer needs a decision about behavior that the decisions and the model do not contain, stop there and state the question with the two concrete outcomes.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H3-CONTEXT-GATE.md` in Korean (headings, commands, paths and identifiers stay in English): the answer in one line (which of the three, and the cause), the reproduction, the mechanism with file and line references, what the reference interpreter gives, whether other tests are affected by the same cause (search for forms with a context-reading gate among the passing and the listed tests), a fix specification a worker could apply (where, what, and the check that fails before and passes after) or the refusal rule that should apply, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
