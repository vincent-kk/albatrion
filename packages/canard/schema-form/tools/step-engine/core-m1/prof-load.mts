import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory): node --cpu-prof --cpu-prof-interval 50 --cpu-prof-dir <dir> --import tsx prof-load.mts [engine.ts] [loads=300]
// Check D: load-defaults at 1,024 with the graph cache off, repeated so the sampler sees enough of one load.
const H = localPath(new URL('../../..', import.meta.url));
const F = `${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios`;
const { scenarios } = await import(`${F}/scenarios.ts`);
const { probeEngineUncached } = await import(process.argv[2] ?? localPath(new URL('./engine.ts', import.meta.url)));
const w = scenarios['load-defaults'](1024);
const loads = Number(process.argv[3] ?? 300);
for (let i = 0; i < 20; i++) probeEngineUncached.create(w.schema, w.initialValue);
const t0 = performance.now();
for (let i = 0; i < loads; i++) probeEngineUncached.create(w.schema, w.initialValue);
console.log(`loads=${loads} ms/load=${((performance.now() - t0) / loads).toFixed(3)}`);
