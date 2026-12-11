// Usage (from the verify package dir): node --import tsx --import p5/register.mjs calls-b.mts <sizes>
// Probe 5c item 2b: V8 precise-coverage call counts of one load-defaults on the core arm, per field: the product's
// Blueprint construction (files under engine/blueprint and engine/utils/nodeIdentity) in total, and getTemplateKey,
// resolveNodeTypes, readNodeType with their files' other functions (closures, helpers they call).
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const engine = sourceArm('core').engine;
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
for (const size of process.argv[2].split(',').map(Number)) {
  const run = prepareScenario(scenarios['load-defaults'](size), engine);
  run(); // warm
  const run2 = prepareScenario(scenarios['load-defaults'](size), engine);
  await session.post('Profiler.takePreciseCoverage');
  run2();
  const { result } = await session.post('Profiler.takePreciseCoverage');
  const byFile: Record<string, number> = {};
  let blueprintCalls = 0, all = 0;
  for (const script of result) {
    if (!script.url.includes('/schema-form/src/') && !script.url.includes('/core-m1/') && !script.url.includes('winglet')) continue;
    for (const fn of script.functions) {
      const c = fn.ranges[0]?.count ?? 0;
      if (!c) continue;
      all += c;
      if (script.url.includes('/engine/blueprint/') || script.url.includes('/utils/nodeIdentity/')) blueprintCalls += c;
      const f = script.url.split('/').pop()!;
      if (/getTemplateKey|resolveNodeTypes|readNodeType|describeGate|readSchemaObject|resolveReference|inferAllowedTypes|readAllowedTypes|intersectAllowedTypes/.test(f)) byFile[f] = (byFile[f] ?? 0) + c;
    }
  }
  console.log(JSON.stringify({ size, callsPerField: +(all / size).toFixed(1), blueprintPerField: +(blueprintCalls / size).toFixed(1), ...Object.fromEntries(Object.entries(byFile).map(([k, v]) => [k, +(v / size).toFixed(2)])) }));
}
