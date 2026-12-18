// From the package directory: node --import tsx tools/benchmarks/call-counts/counts.mts <scenario> <sizes comma list> <out.json>
// Count product calculation functions and compiled formulas with precise coverage for one operation per size.
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';

import { arrayScenarios } from '../../step-engine/harness/arrayScenarios.mts';
import { nativeSourceArm } from '../../step-engine/harness/nativeSourceArm.mts';
import { packageRoot } from '../../step-engine/paths.mjs';

const { scenarios } = await import(`${packageRoot}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
Object.assign(scenarios, arrayScenarios);
const { prepareScenario } = await import(`${packageRoot}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const [scenario, sizesText, out] = process.argv.slice(2);
const engine = nativeSourceArm('core').engine;
const counted = (url: string) => url.includes('/src/core/engine/processes/calculate/');
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const sizes = sizesText.split(',').map(Number);
const rows: Record<string, number[]> = {};
for (const [index, size] of sizes.entries()) {
  const workload = scenarios[scenario](size);
  const run = prepareScenario(workload, engine);
  // A mount-timed scenario (no `prepare`) is counted on its second mount, as the harness times it after a
  // warm-up: the schema's graph is then compiled (cached by schema identity). The cold mount is printed apart.
  if (!workload.prepare) {
    await session.post('Profiler.takePreciseCoverage');
    run();
    const cold = (await session.post('Profiler.takePreciseCoverage')).result
      .filter((s) => counted(s.url) || s.url === '')
      .flatMap((s) => s.functions)
      .reduce((sum, fn) => sum + (fn.ranges[0].count || 0), 0);
    console.log(`  cold first mount at ${size} (includes compile): ${cold} calls`);
  }
  await session.post('Profiler.takePreciseCoverage');
  run();
  const { result } = await session.post('Profiler.takePreciseCoverage');
  for (const script of result) {
    const formula = script.url === '';
    if (!counted(script.url) && !formula) continue;
    for (const fn of script.functions) {
      const count = fn.ranges[0].count;
      if (!count) continue;
      const key = `${fn.functionName || (formula ? '(formula)' : '(anonymous)')}@${script.url.split('/').pop() || 'new Function'}`;
      const row = (rows[key] ??= new Array(sizes.length).fill(0));
      row[index] += count;
    }
  }
}
writeFileSync(out, JSON.stringify({ name: 'probe', scenario, sizes, rows }, null, 1));
const total = sizes.map((_, i) => Object.values(rows).reduce((s, r) => s + r[i], 0));
console.log('probe', scenario, sizes.join(','), 'total calls', total.join(' '));
for (const [k, r] of Object.entries(rows)) console.log('  ', k, r.join(' '));
