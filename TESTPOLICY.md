# Test policy

This file is the home of how `@canard/schema-form` groups tests by purpose, where a new test goes and which group runs at each stage of work. Other documents point here.

## Groups

A group word immediately before `.test` sets a file's group wherever it lives. An unmarked file belongs to behavior. Only slow files carry a group word.

| Group | File name | Definition |
| --- | --- | --- |
| behavior | `name.test.ts(x)` | Every function and every assertion of a correct value, on the smallest form that shows it, ordinarily fewer than 64 fields. |
| workload | `name.workload.test.ts(x)` | A form of 64 to 256 fields, a case that spends up to a limit, a sweep that replays the whole operation history of at least 100 generated seeds against the reference step, or recursive reference growth through its first refusal. |
| scaling | `name.scaling.test.ts(x)` | A form of more than 256 fields or a scenario that runs over several widths to measure its trend. |

`workload` and `scaling` files get 120 seconds per test in every Vitest project so suite load does not cut short the slow cases. Unmarked files keep their project defaults of 5 seconds for Node and jsdom and 15 seconds for the Storybook browser. The shorter behavior limit exposes cases that have grown slow enough to move to a marked file.

Behavior files run by path after each edit, so each stays fast. Workload and scaling cost more and run at fixed points. A value checked only in a slow group is checked too rarely, so behavior keeps every function and every correct value. A cheap refusal on a small form belongs in behavior when it shows the boundary without spending the budget to get there.

## Placing a new test

1. Put the case on the smallest form that shows the behavior in the unmarked file of the fractal it verifies.
2. Put a costly case in the workload or scaling file beside the behavior file. Keep all widths of a trend in the same scaling file. If the group file name is taken, name the distinct role before the group word.
3. If the slow case asserts a value, cover that same assertion on a small form in behavior unless a behavior case already covers it.
4. Move setup used by two group files of one base name to a fixture beside them (`fixtures/<name>.setup.ts` in the same `__tests__/`). Mock registrations (`vi.mock`, `vi.hoisted`) and variables a test reassigns stay in each test file.
5. A test that walks a table of answers, such as `tools/model-scenes/answers.jsonl`, takes it in parts of a fixed number of forms with `divideForms` (`src/core/engine/__tests__/fixtures/divideForms.ts`) and closes with a test that every form was judged once. Each step adds forms to these tables: parts make a larger table more cases, where one case over the whole table grows until it exceeds the limit. A file that walks the whole boundary table outlasts a CI job, because jobs divide files and not cases: it takes its forms through `takeTableShare` and stands in `tableFiles` of `scripts/ci/helpers/plan/helpers/partitionSchemaFormUnitFiles.mjs`, so that every unit job runs it on a share. Without `SCHEMA_FORM_TABLE_SHARE`, as in a local run, it judges the whole table.

## How the field count is checked

A test-only recorder counts the fields of every form a test mounts or solves. The native recorder counts live field occurrences at the `propagate` Solve boundary, and the reference interpreter passes through its `step`. Setting `SCHEMA_FORM_FIELD_COUNT_LOG=<file>` registers `src/core/engine/__tests__/field-count/installFieldCount.ts` as a unit and render setup file. It appends the largest field count per file and test, along with tests that stop at a budget. Read the cases alongside the counts when placing a sweep, a budget case or a width table. Place cases that never enter Solve by reading their input and behavior.

## Commands

Run from `packages/canard/schema-form`.

```bash
yarn test:engine
yarn test:engine src/core/engine/<path>
yarn test:engine --isolate
yarn test:behavior --project <name> <files>
yarn test:behavior --isolate
yarn test:workload
yarn test:scaling
yarn test --run
```

`test:engine` discovers unmarked unit files and compares their failures and refusal names against the expected-failure ledger. It returns 0 for a match, 1 for a difference and 2 for an empty selection. It isolates files that can alter module state and files with an unresolved import scan, then runs the rest with shared modules. `--isolate` fully isolates the selected files.

The group scripts set `SCHEMA_FORM_TEST_GROUP`, which `vitest.testGroups.ts` uses to narrow the project globs in `vite.config.ts`. Storybook runs with behavior and the full suite. `SCHEMA_FORM_TEST_PROFILE` and `SCHEMA_FORM_SCALE_RANGE` keep their meaning inside every group.

## When each group runs

| Stage | Runs |
| --- | --- |
| After every edit | The part's own test files by path, for the engine `yarn test:engine src/core/engine/<path>`. |
| A commit | The tests of what it changes: the affected behavior files in every applicable project. A change of calculated values also compares the affected forms with the model's answers. |
| Before a pull request, before a speed measurement, at pre-release, or whenever a form crosses a field-count group boundary | Every group, once, with full isolation, including `yarn test:engine --isolate`. |

A commit does not wait for the slow groups, because waiting for them at every commit costs more time than finding a late failure once: commits hold one cause each, so the failing one can be found. The pull request does wait: it opens only after every group passed on its last commit. CI runs every group in every tier. A pull request spreads the unit files over several jobs by their measured times, so a new slow file needs a line in `testMilliseconds` of the same script.

### Reading a red CI

CI knows no list of expected failures, so a shard is red while the engine still refuses forms that a later step serves. Compare its failures with what is known before you look for a cause; one that is not known is new.

- `@canard/schema-form`: the [expected-failure ledger](packages/canard/schema-form/tools/engine-tests/lists/failing-tests.tsv), by project, file and title.
- The plugins of antd5 and antd6: one case of `roundFour.rangePanelBrowse.test.tsx` in each, with `virtualGroup at #; not served by the engine yet`. The ledger cannot hold them, because its checker reads the files of one package. No other plugin has a known failure.
