// Usage (from the verify package dir, one cell per process):
//   node --expose-gc --import tsx --import p5/register.mjs driver5.mts <earlierBundle> <arm: core | earlier2> <scenario> <size> <rounds> <out.json>
// Check D. Arm 'core': the product source with the probe's entries (p5/sourceArm.mts), so the timed operation is the
// same public call the bundle arms time. Arm 'earlier2': a second load of the earlier bundle (calibration, A/A).
// Reuses the harness's loadArm, prepareComparison and measureRound. Operations per slot: capped at 500; a cell whose
// earlier operation is under 0.1 ms (judged on the warm-up round) runs 1,000 per slot. 1 warm-up + <rounds> rounds.
import { writeFileSync } from 'node:fs';

const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { prepareComparison } = await import(`${H}/bench/alternating/utils/prepareComparison.ts`);
const { measureRound } = await import(`${H}/bench/alternating/utils/measureRound.ts`);
const { sourceArm } = await import('../p5/sourceArm.mts');
// Probe 6b check D: the probe's cost scenarios (active-toggle, branch-switch, object-item-insert...) merged into the
// harness's scenario map at runtime, as driver.mts does (no harness file changes).
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
Object.assign(scenarios, (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/costScenarios.mts')).costScenarios);

const [earlierPath, armKind, scenario, sizeText, roundsText, out] = process.argv.slice(2);
const size = Number(sizeText);
const rounds = Number(roundsText);
const collect = (globalThis as { gc?: () => void }).gc;
if (!collect) throw new Error('--expose-gc required');
if (armKind === 'core' && !(globalThis as any).__p5counters) throw new Error('core arm needs p5/register.mjs');

const arms = [
  await loadArm({ name: 'earlier', path: earlierPath }),
  armKind === 'earlier2' ? await loadArm({ name: 'earlier-calibration', path: earlierPath }) : sourceArm('core'),
];
const names = arms.map((a: any) => a.name);
const comparison = await prepareComparison({ scenario, size }, arms, 20, collect);
if (comparison.runnable.length < 2) {
  writeFileSync(out, JSON.stringify({ scenario, size, unavailable: comparison.unavailable }) + '\n');
  console.log(JSON.stringify({ scenario, size, unavailable: comparison.unavailable }));
  process.exit(0);
}
// Optional 7th argument `ops=<k>`: a fixed count per slot (used to rerun a cell whose earlier operation measured under 0.1 ms).
const forced = Number((process.argv[8] ?? '').replace(/^ops=/, '')) || 0;
let operations = forced || Math.min(comparison.operations, 500);
const samples: { operations: number; earlierMs: number; armMs: number; ratio: number }[] = [];
for (let round = -1; round < rounds; round++) {
  const sample = await measureRound(comparison.workload, comparison.runnable, 0, operations, collect);
  const e = sample.durations.get(names[0]) / (sample.operations * 2);
  const r = sample.durations.get(names[1]) / (sample.operations * 2);
  if (round < 0) {
    if (!forced && e < 0.1) operations = 1000;
    continue;
  }
  samples.push({ operations: sample.operations, earlierMs: e, armMs: r, ratio: r / e });
}
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = (s.length - 1) / 2;
  return (s[Math.floor(m)] + s[Math.ceil(m)]) / 2;
};
const ratios = samples.map((s) => s.ratio);
const result = {
  scenario, size, arm: armKind, rounds,
  operationsPerSlot: samples.map((s) => s.operations),
  earlierMs: median(samples.map((s) => s.earlierMs)),
  armMs: median(samples.map((s) => s.armMs)),
  ratioMedian: median(ratios), ratioMin: Math.min(...ratios), ratioMax: Math.max(...ratios),
  samples,
  arms: arms.map(({ name, path, sha256 }: any) => ({ name, path, sha256 })),
};
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log([scenario, size, armKind, result.earlierMs.toFixed(4), result.armMs.toFixed(4), result.ratioMedian.toFixed(3),
  result.ratioMin.toFixed(3), result.ratioMax.toFixed(3), `ops=${result.operationsPerSlot.join('/')}`].join('\t'));
