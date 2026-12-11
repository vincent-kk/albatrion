// Usage (from the verify schema-form package dir): node --import tsx values.mts <scenario,...> <seed> [ops=300]
// 1) Scenario values: for each scenario at 64 and 256, mount on the probe and on the rebuilt engine, compare
//    the root value and every node's value (every pointer of the schema) before and after the operation.
// 2) Differential: a generated schema (40 number fields, nested objects depth <= 4, ~1/3 derived from one
//    or two fields, chains <= 3), `ops` random setValue calls on source leaves and object nodes; root value
//    compared after every call. 3) Identity: after every call, the root is a new object iff its content
//    changed, and every object node whose content is unchanged keeps its earlier object.
// Leaf equality is `===` with NaN equal to NaN (the signs of zero are one value); containers compare by keys.
const isDeepStrictEqual = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && isDeepStrictEqual(a[k], b[k]));
};

const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { scenarios } = await import(`${H}/src/core/engine/__tests__/scale-table/fixtures/scenarios/scenarios.ts`);
Object.assign(scenarios, (await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/costScenarios.mts')).costScenarios);
const { probeEngine, compile } = await import(`${P}/engine.ts`);

const [scenarioList, seedText, opsText] = process.argv.slice(2);
// The judge is the reference interpreter (probe 3 brief); `rebuilt` as the fourth argument selects the rebuilt engine.
const rebuilt = process.argv[5] === 'rebuilt'
  ? (await loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine
  : (await import(`${P}/scratch/refEngine.mts`)).referenceEngine;

const at = (root: any, pointer: string) => (pointer === '' ? root : root.find(pointer));
let failures = 0;
const fail = (msg: string, extra?: unknown) => {
  failures++;
  console.log('DISAGREE', msg, extra === undefined ? '' : JSON.stringify(extra));
};

// 1) scenario values
for (const name of scenarioList.split(',').filter((n) => n in scenarios)) {
  for (const size of [64, 256]) {
    const workload = scenarios[name](size);
    const graph = compile(workload.schema);
    const roots = [probeEngine, rebuilt].map((e: any) => e.create(workload.schema, workload.initialValue, workload.context));
    // A scenario without `prepare` times the mount itself: its "after" is the mounted state.
    const runs = roots.map((root, i) => workload.prepare?.(root, [probeEngine, rebuilt][i], () => {}) ?? (() => {}));
    const compare = (phase: string) => {
      let bad = 0;
      // Every field pointer of the schema, plus every item pointer of each array as the rebuilt engine holds it.
      const pointers = new Set<string>();
      graph.pointer.forEach((p: string, id: number) => {
        if (graph.kind[id] > 2) return;
        pointers.add(p);
        if (graph.kind[id] === 2) (at(roots[1], p)?.value ?? []).forEach((_: unknown, i: number) => pointers.add(`${p}/${i}`));
      });
      for (const p of pointers) {
        const [na, nb] = [at(roots[0], p), at(roots[1], p)];
        const a = { value: na?.value, isVisible: na?.isVisible };
        const b = { value: nb?.value, isVisible: nb?.isVisible };
        if (!isDeepStrictEqual(a, b)) {
          bad++;
          if (bad <= 3) fail(`${name} ${size} ${phase} ${p || '/'}`, { probe: a, rebuilt: b });
        }
      }
      return `${bad}/${pointers.size}`;
    };
    const before = compare('before');
    runs.forEach((run) => run());
    const after = compare('after');
    console.log(`scenario ${name} n=${size}: disagreements/pointers (value and isVisible) before=${before} after=${after}`);
  }
}

// 2) differential
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;

type Obj = { path: string[]; props: Record<string, any> };
const root: Obj = { path: [], props: {} };
const objects: Obj[] = [root];
for (let i = 0; i < 10; i++) {
  const parent = pick(objects.filter((o) => o.path.length < 3));
  const child: Obj = { path: [...parent.path, `o${i}`], props: {} };
  parent.props[`o${i}`] = child;
  objects.push(child);
}
const leaves: { path: string[]; derived?: string; chain: number }[] = [];
for (let i = 0; i < 40; i++) {
  const parent = pick(objects);
  const leaf = { path: [...parent.path, `f${i}`], chain: 0 } as (typeof leaves)[number];
  const candidates = leaves.filter((l) => l.chain < 3);
  if (i > 2 && rand() < 0.36 && candidates.length) {
    const rel = (to: string[]) => {
      let common = 0;
      while (common < to.length && common < leaf.path.length && to[common] === leaf.path[common]) common++;
      return [...Array(leaf.path.length - common).fill('..'), ...to.slice(common)].join('/');
    };
    const a = pick(candidates);
    const b = rand() < 0.5 ? pick(candidates) : undefined;
    const k = Math.floor(rand() * 5) + 1;
    leaf.derived = b
      ? pick([`${rel(a.path)} + ${rel(b.path)}`, `(${rel(a.path)} - ${rel(b.path)}) * ${k}`, `${rel(a.path)} * 2 + ${rel(b.path)}`])
      : pick([`${rel(a.path)} + ${k}`, `-${rel(a.path)} * ${k}`, `(${rel(a.path)} + 1) * ${k} - 3`]);
    leaf.chain = Math.max(a.chain, b?.chain ?? 0) + 1;
  }
  parent.props[`f${i}`] = leaf;
  leaves.push(leaf);
}
const toSchema = (o: Obj): any => ({
  type: 'object',
  properties: Object.fromEntries(
    Object.entries(o.props).map(([k, v]) =>
      'props' in v ? [k, toSchema(v)] : [k, v.derived ? { type: 'number', controls: { derived: v.derived } } : { type: 'number' }]),
  ),
});
const randomValue = (o: Obj): any =>
  Object.fromEntries(Object.entries(o.props).map(([k, v]) => [k, 'props' in v ? randomValue(v) : int()]));
const schema = toSchema(root);
const initial = randomValue(root);
const mounted = [probeEngine.create(schema, initial), rebuilt.create(schema, initial)];
const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
const sources = leaves.filter((l) => !l.derived);
const objectPointers = objects.map((o) => ptr(o.path));
let identityBad = 0;
let nodeBadStates = 0;
const fieldPointers = [...objectPointers, ...leaves.map((l) => ptr(l.path))];
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
const checkNodes = (what: unknown) => {
  let bad = 0;
  for (const p of fieldPointers) {
    const [na, nb] = mounted.map((r) => at(r, p));
    const a = { value: na?.value, isVisible: na?.isVisible };
    const b = { value: nb?.value, isVisible: nb?.isVisible };
    if (!isDeepStrictEqual(a, b)) {
      bad++;
      if (nodeBadStates < 3 && bad === 1) console.log('NODE-DISAGREE', JSON.stringify(what).slice(0, 200), p, z(a.value), z(b.value));
    }
  }
  if (bad) nodeBadStates++;
};
let emptyOnly = 0;
const checkRoot = (what: unknown) => {
  const [a, b] = mounted.map((r) => r.value);
  if (!isDeepStrictEqual(a, b)) {
    // Diagnosis only (the engine is not changed): does the difference vanish when empty objects are dropped?
    const strip = (v: any): any => {
      if (v === null || typeof v !== 'object') return v;
      const out: any = {};
      for (const [k, x] of Object.entries(v)) {
        const s = strip(x);
        if (!(s !== null && typeof s === 'object' && Object.keys(s).length === 0)) out[k] = s;
      }
      return out;
    };
    if (isDeepStrictEqual(strip(a), b)) emptyOnly++;
    else if (failures - emptyOnly < 2) {
      const diffs: string[] = [];
      const walk = (x: any, y: any, p: string) => {
        if (x !== null && typeof x === 'object' && y !== null && typeof y === 'object') {
          for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${p}/${k}`);
        } else if (!Object.is(x, y)) {
          const show = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
          diffs.push(`${p}: probe=${show(x)} rebuilt=${show(y)} derived=${JSON.stringify(leaves.find((l) => ptr(l.path) === p)?.derived)}`);
        }
      };
      walk(strip(a), b, '');
      console.log('NOT-EMPTY-ONLY', JSON.stringify(what), diffs.join('; '));
    }
    fail('differential', what);
    if (failures <= 3) console.log(JSON.stringify({ schema, probe: a, rebuilt: b }));
  }
};
checkRoot({ phase: 'initial' });
checkNodes({ phase: 'initial' });
const ops = Number(opsText ?? 300);
for (let i = 0; i < ops; i++) {
  const earlier = objectPointers.map((p) => at(mounted[0], p).value);
  let write: { pointer: string; value: unknown };
  if (rand() < 0.67) write = { pointer: ptr(pick(sources).path), value: int() };
  else {
    const o = pick(objects);
    write = { pointer: ptr(o.path), value: randomValue(o) };
  }
  for (const r of mounted) at(r, write.pointer).setValue(write.value);
  checkRoot({ op: i, write });
  checkNodes({ op: i, write });
  objectPointers.forEach((p, j) => {
    const now = at(mounted[0], p).value;
    const same = isDeepStrictEqual(now, earlier[j]);
    if (same !== (now === earlier[j])) {
      identityBad++;
      if (identityBad <= 3) console.log('IDENTITY', p || '/', { same, identical: now === earlier[j], write });
    }
  });
}
console.log(`differential seed=${seedText}: fields=${leaves.length} derived=${leaves.length - sources.length} objects=${objects.length} ops=${ops} rootDisagreements=${failures} (only-empty-object-omission=${emptyOnly}) identityViolations=${identityBad} nodeDisagreeingStates=${nodeBadStates}`);
