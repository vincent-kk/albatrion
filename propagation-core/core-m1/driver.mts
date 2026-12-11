// Usage: node --expose-gc --import tsx driver.mts <earlierBundle> <'uncached' | anything> <scenario> <size> <rounds> <outJson>
// Copy of ratio-1210/driver.mts: the second arm (slot name 'rebuilt', so `rebuiltMs`) is the probe engine object
// from engine.ts instead of a loaded bundle; 'uncached' selects the variant that compiles the schema on every create.
// One scenario per process. Reuses the harness's own loadArm, prepareComparison and measureRound
// (worktree albatrion-worktrees/verify), and keeps every round's sample so min and max ratios are visible.
// min-ms rule: 1 ms when a single rebuilt operation exceeds 0.3 s, otherwise 20 ms.
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { prepareComparison } = await import(`${H}/bench/alternating/utils/prepareComparison.ts`);
const { measureRound } = await import(`${H}/bench/alternating/utils/measureRound.ts`);
const { prepareScenario } = await import(
  `${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`
);
const { scenarios } = await import(
  `${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`
);
Object.assign(scenarios, (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/costScenarios.mts')).costScenarios);

const [earlierPath, rebuiltPath, scenario, sizeText, roundsText, out] = process.argv.slice(2);
const size = Number(sizeText);
const rounds = Number(roundsText);
const collect = (globalThis as { gc?: () => void }).gc;
if (!collect) throw new Error('--expose-gc required');

const arms = [
  await loadArm({ name: 'earlier', path: earlierPath }),
  { name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts', sha256: 'probe-source', engine: (await import(process.argv[9] ?? '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/engine.ts'))[rebuiltPath === 'uncached' ? 'probeEngineUncached' : 'probeEngine'] },
];
const settle = arms.find(({ engine }) => engine.settle)?.engine.settle;

// Probe one rebuilt operation (untimed mount) to choose min-ms.
const workload = scenarios[scenario](size);
const run = prepareScenario(workload, arms[1].engine);
if (settle) await settle();
collect();
const t0 = performance.now();
run();
if (settle) await settle();
const probeMs = performance.now() - t0;
const minMs = probeMs > 300 ? 1 : 20;

const comparison = await prepareComparison({ scenario, size }, arms, minMs, collect);
if (comparison.runnable.length < 2) {
  writeFileSync(out, JSON.stringify({ scenario, size, probeMs, unavailable: comparison.unavailable }) + '\n');
  console.log(JSON.stringify({ scenario, size, unavailable: comparison.unavailable }));
  process.exit(0);
}
// Optional 7th argument `cap=<k>`: at most k operations per slot, one pass per round (min-ms is then not enforced).
const cap = Number((process.argv[8] ?? '').replace(/^cap=/, '')) || Infinity;
if (comparison.operations > cap) comparison.operations = cap;
const samples = [];
for (let round = -1; round < rounds; round++) {
  const sample = await measureRound(comparison.workload, comparison.runnable, cap === Infinity ? minMs : 0, comparison.operations, collect);
  comparison.operations = sample.operations;
  if (round < 0) continue;
  const e = sample.durations.get('earlier') / (sample.operations * 2);
  const r = sample.durations.get('rebuilt') / (sample.operations * 2);
  samples.push({ operations: sample.operations, earlierMs: e, rebuiltMs: r, ratio: r / e });
}
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = (s.length - 1) / 2;
  return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
};
const ratios = samples.map((s) => s.ratio);
const result = {
  scenario,
  size,
  minMs,
  rounds,
  probeRebuiltMs: probeMs,
  operationsPerSlot: samples.map((s) => s.operations),
  earlierMs: median(samples.map((s) => s.earlierMs)),
  rebuiltMs: median(samples.map((s) => s.rebuiltMs)),
  ratioMedian: median(ratios),
  ratioMin: Math.min(...ratios),
  ratioMax: Math.max(...ratios),
  samples,
  bundles: arms.map(({ name, path, sha256 }) => ({ name, path, sha256 })),
};
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log(
  [scenario, size, result.earlierMs.toFixed(3), result.rebuiltMs.toFixed(3), result.ratioMedian.toFixed(2),
    result.ratioMin.toFixed(2), result.ratioMax.toFixed(2), `minMs=${minMs}`, `ops=${result.operationsPerSlot.join('/')}`].join('\t'),
);
