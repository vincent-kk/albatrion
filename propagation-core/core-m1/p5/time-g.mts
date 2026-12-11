// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs time-g.mts <scenario> <size> <ops>
// Probe 5c diagnosis: harness-shaped timing without the inspector (gc before each op), with the probe's own
// accumulators (globalThis.__p5t, filled by entries.mts when present) reported per operation.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [scenario, sizeText, opsText] = process.argv.slice(2);
const engine = sourceArm('core').engine;
const workload = scenarios[scenario](Number(sizeText));
const collect = (globalThis as any).gc;
const t: Record<string, number> = ((globalThis as any).__p5t = {});
for (let i = 0; i < 300; i++) prepareScenario(workload, engine)();
for (const k of Object.keys(t)) t[k] = 0;
const ops = Number(opsText);
let wall = 0;
for (let i = 0; i < ops; i++) {
  const run = prepareScenario(workload, engine);
  collect();
  if (process.argv[5] === 'nowtest') { const a = performance.now(); for (let k = 0; k < 20; k++) performance.now(); t.now20 = (t.now20 ?? 0) + performance.now() - a; }
  const s = performance.now();
  run();
  wall += performance.now() - s;
}
console.log(JSON.stringify({ scenario, size: Number(sizeText), wallUsPerOp: +(wall * 1000 / ops).toFixed(2), ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, +(v * 1000 / ops).toFixed(2)])) }));
