// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs prof-e.mts <scenario> <size> <ops> <out.json>
// Check E: CPU profile of the timed operation only, on the core arm. Forms are prepared (mounted) in batches of 25
// outside the profiler; the profiler runs only around the batch of timed calls. Aggregates self time by function and
// by category: core / facet assembly / record publication / events / product code outside the engine / other.
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [scenario, sizeText, opsText, out] = process.argv.slice(2);
// Probe 5b: optional 5th argument, a bundle path: profile that bundle's arm (the earlier engine) instead of the core.
const bundle = process.argv[6];
const engine = bundle ? (await (await import(`${H}/bench/alternating/utils/loadArm.ts`)).loadArm({ name: 'earlier', path: bundle })).engine : sourceArm('core').engine;
const workload = scenarios[scenario](Number(sizeText));
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval', { interval: 25 });
const self = new Map<string, { us: number; url: string; name: string; line: number }>();
const collect = (globalThis as { gc?: () => void }).gc!;
const ops = Number(opsText);
for (let done = 0; done < ops; done += 25) {
  const runs = Array.from({ length: 25 }, () => prepareScenario(workload, engine));
  collect();
  await session.post('Profiler.start');
  for (const run of runs) run();
  const { profile } = await session.post('Profiler.stop');
  const byId = new Map(profile.nodes.map((n: any) => [n.id, n]));
  for (let i = 0; i < profile.samples.length; i++) {
    const n: any = byId.get(profile.samples[i]);
    const cf = n.callFrame;
    const key = `${cf.functionName || '(anonymous)'}@${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}`;
    const e = self.get(key) ?? { us: 0, url: cf.url, name: cf.functionName || '(anonymous)', line: cf.lineNumber + 1 };
    e.us += profile.timeDeltas[i] ?? 0;
    self.set(key, e);
  }
}
const FACET = new Set(['readingOf', 'pathOf', 'sourceOf', 'get flags', 'isEmptyOutput']);
const category = (url: string, name: string) => {
  if (url.includes('/core-m1/engine.ts')) return 'core';
  if (url.includes('/p5/replaced/')) return 'product';
  if (url.includes('/bundles/')) return 'bundle';
  if (url.includes('/p5/compileBlueprint.mts')) return 'facets';
  if (url.includes('/p5/entries.mts')) return FACET.has(name) ? 'facets' : 'publication';
  if (url.includes('/settle/publish/utils/events/') || /queuePublishedDelivery|publishSettlementEvents|publishOperationDiagnostics|queuePublishedChanges/.test(url)) return 'events';
  if (url.includes('/engine/record/') && /Event|Delivery|Revision/.test(url)) return 'events';
  if (url.includes('/settle/publish/') || url.includes('/engine/record/')) return 'publication';
  if (url.includes('/src/core/') || url.includes('/bench/') || url.includes('/node_modules/@winglet') || url.includes('/winglet/')) return 'product';
  return 'other';
};
const cats: Record<string, number> = {};
let total = 0;
for (const e of self.values()) {
  if (e.url.startsWith('node:inspector')) e.name = '(inspector)';
  if (e.name === '(idle)' || e.name === '(program)' || e.name === '(garbage collector)' || e.name === '(inspector)') { cats[e.name] = (cats[e.name] ?? 0) + e.us; continue; }
  const c = category(e.url, e.name);
  cats[c] = (cats[c] ?? 0) + e.us;
  total += e.us;
}
const top = [...self.entries()].filter(([, e]) => !e.name.startsWith('(') && !e.url.startsWith('node:inspector')).sort((a, b) => b[1].us - a[1].us).slice(0, 10)
  .map(([k, e]) => ({ fn: k, ms: +(e.us / 1000).toFixed(1), share: +(e.us / total).toFixed(3), category: category(e.url, e.name) }));
const result = { scenario, size: Number(sizeText), ops, totalMsExcludingIdleProgramGc: total / 1000, categories: Object.fromEntries(Object.entries(cats).map(([k, v]) => [k, +(v / 1000).toFixed(1)])), shares: Object.fromEntries(Object.entries(cats).filter(([k]) => !k.startsWith('(')).map(([k, v]) => [k, +(v / total).toFixed(3)])), top };
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ scenario, size: result.size, totalMs: result.totalMsExcludingIdleProgramGc.toFixed(1), shares: result.shares, gc: result.categories['(garbage collector)'] }));
for (const t of top) console.log(`  ${t.ms}ms ${(t.share * 100).toFixed(1)}% ${t.category} ${t.fn}`);
