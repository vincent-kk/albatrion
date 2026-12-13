# Test policy

This file is the home of how `@canard/schema-form` tests are grouped by purpose, where a new test goes and which group runs at each stage of work. Other documents point here.

## Groups

Every test file belongs to one group, named by the word before `.test` in its file name. A file without a group word is a behavior file.

| Group | File name | Holds |
| --- | --- | --- |
| behavior | `name.test.ts(x)` | Every function and every assertion of a correct value, on the smallest form that shows it: fewer than 64 fields. Fast. |
| workload | `name.workload.test.ts(x)` | A simple function on a form of 64 to 256 fields. |
| scaling | `name.scaling.test.ts(x)` | A form of more than 256 fields, or one scenario run over several widths for its trend. All widths of one scenario stay in one scaling file. |
| limits | `name.limits.test.ts(x)` | A case whose function is a limit: the settlement budget of 64, the origin volume budget of 512, the supplied recursive depth of 512, and any case that must spend up to a limit before it fails or passes on a form of 64 fields or more. |

Why the groups exist: behavior runs at every working step, so it must stay fast; workload, scaling and limits cost minutes and run at fixed points (see When each group runs). A value checked only in a slow group is checked too rarely, so behavior keeps every function and every correct value.

A budget refusal shown on a form of fewer than 64 fields (for example a loop that stops after 64 evaluations of a three-field form) costs no more than a behavior test and stays in behavior. Behavior keeps a case of a limited function only where the function is shown without reaching a limit of 64 fields or more.

## Placing a new test

1. Write the case on the smallest form that shows the behavior and put it in the behavior file of the fractal it verifies.
2. If the case needs 64 fields or more, put it in the workload, scaling or limits file of the same base name beside the behavior file, by the table above. A scaling case that measures a trend keeps all its widths in one file.
3. If the slow case asserts a value, also write the same assertion on a small form in the behavior file, unless a behavior case already asserts it.
4. Setup used by two group files of one base name moves to a fixture beside them (`fixtures/<name>.setup.ts` in the same `__tests__/`); it is not copied. Mock registrations (`vi.mock`, `vi.hoisted`) and variables a test reassigns stay in each test file.

## How the field count is checked

A test-only recorder counts the fields of every form a test mounts or solves: the native recorder counts live field occurrences at the `propagate` Solve boundary, and the reference interpreter passes through its `step`. Setting `SCHEMA_FORM_FIELD_COUNT_LOG=<file>` registers `src/core/engine/__tests__/field-count/installFieldCount.ts` as a setup file of the unit and render projects; it appends, per test file, the largest field count of the file and of each test, and the tests whose Solve stopped at a budget. A behavior file whose largest count is 64 or more, a workload file outside 64 to 256, or a scaling file at 256 or fewer that is not a width table is a placement error. The recorder sees no form that a test builds without a Solve (a mocked node, a direct call of a helper); such a file is placed by reading.

## Commands

Run from `packages/canard/schema-form`:

```bash
yarn test:behavior   # behavior files of every project, storybook included
yarn test:workload
yarn test:scaling
yarn test:limits
yarn test            # every group
```

The scripts set `SCHEMA_FORM_TEST_GROUP`, which `vitest.testGroups.ts` reads to narrow the include and exclude globs of each Vitest project in `vite.config.ts`. A named group leaves the storybook project out. To run the behavior files of one change, pass their paths: `node ../../../node_modules/vitest/vitest.mjs --run --project unit <files>`. `SCHEMA_FORM_TEST_PROFILE` and `SCHEMA_FORM_SCALE_RANGE` keep their meaning inside every group.

## When each group runs

| Stage | Runs |
| --- | --- |
| A working step | The behavior files of what changed. |
| A piece's commit | behavior + workload + limits. |
| A unit landing into the trunk, before a speed measurement, at pre-release, and at once when a form's field count moves between 64 and 256 | scaling as well, that is every group. |

The widest affected test run that the Verification Discipline of `CLAUDE.md` requires before a commit of product code is, for a piece's commit, behavior + workload + limits of the affected workspaces; for a landing into the trunk, a speed measurement or a release, every group. CI runs every group in every tier.

