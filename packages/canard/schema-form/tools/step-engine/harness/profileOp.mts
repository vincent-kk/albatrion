import { fileURLToPath as localPath } from 'node:url';
// Payment 1, C5 diagnosis: one cell's operation profiled alone. Mounts the scale table's flat form of <size> numbers
// (createFlatValue 0), then runs <ops> operations under the inspector's CPU profiler: `commit` writes 1 to /v0 (the
// scenario: equal after the first), `leaf` alternates /v0 between 1 and 2 (every operation changes). Prints ms per
// operation and the self time per function in microseconds per operation (top 25). The entries are whichever the
// register hook installs (harness/register-direct.mjs: contract path; core-m1/p5/register.mjs: probe 6's edge).
import { Session } from 'node:inspector/promises';

const PKG = localPath(new URL('../../..', import.meta.url));
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const [kind, sizeText, opsText, collectText] = process.argv.slice(2);
// Optional 4th argument `gc`: a forced collection before each operation, outside its timing (as the scale harness does).
const collect = collectText === 'gc' ? (globalThis as { gc?: () => void }).gc : undefined;
const size = Number(sizeText);
const ops = Number(opsText);
const properties = Object.fromEntries(Array.from({ length: size }, (_, i) => [`v${i}`, { type: 'number' }]));
const value = Object.fromEntries(Array.from({ length: size }, (_, i) => [`v${i}`, 0]));
const root: any = buildFieldNodeTree({ jsonSchema: { type: 'object', properties }, defaultValue: value, validationMode: 0 });
mountFieldNode(root);
const node = root.find('/v0');
let spent = 0;
const run = (n: number) => {
  for (let i = 0; i < n; i++) {
    collect?.();
    const t = performance.now();
    node.setValue(kind === 'commit' ? 1 : 1 + (i & 1));
    spent += performance.now() - t;
  }
};
run(200);
const session = new Session();
session.connect();
await session.post('Profiler.enable');
await session.post('Profiler.setSamplingInterval', { interval: 20 });
await session.post('Profiler.start');
spent = 0;
run(ops);
const ms = spent / ops;
const { profile } = await session.post('Profiler.stop');
const dt = (profile.endTime - profile.startTime) / profile.samples.length;
const by = new Map<string, number>();
for (const n of profile.nodes) {
  const key = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}`;
  by.set(key, (by.get(key) ?? 0) + n.hitCount);
}
console.log(`${kind} ${size}: ${ms.toFixed(4)} ms/op`);
for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`${(v * dt / ops).toFixed(2)} us/op\t${k}`);
