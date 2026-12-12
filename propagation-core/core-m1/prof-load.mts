// Usage (from the verify schema-form package dir): node --cpu-prof --cpu-prof-interval 50 --cpu-prof-dir <dir> --import tsx prof-load.mts [engine.ts] [loads=300]
// Check D: load-defaults at 1,024 with the graph cache off, repeated so the sampler sees enough of one load.
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const F = `${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios`;
const { scenarios } = await import(`${F}/scenarios.ts`);
const { probeEngineUncached } = await import(process.argv[2] ?? '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/engine.ts');
const w = scenarios['load-defaults'](1024);
const loads = Number(process.argv[3] ?? 300);
for (let i = 0; i < 20; i++) probeEngineUncached.create(w.schema, w.initialValue);
const t0 = performance.now();
for (let i = 0; i < loads; i++) probeEngineUncached.create(w.schema, w.initialValue);
console.log(`loads=${loads} ms/load=${((performance.now() - t0) / loads).toFixed(3)}`);
