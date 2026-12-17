# Task: apply the test run rule of step 00

Repository: /Users/Vincent/Workspace/albatrion, branch `v2/step-00-baseline` (current workspace). Package: `packages/canard/schema-form` (below, paths are relative to it unless absolute).

The measuring and the choice are done. This task applies them. It moves tests between files and renames files; it never deletes a test, changes an expectation, or thins a case.

## Read first

- `agents-workflow/steps/00-floor/README.md`, sections "Goal" and "Work 1" and "Work 2" (Korean): what the rule is for and what was decided.
- `agents-workflow/steps/00-floor/records/H1b-FAST-LEVEL-FOLLOWUP.md`, sections 3, 4 and 6: the nine slow files, the split between isolated and shared execution with its reproduction code, the three groups, and the single exit code.
- `/Users/Vincent/Workspace/albatrion/TESTPOLICY.md`, `vitest.testGroups.ts`, the `test` part of `vite.config.ts`, the `scripts` of `package.json`, `tools/step-engine/bin/check-failing-set`, and the repository `CLAUDE.md` section "Verification Discipline".

## What was decided

- Three groups, read from the word before `.test` in the file name: unmarked (run after every edit), `workload` (run at a piece's commit), `scaling` (run at a landing and before a speed measurement). `limits` is merged into `workload` for the whole package.
- Only slow files carry a mark. A file goes to `workload` when it holds a field count of 64 to 256, a case that spends up to a limit, a replay of the whole operation history of 100 or more generated seeds against the reference step, or a recursive reference expanded to its first refusal.
- The per-edit run is every unmarked unit test file under `src/core/engine/`, read as green or red by one exit code against the expected-failure list.
- Membership is never a stored list of paths and never depends on where a file sits.

## What to do

1. **Record the starting point.** Before any change, collect the test cases of every Vitest project (files, cases, and the key `check-failing-set` builds for each case) and keep the result under `$TMPDIR`. Every later step is checked against it.
2. **Split the nine slow engine files** (rows 9 to 12, 14, 15 and 25 to 27 of the table in section 3 of the follow-up report). In each file, the cases that are the sweep or the recursive growth move, unchanged, to a new file named with the `workload` word; the hand-written single-scene cases stay in the original file under its original name, so their keys in `tools/step-engine/lists/failing-tests.tsv` do not change. A file that holds nothing but sweep cases is renamed whole with `git mv`. Where a `.workload` file of the same base name already exists, put a word naming the role before the group word (for example `referenceTemplates.recursiveGrowth.workload.test.ts`); a file name carries one group word. Shared setup follows rule 4 of "Placing a new test" in `TESTPOLICY.md`. Fix what refers to a moved case: imports between test modules (`readings/referenceRecursion.test.ts` imports other test modules), snapshots, and the path column of the rows of `failing-tests.tsv`.
3. **Merge `limits` into `workload`.** Rename every `*.limits.test.ts(x)` of the package with `git mv`, resolving name collisions as in step 2, and update `vitest.testGroups.ts`, the `package.json` scripts, every caller of the `limits` group (search `scripts/ci/`, the root and package `CLAUDE.md`, `TESTPOLICY.md`, the documents under `agents-workflow/` outside `archive/` and `records/`), and the rows of `failing-tests.tsv`.
4. **Check that nothing was lost.** Collect again as in step 1. The set of cases per project must be the same set, with only file paths changed for the cases you moved. Report the before and after counts and the list of moved keys.
5. **Add the per-edit command** as a `package.json` script named `test:engine`, implemented where the package keeps its test tooling (follow the nearest existing convention and say which). It must:
   - discover the unmarked unit test files under `src/core/engine/`, or under a path given as an argument, at run time;
   - decide at run time, by reading the files, which of them run isolated: a file that calls `vi.mock`, `vi.doMock`, `vi.unmock`, `vi.hoisted` or `vi.resetModules`, or that reaches, directly or through the modules it imports, a module that registers an engine observer or installs a mock of its own (the follow-up report names the four helpers found today; detect them by what they do, not by a list of their names), and any file the scan cannot resolve;
   - run the isolated files with Vitest's default isolation and the rest with `--no-isolate`, both on the threads pool, one process after the other;
   - fail when a discovered file did not run, when a case is skipped that was not skipped before, or on an unhandled error;
   - compare the failing cases with the rows of `failing-tests.tsv` that belong to the discovered files, in both directions, reusing the key functions of `check-failing-set`: a failure outside the list is red, and so is a listed case that passes. Where a row carries a refusal name, the failure must show that name, and a timeout is red;
   - exit 0 for green, 1 for any difference, 2 for an empty selection, and print the differing keys;
   - take `--isolate` to run every file isolated, which is the form a piece's commit uses.
6. **Bring the list to the tree for the files the command covers.** For each listed case that now passes in the engine unit run (the follow-up report counts 24 in the unmarked files and 29 over all), read why it passes, say so in the report, and remove its row. Do not remove a row whose case passes in one run and times out in another; report those separately with their durations and do not change any timeout.
7. **Rewrite `TESTPOLICY.md`** for the three groups: the table, the one-sentence definition of each, placing a new test, the commands, and when each runs (per edit: `yarn test:engine`, and the part's own files by path; a working step: the affected behavior files of every project; a piece's commit: behavior with full isolation plus workload; a landing, before a speed measurement, pre-release, and when a form's field count crosses a group boundary: every group). Keep the document's present-tense style and its statement of why the groups exist. Update the commands the package `CLAUDE.md` lists.
8. **Prove the result.** Run `yarn test:engine` three times from a cold start and report each wall time and the exit code. Run it once with `--isolate` and show that every case has the same state as in the shared run. Then repeat the eleven one-line faults of section 5 of the follow-up report, one at a time, each undone with `git restore -- <that one file>` before the next: for each, the exit code, the number of new failures and one witness. Run `yarn lint` and `yarn typecheck` for the package.

## What you may and may not change

- You may change: test files only by moving cases and renaming files; `vitest.testGroups.ts`, `vite.config.ts` and `package.json` scripts; the new runner; `TESTPOLICY.md`; the documents and CI callers named in step 3; `tools/step-engine/lists/failing-tests.tsv` only as steps 2, 3 and 6 say.
- You may not: delete, skip or edit a test case or an assertion; change a timeout; edit engine source except as the temporary faults of step 8; add a stored list of test paths; use `it.fails`.
- Do not run the whole package suite; that run is the next task. Heavy commands run one at a time.
- Do NOT commit, push, stash or reset; apart from `git mv` and the `git restore` of step 8, do not change the working tree through git. The coordinator commits after review.
- When a step passes only by narrowing what it does, by editing an expectation, or by touching a file this brief does not name, stop, report both values or the file, and continue with what does not depend on the answer.

## Command constraints in this environment

`git`, `yarn`, `npm` are run as the only command in their shell call: no pipes, no `cd`, no `VAR=x` prefix, no heredoc, no `; echo $?`. Shape output with the tool's own flags; save long output by running the command bare and processing it in a separate call. A `node .../vitest.mjs` call may take environment variables and redirection. Use `$TMPDIR` for scratch files. Never use `sudo`. Do not create git worktrees or change the current checkout's HEAD.

## Deliverable

Write the report to `agents-workflow/steps/00-floor/records/H1c-APPLY.md` in Korean (headings, commands, paths and identifiers stay in English): three lead lines (the wall time and exit code of the per-edit run, how many files and cases moved, the largest remaining risk), one section per step above, a proposal of how an expected-failure mark could follow a moved file (the list is keyed by path today) with what each option would change, and a closing section that separates what you ran, what you only read, and what you did not check. Report done with `worker_done`, summarizing in a few lines.
