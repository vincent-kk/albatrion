// Usage (from the verify schema-form package dir): node --import tsx diff2.mts <presence|union> <seed> [ops=300]
// Differential against the rebuilt engine. After every operation compares the root value and, for every pointer
// of the generated schema, what each engine's node exposes: existence (find returns a node), value, isVisible,
// isActive. Counts disagreeing states and prints the first few with seed, operation, pointer and both values.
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
const { probeEngine } = await import(process.argv[5] ?? `${P}/engine.ts`);
const rebuilt = (await loadArm({
  name: 'rebuilt',
  path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs',
})).engine;

const [mode, seedText, opsText] = process.argv.slice(2);
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
const rel = (from: string[], to: string[]) => {
  let common = 0;
  while (common < to.length && common < from.length && to[common] === from[common]) common++;
  return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
};
const isUnder = (path: string[], top: string[]) => top.every((s, i) => path[i] === s);

// Schema model: objects hold props; a leaf is a number field. `gate` is a controls.active expression.
type Leaf = { kind: 'leaf'; path: string[]; derived?: string; dflt?: number; gate?: string; chain: number };
type Obj = { kind: 'obj'; path: string[]; props: Record<string, Node>; gate?: string; branches?: Branch[] };
type Branch = { gate: string; props: Record<string, Node> };
type Node = Leaf | Obj;
const contextKeys = ['k0', 'k1', 'k2'];
const allLeaves: Leaf[] = [];
const allObjects: Obj[] = [];

const condition = (owner: string[], candidates: Leaf[]): string => {
  const a = pick(candidates);
  const atom = (l: Leaf) => pick([`${rel(owner, l.path)} > 0`, `${rel(owner, l.path)} !== 2`, `${rel(owner, l.path)} <= 1`]);
  const ctx = () => `@.${pick(contextKeys)} ${pick(['===', '!=='])} ${Math.floor(rand() * 3)}`;
  const r = rand();
  if (r < 0.3) return atom(a);
  if (r < 0.5) return ctx();
  if (r < 0.75) return `${atom(a)} && ${ctx()}`;
  return `${atom(a)} || ${atom(pick(candidates))}`;
};
const formula = (leaf: Leaf, candidates: Leaf[]) => {
  const a = pick(candidates);
  const b = rand() < 0.5 ? pick(candidates) : undefined;
  const k = Math.floor(rand() * 5) + 1;
  leaf.chain = Math.max(a.chain, b?.chain ?? 0) + 1;
  return b
    ? pick([`${rel(leaf.path, a.path)} + ${rel(leaf.path, b.path)}`, `(${rel(leaf.path, a.path)} - ${rel(leaf.path, b.path)}) * ${k}`])
    : pick([`${rel(leaf.path, a.path)} + ${k}`, `(${rel(leaf.path, a.path)} + 1) * ${k} - 3`]);
};

