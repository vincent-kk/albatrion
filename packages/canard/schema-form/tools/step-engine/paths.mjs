import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The workspace package supplies the product and installed dependencies. */
export const packageRoot = dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));

const toolRoot = dirname(fileURLToPath(import.meta.url));
const local = {
  GATES_ROUTE_BASELINE: 'fixtures/fixed-records/g0-routes.json',
  GATES_BASELINE_RUN: 'fixtures/fixed-records/gates-oracle.json',
  STEP_ENGINE_BR9: 'out/baselines/br9',
  STEP_ENGINE_G0: 'out/baselines/g0',
  STEP_ENGINE_BEFORE_ARRAYS_COPY: 'out/baselines/before-arrays',
  STEP_ENGINE_BEFORE_ARRAYS_BUNDLE: 'out/before-arrays/index.mjs',
  STEP_ENGINE_TEST_BASELINE: '../../agents-workflow/steps/00-floor/records/inputs/cut-plan/branch-baseline-results.tsv',
  STEP_ENGINE_UNIT_BASELINE: 'fixtures/fixed-records/unit-baseline.json',
  STEP_ENGINE_DISTANCE_ROWS: 'fixtures/fixed-records/distance-rows.json',
  STEP_ENGINE_BEFORE_ARRAYS_TIME: 'fixtures/fixed-records/mm3b-time.txt',
  STEP_ENGINE_BEFORE_ARRAYS_COUNTS: 'fixtures/fixed-records/before-arrays-counts',
  STEP_ENGINE_BR9_COUNTS: 'fixtures/fixed-records/br9-counts',
};

const layouts = {
  GATES_ROUTE_BASELINE: 'gates-g0/out/g0-gates.json',
  GATES_BASELINE_RUN: 'gates-sp4s/judge/gates-def/baseline/run.json',
  STEP_ENGINE_BR9: 'gates-br9',
  STEP_ENGINE_G0: 'gates-g0',
  STEP_ENGINE_BEFORE_ARRAYS_COPY: 'mount-merge',
  STEP_ENGINE_BEFORE_ARRAYS_BUNDLE: 'bundles-fixed/mount-merge/index.mjs',
  STEP_ENGINE_EARLIER_BUNDLE: 'stage6/bundles/earlier-engine-41c0ce5b0/index.mjs',
  STEP_ENGINE_REBUILT_BUNDLE: 'ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs',
  STEP_ENGINE_TEST_BASELINE: 'arr-g0/scratchD/base.json',
  STEP_ENGINE_DISTANCE_ROWS: 'arr-d3/scratchD3/distance-rows.json',
  STEP_ENGINE_UNIT_BASELINE: 'gates-sp4s/core-m1/out6d/base.json',
  STEP_ENGINE_BEFORE_ARRAYS_TIME: 'gates-sp4s/out/mm3b-time.log',
  STEP_ENGINE_BEFORE_ARRAYS_COUNTS: 'mount-merge/out',
  STEP_ENGINE_BR9_COUNTS: 'gates-br9/out',
};

/** Resolve a required frozen input and report a single diagnostic for absent data. */
export function requireBaseline(name) {
  const base = process.env.STEP_ENGINE_BASELINES;
  const input =
    process.env[name] ||
    (base && layouts[name] && resolve(base, layouts[name])) ||
    (local[name] && resolve(toolRoot, local[name]));
  if (!input || !existsSync(input)) {
    console.error('Set ' + name + ' to an existing input, or prepare the local baseline as described in README.md.');
    process.exit(2);
  }
  return resolve(input);
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--baseline')
  console.log(requireBaseline(process.argv[3]));
