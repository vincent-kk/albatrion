// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs region-split.mts <bundle> <size> <ops>
// Probe 5c item 2: the earlier bundle's load-defaults split by the source region each sampled function lives in (the
// bundle's `//#region src/...` markers), timed as measureSample.ts times it (gc before each load, 10 us sampling).
import { readFileSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { prepareScenario } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/prepareScenario.ts`);
const [bundle, sizeText, opsText] = process.argv.slice(2);
const engine = (await (await import(`${H}/bench/alternating/utils/loadArm.ts`)).loadArm({ name: 'earlier', path: bundle })).engine;
const workload = scenarios['load-defaults'](Number(sizeText));
const regionAt: string[] = [];
let current = '(none)';
readFileSync(bundle, 'utf8').split('\n').forEach((line, i) => { const m = /^\/\/#region src\/(.*)$/.exec(line); if (m) current = m[1]; regionAt[i] = current; });
const phaseOf = (r: string) =>
  r.startsWith('core/engine/blueprint') ? 'blueprint' :
  r.startsWith('core/surface') || r.startsWith('core/engine/behaviors') || r.startsWith('core/engine/record') ? 'nodes and records' :
  /settle\/.*(deliver|event|Deliver|Event)/.test(r) || r.startsWith('core/engine/settle/publish') ? 'publication and events' :
  r.startsWith('core/engine/settle') || r.startsWith('core/engine/derive') ? 'settlement (defaults steps)' :
  r.startsWith('core/engine/write') ? 'write chain' : 'other: ' + r.split('/').slice(0, 3).join('/');
const session = new Session(); session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval', { interval: 10 });
for (let i = 0; i < 5; i++) prepareScenario(workload, engine)();
const by: Record<string, number> = {}; const byRegion: Record<string, number> = {};
let total = 0;
const ops = Number(opsText);
function timedRun(run: () => void) { run(); }
for (let i = 0; i < ops; i++) {
  const run = prepareScenario(workload, engine);
  (globalThis as any).gc();
  await session.post('Profiler.start');
  timedRun(run);
  const { profile } = await session.post('Profiler.stop');
  const byId = new Map(profile.nodes.map((n: any) => [n.id, n]));
  for (let s = 0; s < profile.samples.length; s++) {
    const cf = (byId.get(profile.samples[s]) as any).callFrame;
    const us = profile.timeDeltas[s + 1] ?? 0;
    let key: string;
    if (cf.url.includes('alternating-bundles') || cf.url === bundle || cf.url.endsWith('index.mjs')) { const r = regionAt[cf.lineNumber] ?? '(none)'; key = phaseOf(r); byRegion[r] = (byRegion[r] ?? 0) + us; }
    else if (cf.functionName === '(garbage collector)') key = 'gc';
    else if (cf.functionName === '(program)' || cf.functionName === '(idle)' || cf.url.startsWith('node:inspector') || !cf.url && !cf.functionName) continue;
    else key = 'outside bundle: ' + (cf.url.split('/').slice(-2).join('/') || cf.functionName);
    by[key] = (by[key] ?? 0) + us; total += us;
  }
}
const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k}=${(v / ops / 1000).toFixed(2)}ms`);
const regions = Object.entries(byRegion).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}=${(v / ops / 1000).toFixed(2)}`);
console.log(JSON.stringify({ size: Number(sizeText), sampledMsPerLoad: +(total / ops / 1000).toFixed(2) }), top.join(' | '));
console.log('  top regions:', regions.join(' | '));