const root: Obj = { kind: 'obj', path: [], props: {} };
allObjects.push(root);
if (mode === 'presence') {
  for (let i = 0; i < 10; i++) {
    const parent = pick(allObjects.filter((o) => o.path.length < 3));
    const child: Obj = { kind: 'obj', path: [...parent.path, `o${i}`], props: {} };
    parent.props[`o${i}`] = child;
    allObjects.push(child);
  }
  for (let i = 0; i < 40; i++) {
    const parent = pick(allObjects);
    const leaf: Leaf = { kind: 'leaf', path: [...parent.path, `f${i}`], chain: 0 };
    const earlier = allLeaves.filter((l) => l.chain < 3);
    if (i > 2 && rand() < 0.33 && earlier.length) leaf.derived = formula(leaf, earlier);
    else if (rand() < 0.2) leaf.dflt = int();
    parent.props[`f${i}`] = leaf;
    allLeaves.push(leaf);
  }
  // Gates: about a quarter of the fields and of the objects; a gate reads earlier-declared fields outside the
  // gated subtree (sibling or cousin fields) and context keys.
  const gated = [...allLeaves, ...allObjects.slice(1)].filter(() => rand() < 0.25);
  const free = (l: Leaf) => !l.derived && !gated.some((g) => isUnder(l.path, g.path));
  for (const node of gated) {
    const outside = allLeaves.filter((l) => free(l) && !isUnder(l.path, node.path));
    if (outside.length) node.gate = condition(node.path, outside);
  }
} else {
  // Union hosts: an object with a selector `sel` and 2-4 branches gated by `./sel === i`; branch fields are
  // numbers (some derived from the host's plain fields, some with defaults), shared names across branches with a
  // different node type (number in one, object in another), and nested hosts up to depth 3.
  let n = 0;
  const host = (path: string[], depth: number): Obj => {
    const o: Obj = { kind: 'obj', path, props: {}, branches: [] };
    allObjects.push(o);
    const sel: Leaf = { kind: 'leaf', path: [...path, 'sel'], chain: 0 };
    const base: Leaf = { kind: 'leaf', path: [...path, `b${n++}`], chain: 0 };
    o.props.sel = sel;
    o.props[base.path.at(-1)!] = base;
    allLeaves.push(sel, base);
    const count = 2 + Math.floor(rand() * 3);
    for (let b = 0; b < count; b++) {
      const props: Record<string, Node> = {};
      for (let f = 0; f < 2 + Math.floor(rand() * 2); f++) {
        const name = `u${n++}`;
        const leaf: Leaf = { kind: 'leaf', path: [...path, name], chain: 0 };
        const r = rand();
        if (r < 0.3) leaf.derived = formula(leaf, [base]);
        else if (r < 0.5) leaf.dflt = int();
        props[name] = leaf;
        allLeaves.push(leaf);
      }
      // A name shared by every branch: a number in even branches, an object in odd ones.
      if (b % 2 === 0) {
        const leaf: Leaf = { kind: 'leaf', path: [...path, 'shared'], chain: 0 };
        props.shared = leaf;
        if (b === 0) allLeaves.push(leaf);
      } else {
        const obj: Obj = { kind: 'obj', path: [...path, 'shared'], props: { x: { kind: 'leaf', path: [...path, 'shared', 'x'], chain: 0 } } };
        props.shared = obj;
        if (b === 1) allObjects.push(obj), allLeaves.push(obj.props.x as Leaf);
      }
      if (depth < 3 && rand() < 0.35) props[`h${n++}`] = host([...path, `h${n - 1}`], depth + 1);
      o.branches!.push({ gate: `./sel === ${b}`, props });
    }
    return o;
  };
  root.props.top = host(['top'], 1);
  root.props.plain = { kind: 'leaf', path: ['plain'], chain: 0 };
  allLeaves.push(root.props.plain as Leaf);
  if (rand() < 2) root.props.second = host(['second'], 1);
}

const toSchema = (node: Node): any => {
  if (node.kind === 'leaf') {
    const controls: any = {};
    if (node.derived) controls.derived = node.derived;
    if (node.gate) controls.active = node.gate;
    return { type: 'number', ...(node.dflt !== undefined ? { default: node.dflt } : {}), ...(Object.keys(controls).length ? { controls } : {}) };
  }
  const out: any = { type: 'object', properties: Object.fromEntries(Object.entries(node.props).map(([k, v]) => [k, toSchema(v)])) };
  if (node.gate) out.controls = { active: node.gate };
  if (node.branches) out.oneOf = node.branches.map((b) => ({ controls: { active: b.gate }, properties: Object.fromEntries(Object.entries(b.props).map(([k, v]) => [k, toSchema(v)])) }));
  return out;
};
const schema = toSchema(root);

// A random whole value of an object: every declared key (rarely one omitted); for a host, one branch's keys
// with `sel` set to fit it.
const randomValue = (node: Node): any => {
  if (node.kind === 'leaf') return int();
  const out: any = {};
  for (const [k, v] of Object.entries(node.props)) if (rand() > 0.1) out[k] = randomValue(v);
  if (node.branches) {
    const b = Math.floor(rand() * node.branches.length);
    out.sel = b;
    for (const [k, v] of Object.entries(node.branches[b].props)) if (rand() > 0.1) out[k] = randomValue(v);
  }
  return out;
};
const context = () => Object.fromEntries(contextKeys.map((k) => [k, Math.floor(rand() * 3)]));
const initialContext = context();
const initial = randomValue(root);
const { referenceEngine } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1/scratch/refEngine.mts');
const engines = [probeEngine, rebuilt, referenceEngine];
const mounted = engines.map((e: any) => e.create(schema, initial, initialContext));
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const pointers = [...new Set([...allObjects.map((o) => ptr(o.path)), ...allLeaves.map((l) => ptr(l.path))])];
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));

