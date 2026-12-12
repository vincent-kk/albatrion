// Proof of engine replacement and one untimed public commit operation at 64 fields.
import { readFileSync } from 'node:fs';
import { loadBundleArm } from './loadBundleArm.mts';

const PKG = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const [path, copy] = process.argv.slice(2);
const text = readFileSync(path, 'utf8');
const copyMarker = 'unsupported: a settlement state of another engine';
const productMarker = 'runRecordOperation';
const copyEntry = readFileSync(`${copy}/settle/entries/utils/state/readEngineBinding.ts`, 'utf8');
const productEntry = readFileSync(`${PKG}/src/core/engine/settle/entries/utils/inputs/runRecordOperation.ts`, 'utf8');
if (!copyEntry.includes(copyMarker) || !text.includes(copyMarker))
  throw new Error(`Missing copy-only error string: ${copyMarker}`);
console.log(`PASS copy marker: ${copyMarker}`);
if (!productEntry.includes(productMarker) || text.includes(productMarker))
  throw new Error(`Replaced product entry survived: ${productMarker}`);
console.log(`PASS product marker absent: ${productMarker}`);
const { scenarios } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const arm = await loadBundleArm({ name: 'core-proof', path });
const run = prepareScenario(scenarios.commit(64), arm.engine);
run();
console.log('PASS functional: commit=64 preparation + one operation');
