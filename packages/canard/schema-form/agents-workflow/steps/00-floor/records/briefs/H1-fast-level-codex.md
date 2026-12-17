# Task: measure the engine's behavior tests and propose a faster test level below them

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

This task ends with a measured proposal and a working prototype of the selection. It does not rename, move, edit or delete any test, and it changes no configuration. Vincent decides on the proposal; a second task applies it.

## Why

`TESTPOLICY.md` (repository root) splits the tests into four groups: behavior, workload, scaling, limits. Behavior is meant to run "at every working step", but a behavior run takes about 20 minutes, so it is not run after each edit, and a break is found long after the edit that caused it. The engine (`src/core/engine/`) is about to receive a large number of changes.

Vincent wants one more level below behavior, for the engine first: fast enough to run after changing one line, and broad enough to pass over the engine's core functions. The slow cases are cut out of this level; they stay where they are and keep running at the stages `TESTPOLICY.md` already names.

Target: the whole engine level finishes in 60 seconds of wall time on this machine from a cold start (`--cache false` or equivalent), 30 seconds if reachable. Report what is reachable and what it costs in coverage; do not bend the measurement to hit the number.

## Read first

- `/Users/Vincent/Workspace/albatrion/TESTPOLICY.md` (whole file, 54 lines).
- `vitest.testGroups.ts` and the `test` section of `vite.config.ts`: how `SCHEMA_FORM_TEST_GROUP` narrows each Vitest project, and which projects exist (unit, render, storybook, react18, production).
- The package `CLAUDE.md`, sections "Commands" and "Fractal Contracts in This Package" (where tests live), and the repository `CLAUDE.md`, section "Verification Discipline".
- `tools/step-engine/README.md` and the header row of `tools/step-engine/lists/failing-tests.tsv`.

## Facts already established

- `src/core/engine/` holds 993 test files: 415 under `settle/`, 330 under `__tests__/`, 131 under `blueprint/`, 61 under `validation/`, 55 under `write/`, and 21 in the remaining areas. 83 of them carry a group word (29 workload, 29 scaling, 25 limits); the other 910 are behavior files. The whole package has 1,590 test files under `src/`.
- A group is named by the word before `.test` in the file name; `selectTestGroup` in `vitest.testGroups.ts` turns it into include and exclude globs.
- Chosen files run with `node ../../../node_modules/vitest/vitest.mjs --run --project unit <files>` from the package directory.
- Many tests fail on purpose on this branch. The engine refuses forms it does not serve yet (`JSONSchemaError`, code `UnknownJsonSchema`), and the tests of those forms are kept failing until a later step serves them. `tools/step-engine/lists/failing-tests.tsv` lists the 3,579 expected failures by project, file and test title, and `tools/step-engine/bin/check-failing-set` fails when a suite run's failing set differs from the list. Two consequences for this task:
  1. A fast level is useful only if it is green when nothing is broken. State how your proposal achieves that (members chosen among tests that pass now, or a comparison against the list, or something else), and what happens to the level as later steps turn expected failures into passes.
  2. The list is keyed by file path. A proposal that renames test files must say how many rows of the list it rewrites.
- `@winglet/common-utils` was rebuilt on this tree today; the other workspace dependencies were built on 12-14. If an import fails, rebuild the dependency named in the error (`yarn workspace <name> build`) and say so in the report.
- No other worker is running. Run heavy commands one at a time.

## What to do

1. **Measure where the 20 minutes go.** Run the behavior group once for the engine files with a reporter that records per-file and per-test durations (for example `--reporter=json --outputFile=<path under $TMPDIR>`), for each project that runs engine tests. Report the wall time, Vitest's own breakdown (transform, setup, collect, tests, environment, prepare), the number of files and tests per project, the distribution of file durations (how many files under 100 ms, 100 ms to 1 s, 1 s to 10 s, over 10 s), the 30 slowest files and the 30 slowest tests with their durations, and the same totals per engine area (`blueprint`, `settle/propagation/*`, `settle/publish`, `settle/entries`, `write`, `validation`, `__tests__` and the rest). Say whether the time is in a few slow tests, in many medium ones, or in fixed cost per file (import and transform), because the remedy differs.
2. **Compare the mechanisms that could define the level.** At least these four, each with what it changes in the repository, what it does to `failing-tests.tsv`, to the CI plan (`scripts/ci/`, which partitions the discovered unit files of schema-form), and to `selectTestGroup`:
   - a new group word in the file name, in line with the existing three;
   - the reverse: a group word that takes the slow behavior files out, leaving the plain name fast;
   - a list or glob manifest that selects members without renaming anything;
   - Vitest's own selection by change (`vitest related <files>`, `--changed`): measure it for three engine source files of your choice from different areas, and say how many test files it selects and how long it takes.
   Say which of these combine (for example a fixed fast level plus selection by change).
