import { requireBaseline } from '../paths.mjs';
import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory): node --import tsx counts-earlier-mounts.mts <sizes comma list>
// Earlier engine (41c0ce5b0), scenario load-defaults: total bundle call counts (precise coverage, settle drained,
// same filter as profile-1210/counts.mts) of the FIRST and the SECOND mount of the same schema object per size.
// A large drop on the second mount would indicate a compiled-schema cache across mounts.
import { Session } from 'node:inspector/promises';

const PKG = localPath(new URL('../../..', import.meta.url));
const { loadArm } = await import(`${PKG}/bench/alternating/utils/loadArm.ts`);
const { scenarios } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);

const arm = await loadArm({
  name: 'earlier',
  path: requireBaseline('STEP_ENGINE_EARLIER_BUNDLE'),
});
const settle = arm.engine.settle as undefined | (() => Promise<void>);
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
for (const size of process.argv[2].split(',').map(Number)) {
  const run = prepareScenario(scenarios['load-defaults'](size), arm.engine);
  const totals: number[] = [];
  for (let mount = 0; mount < 3; mount++) {
    if (settle) await settle();
    await session.post('Profiler.takePreciseCoverage');
    run();
    if (settle) await settle();
    const { result } = await session.post('Profiler.takePreciseCoverage');
    totals.push(
      result
        .filter((s) => s.url.includes('alternating-bundles'))
        .flatMap((s) => s.functions)
        .filter((fn) => fn.functionName)
        .reduce((sum, fn) => sum + (fn.ranges[0].count || 0), 0),
    );
  }
  console.log(`earlier load-defaults n=${size}: mount 1 / 2 / 3 calls ${totals.join(' / ')}`);
}
