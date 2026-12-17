import { fileURLToPath as localPath } from 'node:url';
// Payment 1b, item 1: one cell of the scale harness profiled exactly as the harness times it (prepareScenario: a fresh
// form built, mounted and materialized per operation, a forced collection, then the timed operation alone).
// Usage (from the schema-form package directory): node --expose-gc --import tsx --import <register> profileCell.mts <time|count> <scenario> <size> <ops>
// time: the CPU profiler runs only across each timed operation; prints ms per operation and self microseconds per
// operation by function (top 30). count: precise call counts of the timed operation only, summed by group and by
// function, divided by the operations. The register hook decides the arm (harness/register-direct.mjs: the contract
// path; core-m1/p5/register.mjs: the old edge).
import { Session } from 'node:inspector/promises';
import { performance } from 'node:perf_hooks';

const PKG = localPath(new URL('../../..', import.meta.url));
const { scenarios } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${PKG}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { nativeSourceArm } = await import('./nativeSourceArm.mts');
const [mode, scenario, sizeText, opsText, topText, bundlePath] = process.argv.slice(2);
const size = Number(sizeText);
const ops = Number(opsText);
const top = Number(topText ?? 30);
const collect = (globalThis as { gc?: () => void }).gc!;
const { loadArm } = await import(`${PKG}/bench/alternating/utils/loadArm.ts`);
const engine = bundlePath ? (await loadArm({ name: 'earlier', path: bundlePath })).engine : nativeSourceArm('arm').engine;
const workload = scenarios[scenario](size);
for (let i = 0; i < 50; i++) prepareScenario(workload, engine)();
const session = new Session();
session.connect();
await session.post('Profiler.enable');
const OWN = new URL('../', import.meta.url).href;
const group = (url: string) =>
  url.includes(`${OWN}processes/calculate/processes/settle/`) ? 'engine' : url.includes(`${OWN}processes/calculate/processes/reflect/`) ? 'publisher'
    : url.includes(`${OWN}processes/calculate/processes/translate/`) ? 'entries' : url.includes(`${OWN}processes/calculate/processes/prepare/utils/buildGraphInput`) ? 'graphInput'
    : url.includes(`${OWN}core-m1/p5/replaced/`) ? 'replacedCopies' : url.includes(`${OWN}core-m1/p5/`) ? 'oldEdge'
    : url.includes('/src/core/engine/processes/calculate/processes/reflect/') ? 'productPublish' : url.includes('/src/core/engine/') ? 'productEngine'
    : url.includes('/schema-form/src/') ? 'productOther' : url.includes('alternating-bundles') ? 'bundle' : url === '' ? 'formula' : 'other';
let spent = 0;
const by = new Map<string, number>();
if (mode === 'time') {
  await session.post('Profiler.setSamplingInterval', { interval: 10 });
  let sampled = 0;
  const tally = new Map<string, number>();
  for (let i = 0; i < ops; i++) {
    const run = prepareScenario(workload, engine);
    collect();
    await session.post('Profiler.start');
    const t = performance.now();
    run();
    spent += performance.now() - t;
    const { profile } = await session.post('Profiler.stop');
    const deltas = profile.timeDeltas ?? [];
    const hits = new Map<number, number>();
    for (let s = 0; s < profile.samples.length; s++) hits.set(profile.samples[s], (hits.get(profile.samples[s]) ?? 0) + (deltas[s] ?? 0));
    for (const n of profile.nodes) {
      const us = hits.get(n.id);
      if (!us) continue;
      if (n.callFrame.url === 'node:inspector') continue;
      const key = `${group(n.callFrame.url)} ${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}`;
      by.set(key, (by.get(key) ?? 0) + us);
      tally.set(group(n.callFrame.url), (tally.get(group(n.callFrame.url)) ?? 0) + us);
      sampled += us;
    }
  }
  console.log(`${scenario} ${size}: ${(spent / ops).toFixed(4)} ms/op (timed); sampled ${(sampled / ops).toFixed(1)} us/op`);
  console.log(`by group: ${[...tally].sort((a, b) => b[1] - a[1]).map(([g, v]) => `${g} ${(v / ops).toFixed(1)}`).join(', ')}`);
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${(v / ops).toFixed(2)} us/op\t${k}`);
} else {
  await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  const groups = new Map<string, number>();
  for (let i = 0; i < ops; i++) {
    const run = prepareScenario(workload, engine);
    collect();
    await session.post('Profiler.takePreciseCoverage');
    run();
    const { result } = await session.post('Profiler.takePreciseCoverage');
    for (const script of result) {
      const g = group(script.url);
      if (g === 'other') continue;
      for (const fn of script.functions) {
        const count = fn.ranges[0].count;
        if (!count) continue;
        groups.set(g, (groups.get(g) ?? 0) + count);
        const key = `${g} ${fn.functionName || '(anon)'}@${script.url.split('/').pop() || 'new Function'}`;
        by.set(key, (by.get(key) ?? 0) + count);
      }
    }
  }
  console.log(`${scenario} ${size}: calls per operation by group: ${[...groups].map(([g, c]) => `${g} ${c / ops}`).join(', ')}`);
  for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${v / ops}\t${k}`);
}
