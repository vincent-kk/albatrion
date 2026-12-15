# Task: build the speed measurement of step 00 and take the baseline

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

Build what `agents-workflow/steps/00-floor/records/H2-SPEED-DESIGN.md` designs, with the changes below, then measure the present engine against the base engine and leave the record. Read the design whole before starting; it is the specification. Where this brief and the design differ, this brief wins.

## Why

Step 00 keeps "the code speed is measured against" as one of its four results (`agents-workflow/steps/00-floor/README.md`, Goal and Work 3). The same measurement is repeated after every feature a later step restores, so it must be one command, give the same items every time, and be short enough to be run.

## Changes to the design (decided by the coordinator)

1. **One home.** All of it lives under `bench/speed/`: preparing the bundles, the adapters, the scenario catalog and its expectations, the runner, the record validation and the comparison. Nothing is added under `tools/step-engine/` or spread over `bench/distEngine/` and `bench/alternating/`; reuse code from those by importing it or by moving the small piece you need, and say which. The package rule stands: the harness imports product code only as the built bundles, and nothing is exported from the package for its sake.
2. **Scope for step 00 is time and correctness.** Build work orders 1 to 5, 7 and 8. Work order 6 (instruction counters and retained memory) belongs to step 05; leave the record format able to carry those values and build nothing for them now.
3. **The Node in use.** Both sides are built and measured with the Node this machine runs, and the record states its version. Do not install or pin another Node.
4. **A small environment record.** Machine model, CPU, core count, memory, OS, Node and V8 versions, flags, and the load average before and after each cell. No thermal, swap or power sensors. Keep the same-bundle control (A/A) on the four core cells and the noise rule that comes from it.
5. **A simple cache key.** Commit, lockfile hash, recipe version, Node version. A cache entry that fails its check is rebuilt, never repaired.
6. **Three modes.** `focus` (one or a few named cells, for use while working), `standard` (widths 64, 256 and 1,024), `full` (adds 4,096). Report the measured wall time of each; the design's 30 to 120 minutes is an estimate.

7. **The engine itself, without React (Vincent).** The official series does not go through `Form`, React or jsdom. Each side is measured at the engine's own entry: building the node tree from a schema and value, mounting it, and calling the node operations (set value, the array methods, batch, reset, context change, validate) directly. The design calls this boundary `binding-diagnostic-v1` and keeps it for step 05; it becomes the only series now, and the `public-v1` series through `Form` is not built. Because the package does not export tree creation, reach it the way `bench/distEngine/` already does: a copy of the built bundle with the needed entry exposed, never a change to the product's exports. Record the hash of the product bundle and of the copy, and expose the same entry on both sides so neither does extra work. The scenarios of the catalog stay as they are where they do not depend on React; say which ones change or drop out.
8. **A short run (Vincent).** The design's 30 to 120 minutes is too long to be run after every feature. The budget is: `focus` within 1 minute, `standard` within 10 minutes, `full` within 20 minutes, bundles already built. Reach it by what the engine boundary saves and by fewer rounds or a shorter minimum sample time, and report the noise bound the shorter run gives. If a budget cannot be met without the same-bundle control leaving its bound, report the trade with numbers instead of exceeding the budget silently.

9. **Two engines only, and no verdict (Vincent).** The comparison is the present engine against the base engine, nothing else: the step-model pair is not built. The tool measures and reports; it does not judge. Drop the design's stop rules, target ratios and the exit code that depends on them. Vincent sets a target after reading the first results, so the record and the printed summary show the ratios, their spread and the noise bound, and leave the conclusion to the reader. The exit code says only whether the measurement is complete and valid.

Everything else in the design holds, in particular: both sides are measured from their built bundles; the ratio is the present engine over the base engine at the fixed tag commit, with the step-model tag as an optional second pair; a scenario a side refuses is recorded as refused with its refusal name and never as a time; a pair is divided only after both sides showed the same values; expectations are written from the model and the decisions, not taken from either engine's output; and the harness proves which bundle it measures by a deliberate slowdown in a copy of one bundle.

## Preconditions

- While you build, another worker diagnoses one test and runs single test files in this workspace. Writing code, building the bundles and checking correctness may proceed beside it. Any number that goes into a record or decides a noise bound (the same-bundle control, the slowdown proof, pilot timings you report) is taken only when nothing else runs: ask the coordinator before those runs and wait for the answer. Your own heavy commands run one at a time.
- The baseline record is taken on a clean commit after the full run of Work 2. If that run has not happened when the harness is ready, stop after work order 7, report, and wait for the coordinator.
- Tag bundles are built outside the repository (the design's cache under `~/Library/Caches/`), from `git archive` of the tag commit; this checkout's HEAD is never changed and no worktree is created.

## What you may and may not change

- You may create files under `bench/speed/`, update the `bench/` paragraph of the package `CLAUDE.md` and `agents-workflow/tools/README.md` to name the command, add `package.json` scripts for the modes, and write records under `agents-workflow/steps/00-floor/records/speed/`.
- You may not change product source, the public exports, any test or expectation, or the existing tools; a scenario that cannot be expressed through the public entry is reported, not worked around.
- Do NOT commit, push, stash or reset. The coordinator commits after review.
- When a step passes only by narrowing what it measures or by touching a file this brief does not name, stop, report it, and continue with what does not depend on the answer.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Use the tool's own flags to choose a directory (`yarn --cwd`). Save long output by running the command bare and processing it in a separate call. Use `$TMPDIR` for scratch files. Never use `sudo`.

## Deliverable

Write the report to `agents-workflow/steps/00-floor/records/H2b-SPEED-BUILD.md` in Korean (headings, commands, paths and identifiers stay in English): three lead lines (the commands and their measured wall times, how many of the 32 operations each side serves and how many are refused by name, the largest risk), one section per work order with the proof command and its result, the slowdown proof in both directions, the same-bundle control and the noise bound it gives, the baseline table of ratios, every place you departed from the design and why, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
