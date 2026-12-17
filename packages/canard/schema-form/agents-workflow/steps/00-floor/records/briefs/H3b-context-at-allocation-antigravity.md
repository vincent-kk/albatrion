# Task: allocate the form with the context the runtime holds (repair of 28C-03)

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

Read `agents-workflow/steps/00-floor/records/H3-CONTEXT-GATE.md` first: it is the diagnosis this repair follows. The direction below is the coordinator's decision and differs from both options of that report in where the repair sits.

## The rule to establish

The engine allocates a form at its first operation, whatever that operation is. **At that moment it takes the context the runtime holds.** Before the form exists the engine holds no context of its own; after it exists, the context changes only through the context operation, as the model says.

Why this rule and not a patch per entry: before the engine was moved into this branch (`4bb23ea84`), the binding was created lazily at the first operation and read `runtime.context` there, so every entry behaved alike. The move attached the binding when the form is built, captured the context at that time, and added a forward of `root.runtime.context` to the mount entry only (`settle/entries/utils/inputs/settleFieldNodeMount.ts:20`). A first operation that is a write therefore runs with the context captured at construction, and the engine then publishes that stale value over `runtime.context`. In the product the two values are equal, because the context is given when the form is built; the difference shows wherever the runtime's context is set between construction and the first operation, which the engine's own tests do. One rule at the place where the form is allocated removes the special case instead of adding a second one.

## What to do

1. **Document first.** State the rule in the `DETAIL.md` of the fractal that owns the entries (the repository rule: the document changes before the code). Korean, present tense, with the failure it prevents.
2. **Find every read of the engine's context that happens before the first operation** (from `attachEngineBinding` and `createPropagationEngine` to `allocateForm`). If anything reads it before the form is allocated (admission, compilation, a first evaluation), stop and report that read with its file and line: the rule above assumes there is none.
3. **Repair at the allocation.** The form is allocated with `runtime.context` as it is at the first operation, for every kind of first operation. Remove what the rule makes unnecessary: the forward that only the mount entry has, and the context captured when the binding is attached if nothing else needs it. No check is added to the path of later operations; the read happens once, where the form is allocated.
4. **Prove it.**
   - `settle gate calculation > 28C-03 context slot supplies @ independently of host extras` fails before the change and passes after it, for the reason the diagnosis names. Show both runs.
   - A check that the runtime's context is not overwritten by a first write: `settle.delivery-watch-index.test.ts` passes today while the overwrite happens. Add one assertion, in the test file of the fractal that owns the entries, that after a first write the runtime's context is still the one assigned before it; show it failing before the change and passing after.
   - `dispatch.all-failures.test.ts`: the two rows listed as `OBSERVATION` for `derived` and `visible`. Report whether each still fails and why. A row whose case now passes is removed from `tools/step-engine/lists/failing-tests.tsv` with the reason in the report; a row that still fails stays.
   - `yarn test:engine` (expected: exit 0; report every key if not), `yarn test:engine --isolate` with the same states, `zsh tools/step-engine/harness/standingChecks.sh h3b --without-baselines` (40 of 40), `zsh tools/step-engine/harness/rungates.sh h3b` (2,146 scenes, 7,512 endpoints, no difference), `yarn lint`, `yarn typecheck`.
5. **Do not edit any existing test's setup or expectation** to make it pass. If a test passes only when its setup changes, report the test and both behaviors.

## Constraints

- Another worker builds a speed harness under `bench/speed/`; do not touch it. Heavy commands run one at a time, and before `yarn test:engine`, the standing checks and the scene judge, ask the coordinator and wait, so they do not overlap that worker's timing runs.
- You may change: the engine files named by the diagnosis and by step 2, the owning fractal's `DETAIL.md`, one test file for the added assertion, and rows of the expected-failure list as step 4 says.
- Do NOT commit, push, stash or reset. The coordinator commits after review.
- `git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc.
- When the change passes only by narrowing the rule, by editing an expectation, or by touching a file this brief does not name, stop, report it, and continue with what does not depend on the answer.

## Deliverable

Write `agents-workflow/steps/00-floor/records/H3b-CONTEXT-REPAIR.md` in Korean (headings, commands, paths and identifiers stay in English): the rule and where it now lives, the reads found in step 2, the change with file and line references, each proof of step 4 with its before and after, any row removed from the list, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
