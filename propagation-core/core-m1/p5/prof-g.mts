// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs prof-f.mts <scenario> <size> <ops> <out.json> [bundle]
// Probe 5c item 1 (harness-timed variant of prof-f): every function on the path of one timed operation, with calls per operation (V8 precise coverage
// call counts over 200 operations) and self time per operation (sampling profiler at 10 us over <ops> operations).
// Forms are prepared in batches of 50 outside both instruments. With [bundle], the earlier engine's arm instead of the core.
import { readFileSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [scenario, sizeText, opsText, out, bundle] = process.argv.slice(2);
const engine = bundle ? (await (await import(`${H}/bench/alternating/utils/loadArm.ts`)).loadArm({ name: 'earlier', path: bundle })).engine : sourceArm('core').engine;
const workload = scenarios[scenario](Number(sizeText));
const collect = (globalThis as { gc?: () => void }).gc!;
const session = new Session();
session.connect();
await session.post('Profiler.enable');
const keyOf = (name: string, url: string, _line: number) => `${name || "(anonymous)"}@${url.split("/").slice(-2).join("/")}`;
const lineOf = new Map<string, number[]>();
const lineAt = (url: string, offset: number) => {
  let starts = lineOf.get(url);
  if (!starts) {
    starts = [0];
    try { const text = readFileSync(new URL(url), 'utf8'); for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1); } catch {}
    lineOf.set(url, starts);
  }
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= offset) lo = mid; else hi = mid - 1; }
  return lo + 1;
};
// Warm-up outside both instruments.
for (let i = 0; i < 200; i++) prepareScenario(workload, engine)();
// Phase 1: calls per operation.
const COUNT_OPS = 200;
const calls = new Map<string, number>();
const runs1 = Array.from({ length: COUNT_OPS }, () => prepareScenario(workload, engine));
await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
await session.post('Profiler.takePreciseCoverage');
for (const run of runs1) run();
const { result } = await session.post('Profiler.takePreciseCoverage');
await session.post('Profiler.stopPreciseCoverage');
for (const script of result) {
  if (script.url.startsWith('node:') || !script.url) continue;
  for (const fn of script.functions) {
    const count = fn.ranges[0]?.count ?? 0;
    if (!count) continue;
    const key = keyOf(fn.functionName, script.url, lineAt(script.url, fn.ranges[0].startOffset));
    calls.set(key, (calls.get(key) ?? 0) + count);
  }
}
// Phase 2: self time per operation, timed as the harness times it (measureSample.ts: a forced collection before each
// execution, each execution alone). Only samples whose stack contains `timedRun` count; wall time per run is summed.
await session.post('Profiler.setSamplingInterval', { interval: 10 });
const self = new Map<string, number>();
const ops = Number(opsText);
let sampledUs = 0;
let wallMs = 0;
function timedRun(run: () => void): number { const t = performance.now(); run(); return performance.now() - t; }
for (let done = 0; done < ops; done += 10) {
  const runs = Array.from({ length: 10 }, () => prepareScenario(workload, engine));
  await session.post('Profiler.start');
  for (const run of runs) { collect(); wallMs += timedRun(run); }
  const { profile } = await session.post('Profiler.stop');
  const byId = new Map(profile.nodes.map((n: any) => [n.id, n]));
  const parentOf = new Map<number, number>();
  for (const n of profile.nodes as any[]) for (const c of n.children ?? []) parentOf.set(c, n.id);
  const inRun = new Map<number, boolean>();
  const isInRun = (id: number): boolean => {
    const hit = inRun.get(id);
    if (hit !== undefined) return hit;
    const n: any = byId.get(id);
    const p = parentOf.get(id);
    const r = n.callFrame.functionName === 'timedRun' || (p !== undefined && isInRun(p));
    inRun.set(id, r);
    return r;
  };
  for (let i = 0; i < profile.samples.length; i++) {
    if (!isInRun(profile.samples[i])) continue;
    const cf = (byId.get(profile.samples[i]) as any).callFrame;
    if (cf.functionName === 'timedRun') continue;
    const key = cf.url ? keyOf(cf.functionName, cf.url, cf.lineNumber + 1) : (cf.functionName || '(anonymous)');
    const us = profile.timeDeltas[i + 1] ?? 0;
    self.set(key, (self.get(key) ?? 0) + us);
    sampledUs += us;
  }
}
const keys = new Set([...calls.keys(), ...self.keys()]);
const rows = [...keys].map((k) => ({ fn: k, callsPerOp: +((calls.get(k) ?? 0) / COUNT_OPS).toFixed(2), selfUsPerOp: +((self.get(k) ?? 0) / ops).toFixed(3) }))
  .filter((r) => r.callsPerOp > 0 || r.selfUsPerOp >= 0.05)
  .sort((a, b) => b.selfUsPerOp - a.selfUsPerOp || b.callsPerOp - a.callsPerOp);
const totalCalls = rows.reduce((s, r) => s + r.callsPerOp, 0);
const summary = { scenario, size: Number(sizeText), arm: bundle ? 'earlier' : 'core', ops, usPerOp: +(sampledUs / ops).toFixed(2), wallUsPerOp: +(wallMs * 1000 / ops).toFixed(2), callsPerOp: +totalCalls.toFixed(1), functions: rows.length };
writeFileSync(out, JSON.stringify({ ...summary, rows }, null, 2) + '\n');
console.log(JSON.stringify(summary));
for (const r of rows.slice(0, 40)) console.log(`  ${r.selfUsPerOp}us ${r.callsPerOp}x ${r.fn}`);
