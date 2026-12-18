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
};

const layouts = {
  GATES_ROUTE_BASELINE: 'gates-g0/out/g0-gates.json',
  GATES_BASELINE_RUN: 'gates-sp4s/judge/gates-def/baseline/run.json',
  STEP_ENGINE_BR9: 'gates-br9',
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
