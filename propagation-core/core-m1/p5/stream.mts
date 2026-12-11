// Usage (from the verify package dir): node --expose-gc --import tsx --import p5/register.mjs stream.mts <core|bundle path> <ops> <out.json>
// Probe 5c item 3: one mounted slice form of 1,024 fields (32 objects x 31 leaves: defaults on even leaves, one derived
// leaf and one context-read flag per object), then <ops> mixed operations from a fixed seed, the same stream for both
// arms: leaf write, object write (a whole group), context change, subtree reset (a group), batch (3 leaf writes) and
// root write (the whole value, the load-shaped write on a mounted form; a remount is outside the slice). Per kind the
// 50th and 95th percentile of the operation's time; heap after a forced collection at 0, 25, 50, 75, 100 % of the stream.
import { writeFileSync } from 'node:fs';
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const [armText, opsText, out] = process.argv.slice(2);
const engine = armText === 'core'
  ? (await import('./sourceArm.mts')).sourceArm('core').engine
  : (await (await import(`${H}/bench/alternating/utils/loadArm.ts`)).loadArm({ name: 'earlier', path: armText })).engine;
const G = 32, L = 31;
const group = { type: 'object', properties: Object.fromEntries(Array.from({ length: L }, (_, i) => [`l${i}`,
  i === L - 1 ? { type: 'number', controls: { derived: '../l0 + 1' } }
  : i === 1 ? { type: 'number', controls: { visible: '@.shown' } }
  : i % 2 === 0 ? { type: 'number', default: 1 } : { type: i % 3 === 0 ? 'string' : 'number' }])) };
const schema = { type: 'object', properties: Object.fromEntries(Array.from({ length: G }, (_, g) => [`g${g}`, group])) } as any;
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const pick = (n: number) => Math.floor(rand() * n);
const leafValue = (i: number, v: number) => (i % 3 === 0 && i % 2 === 1 ? `s${v}` : v);
const root: any = engine.create(schema, {}, { shown: false });
const nodes = new Map<string, any>();
const find = (p: string) => nodes.get(p) ?? (nodes.set(p, root.find(p)), nodes.get(p));
const collect = (globalThis as any).gc;
const heap = () => { collect(); collect(); return process.memoryUsage().heapUsed; };
const kinds = ['leaf-write', 'object-write', 'context-change', 'subtree-reset', 'batch', 'root-write'];
const times: Record<string, number[]> = Object.fromEntries(kinds.map((k) => [k, []]));
const ops = Number(opsText);
const heaps: number[] = [heap()];
for (let i = 0; i < ops; i++) {
  const kind = kinds[pick(kinds.length)];
  const v = pick(1000);
  let run: () => void;
  if (kind === 'leaf-write') { const g = pick(G), l = pick(L - 1); const n = find(`/g${g}/l${l}`); run = () => n.setValue(leafValue(l, v)); }
  else if (kind === 'object-write') { const g = pick(G); const n = find(`/g${g}`); const value = Object.fromEntries(Array.from({ length: L - 1 }, (_, l) => [`l${l}`, leafValue(l, v + l)])); run = () => n.setValue(value); }
  else if (kind === 'context-change') { const ctx = { shown: v % 2 === 0 }; run = () => engine.setContext!(root, ctx); }
  else if (kind === 'subtree-reset') { const n = find(`/g${pick(G)}`); run = () => n.resetSubtree(); }
  else if (kind === 'batch') { const a = find(`/g${pick(G)}/l${2}`), b = find(`/g${pick(G)}/l${4}`), c = find(`/g${pick(G)}/l${5}`); run = () => root.batch(() => { a.setValue(v); b.setValue(v + 1); c.setValue(v + 2); }); }
  else { const value = Object.fromEntries(Array.from({ length: G }, (_, g) => [`g${g}`, Object.fromEntries(Array.from({ length: L - 1 }, (_, l) => [`l${l}`, leafValue(l, v + g + l)]))])); run = () => root.setValue(value); }
  const s = performance.now();
  run();
  times[kind].push(performance.now() - s);
  if ((i + 1) % (ops / 4) === 0) heaps.push(heap());
}
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(4); };
const result = { arm: armText === 'core' ? 'core' : 'earlier', ops, perKind: Object.fromEntries(kinds.map((k) => [k, { count: times[k].length, p50: pct(times[k], 0.5), p95: pct(times[k], 0.95) }])),
  heapMB: heaps.map((h) => +(h / 1048576).toFixed(2)), heapDriftPct: +((Math.max(...heaps.slice(1)) - Math.min(...heaps.slice(1))) / Math.min(...heaps.slice(1)) * 100).toFixed(2), rootValueKeys: Object.keys(root.value ?? {}).length };
writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
