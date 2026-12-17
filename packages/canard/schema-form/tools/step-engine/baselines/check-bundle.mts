// Loaded via Node and tsx to verify a timed bundle without including timing in the check.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadBundleArm } from '../core-m1/p6/loadBundleArm.mts';
import { packageRoot } from '../paths.mjs';

const [path, copy, mode] = process.argv.slice(2);
if (!path || !copy || (mode !== undefined && mode !== '--product'))
  throw new Error('Usage: check-bundle.mts BUNDLE COPY [--product]');
const host = process.env.STEP_ENGINE_BASELINE_PACKAGE_ROOT || packageRoot;
const productMarker = 'runRecordOperation';
const copyMarker = mode === '--product'
  ? 'Settlement engine is not bound'
  : 'unsupported: a settlement state of another engine';
const bundle = readFileSync(path, 'utf8');
const entry = readFileSync(resolve(copy, 'processes/calculate/processes/translate/utils/state/readEngineBinding.ts'), 'utf8');
if (!entry.includes(copyMarker) || !bundle.includes(copyMarker))
  throw new Error('The expected source copy did not contribute its engine binding.');
if (bundle.includes(productMarker))
  throw new Error('The historical product entry survived the replacement.');

const fixtures = pathToFileURL(resolve(host, 'src/core/engine/__tests__/scale-table/fixtures/scenarios') + '/');
const { scenarios } = await import(new URL('scenarios.ts', fixtures).href);
const { prepareScenario } = await import(new URL('prepareScenario.ts', fixtures).href);
const arm = await loadBundleArm({ name: 'baseline-source-proof', path });
const run = prepareScenario(scenarios.commit(64), arm.engine);
run();
console.log('PASS engine replacement and one public commit at width 64');
