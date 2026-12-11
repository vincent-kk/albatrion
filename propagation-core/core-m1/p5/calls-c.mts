// Usage (from the verify package dir): node --import tsx --import p5/register.mjs calls-c.mts <scenario> <sizes>
// Probe 5b item 3: function calls of one timed operation on the core arm (V8 precise coverage call counts, reset just
// before the call), in total and per field, with the functions whose count grows with n listed. Not a timing.
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [scenario, sizesText] = process.argv.slice(2);
const engine = sourceArm('core').engine;
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const ours = (url: string) => url.includes('/core-m1/') || url.includes('/schema-form/src/') || url.includes('/winglet/') || url.includes('@winglet');
for (const size of sizesText.split(',').map(Number)) {
  const run = prepareScenario(scenarios[scenario](size), engine);
  await session.post('Profiler.takePreciseCoverage');
  run();
  const { result } = await session.post('Profiler.takePreciseCoverage');
  let total = 0;
  const per: [string, number][] = [];
  for (const script of result) {
    if (!ours(script.url)) continue;
    for (const fn of script.functions) {
      const count = fn.ranges[0]?.count ?? 0;
      if (!count) continue;
      total += count;
      per.push([`${fn.functionName || '(anonymous)'}@${script.url.split('/').slice(-2).join('/')}`, count]);
    }
  }
  per.sort((a, b) => b[1] - a[1]);
  console.log(`${scenario}\t${size}\tcalls=${total}\tper field=${(total / size).toFixed(2)}\ttop: ${per.slice(0, 8).map(([k, v]) => `${k}=${v}`).join(' ')}`);
}