3. **State a membership rule.** `TESTPOLICY.md` places every test by a rule a person can apply while writing a new test (a field count). The new level needs a rule of the same kind: what a test must be to belong, in words that decide a new test without measuring it, plus the measured bound that checks the rule afterwards (as the field-count recorder checks the existing groups). A hand-picked list with no rule behind it is not a proposal.
4. **Build the candidate set under your recommended rule and prove its time.** Do it without touching the repository: a file list under `$TMPDIR` passed to the Vitest command is enough. Run it three times from a cold start and report each wall time and the file and test counts. If it contains tests of the expected-failure list, say how many and how the run is still read as green or red.
5. **Show what it covers.** A table with one row per engine area and per core function (form construction and refusal, gates and conditions, arrays, injection, references and recursion, derived values, defaults, virtual groups, value writes and batches, validation routing and scheduling, navigation, record publication), naming the member files that cover it, and marking the rows with no member. Name what the level deliberately does not cover.
6. **Show that it catches breaks.** Make at least eight one-line faults in engine source files, one at a time, spread over different areas (for example an inverted condition, an off-by-one in a queue rank, a skipped install, a wrong comparison). For each: run the candidate set, record whether it went red, which test caught it and the wall time, then undo the fault before the next one. Report the faults the level missed and whether the full behavior files of that area catch them. Undo each fault with `git restore -- <that one file>` and confirm with `git status --porcelain` that nothing under `src/` remains changed; the last line of this section in your report is that command's output after the final fault.
7. **Draft the policy text.** The paragraphs and table rows `TESTPOLICY.md` would gain (group table, placing a new test, commands, when each group runs), written as a draft inside your report, not into `TESTPOLICY.md`.
8. **List the decisions that are Vincent's.** The level's name, the time bound, the mechanism, whether it extends beyond the engine, and anything else you could not settle from the repository. One line each, with your recommendation and its reason.

## What you may and may not change

- You may write: your report, scratch files under `$TMPDIR`, and run output under `tools/step-engine/out/` (ignored by git).
- You may edit engine source files only as the temporary faults of step 6, each undone before the next.
- Do not rename, move, edit or delete any test file, fixture, `vite.config.ts`, `vitest.testGroups.ts`, `package.json`, `TESTPOLICY.md`, any file under `scripts/ci/`, or `tools/step-engine/lists/`.
- Do not weaken, skip or delete an assertion to make a number look better. A probe that cannot find what it measures is reported as failed.
- Do NOT commit, push, stash or reset; apart from the `git restore` of step 6, do not change the working tree through git. The coordinator commits after review.
- A decision this brief does not cover stops you: report it, do not guess.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Shape output with the tool's own flags; save long output by running the command bare and processing it in a separate call. A `node .../vitest.mjs` call may take environment variables and redirection. Use `$TMPDIR` for scratch files. Never use `sudo`. Do not create git worktrees or change the current checkout's HEAD.

## Deliverable

Write the report to `agents-workflow/steps/00-floor/records/H1-FAST-LEVEL.md` in Korean (headings, commands, paths and identifiers stay in English): one section per step above, in that order, then a closing section that separates what you ran, what you only read, and what you did not check. Lead the report with three lines: the reachable wall time, the recommended mechanism and rule, and the largest risk. Report done with `worker_done`, summarizing in a few lines.

Expected effort: about 90 minutes, of which one behavior run of the engine is roughly 20.