let badStates = 0;
const verdict = new Map<string, number>();
let existenceFlips = 0;
let inactiveSeen = 0;
const lastExists = new Map<string, boolean>();
const kinds = new Map<string, number>();
const compare = (what: unknown) => {
  let bad = 0;
  const [ra, rb] = mounted.map((r) => r.value);
  if (!isDeepStrictEqual(ra, rb)) {
    bad++;
    if (badStates < 4) console.log('ROOT', seedText, JSON.stringify(what).slice(0, 300), '\n probe  ', JSON.stringify(ra), '\n rebuilt', JSON.stringify(rb));
  }
  for (const p of pointers) {
    const [na, nb] = mounted.map((r) => at(r, p));
    const view = (n: any) => (n ? { exists: true, value: n.value, isVisible: n.isVisible, isActive: n.isActive } : { exists: false });
    const [a, b] = [view(na), view(nb)];
    const c = view(at(mounted[2], p));
    if (!isDeepStrictEqual(a, b)) { const who = isDeepStrictEqual(c, a) ? 'probe' : isDeepStrictEqual(c, b) ? 'rebuilt' : 'neither'; verdict.set(who, (verdict.get(who) ?? 0) + 1); console.log('JUDGE', seedText, JSON.stringify(what).slice(0, 160), p, 'probe', z(a.value), a.exists, 'rebuilt', z(b.value), b.exists, 'reference', z(c.value), c.exists, '->', who); }
    if (lastExists.has(p) && lastExists.get(p) !== b.exists) existenceFlips++;
    lastExists.set(p, b.exists);
    if (!b.exists) inactiveSeen++;
    if (!isDeepStrictEqual(a, b)) {
      bad++;
      const kind = a.exists !== b.exists ? 'existence' : !isDeepStrictEqual(a.value, b.value) ? 'value' : 'flag';
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      if (badStates < 4 && (typeof a.value !== 'object' || typeof b.value !== 'object')) console.log('NODE', seedText, JSON.stringify(what).slice(0, 200), p, kind, 'probe', z(a.value), a.exists, 'rebuilt', z(b.value), b.exists);
    }
  }
  if (bad) badStates++;
};
compare({ op: 'load' });
const ops = Number(opsText ?? 300);
const sources = allLeaves.filter((l) => !l.derived && !l.path.includes('shared'));
const read = new Set<string>();
for (const l of allLeaves) for (const m of `${l.gate ?? ''} ${l.derived ?? ''}`.matchAll(/f\d+/g)) read.add(m[0]);
for (const o of allObjects) for (const m of `${o.gate ?? ''}`.matchAll(/f\d+/g)) read.add(m[0]);
const toggles = sources.filter((l) => read.has(l.path.at(-1)!) || l.path.at(-1) === 'sel');
for (let i = 0; i < ops; i++) {
  const r = rand();
  let what: any;
  if (mode === 'presence' && r < 0.12) {
    const c = context();
    what = { op: i, context: c };
    engines.forEach((e: any, j) => e.setContext(mounted[j], c));
  } else {
    let target: string;
    let value: unknown;
    if (r < 0.5) {
      const leaf = pick(r < 0.3 && toggles.length ? toggles : sources);
      target = ptr(leaf.path);
      value = leaf.path.at(-1) === 'sel' ? Math.floor(rand() * 5) : int();
    } else {
      const o = pick(allObjects.filter((x) => !x.path.includes('shared')));
      target = ptr(o.path);
      value = randomValue(o);
    }
    // Write through the closest live node on both engines: a switched-off target is written by its parent object.
    let path = target.split('/').slice(1);
    while (path.length && !at(mounted[1], ptr(path))) {
      const name = path.pop()!;
      value = { [name]: value };
    }
    what = { op: i, pointer: ptr(path), value };
    for (const m of mounted) at(m, ptr(path)).setValue(value);
  }
  compare(what);
}
console.log(`diff2 ${mode} seed=${seedText}: fields=${allLeaves.length} objects=${allObjects.length} ops=${ops} disagreeingStates=${badStates} sanity(existenceFlips=${existenceFlips}, absentNodeReadings=${inactiveSeen}) nodeDisagreementsByKind=${JSON.stringify(Object.fromEntries(kinds))} referenceSides=${JSON.stringify(Object.fromEntries(verdict))}`);
