// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs memory-b.mts <small> <large> <forms>
// Probe 5b item 4: per-field heap by constructor. Mounts <forms> commit-scenario forms at each size on the core arm,
// takes a heap snapshot, aggregates self size by node type and constructor name, and prints the per-field difference
// (large minus small, divided by the field difference) for the largest entries.
import { Session } from 'node:inspector/promises';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
const { sourceArm } = await import('./sourceArm.mts');
const [smallText, largeText, formsText] = process.argv.slice(2);
const engine = sourceArm('core').engine;
const collect = (globalThis as { gc?: () => void }).gc!;
const session = new Session();
session.connect();
const snapshot = async () => {
  collect(); collect();
  const chunks: string[] = [];
  session.on('HeapProfiler.addHeapSnapshotChunk', (m: any) => chunks.push(m.params.chunk));
  await session.post('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  session.removeAllListeners('HeapProfiler.addHeapSnapshotChunk');
  const snap = JSON.parse(chunks.join(''));
  const f = snap.snapshot.meta.node_fields as string[];
  const types = snap.snapshot.meta.node_types[0] as string[];
  const N = f.length, iType = f.indexOf('type'), iName = f.indexOf('name'), iSize = f.indexOf('self_size');
  const by = new Map<string, number>();
  const nodes = snap.nodes as number[];
  for (let i = 0; i < nodes.length; i += N) {
    const type = types[nodes[i + iType]];
    const name = type === 'object' || type === 'closure' || type === 'native' ? snap.strings[nodes[i + iName]] : type === 'string' || type === 'concatenated string' || type === 'sliced string' ? '(string)' : `(${type}) ${type === 'array' || type === 'hidden' || type === 'code' ? snap.strings[nodes[i + iName]].slice(0, 40) : ''}`;
    by.set(name, (by.get(name) ?? 0) + nodes[i + iSize]);
  }
  return by;
};
const measure = async (size: number) => {
  const workload = scenarios.commit(size);
  const keep: unknown[] = [];
  for (let i = 0; i < Number(formsText); i++) keep.push(engine.create(workload.schema, workload.initialValue, workload.context));
  const by = await snapshot();
  (globalThis as any).__keep = keep;
  return by;
};
const small = Number(smallText), large = Number(largeText), forms = Number(formsText);
const a = await measure(small);
(globalThis as any).__keep = undefined;
const b = await measure(large);
const per = new Map<string, number>();
for (const k of new Set([...a.keys(), ...b.keys()])) per.set(k, ((b.get(k) ?? 0) - (a.get(k) ?? 0)) / ((large - small) * forms));
const total = [...per.values()].reduce((x, y) => x + y, 0);
console.log(`memory-b ${small}->${large} forms=${forms} bytesPerField total=${total.toFixed(0)}`);
for (const [k, v] of [...per.entries()].sort((x, y) => y[1] - x[1]).slice(0, 30)) console.log(`  ${v.toFixed(1)}\t${k}`);
