// From the package directory: node --import tsx tools/benchmarks/call-counts/counts.mts <scenario> <sizes comma list> <out.json>
// Count product calculation functions and compiled formulas with precise coverage for one operation per size.
// Fails when no calculation function was counted: a moved folder would otherwise read as an engine that calls less.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';

import { arrayScenarios } from './arrayScenarios.mts';
import { nativeSourceArm } from './nativeSourceArm.mts';
import { packageRoot } from './packageRoot.mjs';

const { scenarios } = await import(`${packageRoot}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
Object.assign(scenarios, arrayScenarios);
const { prepareScenario } = await import(`${packageRoot}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const [scenario, sizesText, out] = process.argv.slice(2);
assert.ok(Object.hasOwn(scenarios, scenario), `No scenario ${scenario}: ${Object.keys(scenarios).join(', ')}`);
const engine = nativeSourceArm('core').engine;
/** The folder whose functions are counted. */
const CALCULATION = '/src/core/engine/processes/calculate/';
const counted = (url: string) => url.includes(CALCULATION);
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
  const hasCalculated = result.some(({ url, functions }) => counted(url) && functions.some(({ ranges }) => ranges[0].count > 0));
  assert.ok(hasCalculated, `No function below ${CALCULATION} was counted at ${size}`);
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
