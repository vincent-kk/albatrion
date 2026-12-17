import { fileURLToPath as localPath } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadBundleArm } from '../core-m1/p6/loadBundleArm.mts';

const pkg = localPath(new URL('../../..', import.meta.url));
const fixtures = pkg + '/src/core/engine/__tests__/scale-table/fixtures/scenarios/';
const { prepareScenario } = await import(fixtures + 'prepareScenario.ts');
const { scenarios } = await import(fixtures + 'scenarios.ts');
const [bundle, output] = process.argv.slice(2);
let source = readFileSync(bundle, 'utf8');
const probes = [
  ['const map = instantiate(state, graph, null, -1, 0);', 'globalThis.recordReceiver("state-allocation", state);'],
  ['function collectOutcome(engineState, state, scope) {', 'globalThis.recordReceiver("state", state); globalThis.recordReceiver("scope", scope);'],
  ['const reading = buildReading(engineState, state, id, ref);', 'globalThis.recordReceiver("reading", reading);'],
];
for (const [anchor, probe] of probes) {
  const offset = source.indexOf(anchor);
  if (offset < 0 || source.indexOf(anchor, offset + anchor.length) >= 0)
    throw new Error(`Expected one receiver probe anchor: ${anchor}`);
  source = source.replace(anchor, anchor.startsWith('function') || anchor.includes('buildReading')
    ? `${anchor}\n${probe}` : `${probe}\n${anchor}`);
}
const path = `${output}/shape-instrumented.mjs`;
writeFileSync(path, source);
const { engine } = await loadBundleArm({ name: 'shape', path });
const printMap = new Function('receiver', '%DebugPrint(receiver);');
let phase = '';
Object.assign(globalThis, {
  recordReceiver(kind: string, receiver: object) {
    if (phase === 'mount' ? kind !== 'state-allocation' : phase !== 'operate') return;
    console.log('MAP', kind);
    printMap(receiver);
  },
});
const workload = scenarios.commit(64);
for (let operation = 0; operation < 16; operation++) prepareScenario(workload, engine)();
for (let operation = 0; operation < 40; operation++) {
  phase = 'mount';
  const run = prepareScenario(workload, engine);
  global.gc!();
  phase = 'operate';
  run();
  phase = '';
}
