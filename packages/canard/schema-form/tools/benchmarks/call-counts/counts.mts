import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory): node --import tsx counts.mts <scenario> <sizes comma list> <out.json>
// Exact call counts (precise coverage) of every probe-engine function during ONE operation per size,
// adapted from profile-1210/counts.mts: same session settings, the arm is the probe engine object, and the
// counted scripts are the probe sources plus the compiled formulas (`new Function`, empty script url).
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';

const PKG = localPath(new URL('../../..', import.meta.url));
const P = localPath(new URL('../../step-engine/core-m1', import.meta.url));
const { scenarios } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
Object.assign(scenarios, (await import(localPath(new URL('../../step-engine/core-m1/costScenarios.mts', import.meta.url)))).costScenarios);
// Payment 2, unit AH: the array verb scenarios (`arr-<verb>-m<m>-s<F0>`).
Object.assign(scenarios, (await import(localPath(new URL('../../step-engine/harness/arrayScenarios.mts', import.meta.url)))).arrayScenarios);
const { prepareScenario } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const [scenario, sizesText, out, variant, enginePath] = process.argv.slice(2);
// Optional fourth argument: `uncached` (the probe variant that compiles the schema on every create) or `source`: the
// product source through the register hook (harness/register-direct.mjs: the contract path), counted in pay-1b/settle
// (engine, publisher, entries; the symlinked core-m1/propagation resolves there) and in the product publish functions.
const probeEngine = variant === 'source' ? (await import(`${P}/../harness/nativeSourceArm.mts`)).nativeSourceArm('core').engine
  : (await import(enginePath ?? `${P}/engine.ts`))[variant === 'uncached' ? 'probeEngineUncached' : 'probeEngine'];
const counted = (url: string) => url.includes('/core-m1/') || url.startsWith(new URL('../../step-engine/settle/', import.meta.url).href) || url.includes('/src/core/engine/settle/publish/');
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
const sizes = sizesText.split(',').map(Number);
const rows: Record<string, number[]> = {};
for (const [index, size] of sizes.entries()) {
  const workload = scenarios[scenario](size);
  const run = prepareScenario(workload, probeEngine);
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
      // Unnamed functions of the probe (arrows, which tsx leaves unnamed in coverage) are counted too.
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
