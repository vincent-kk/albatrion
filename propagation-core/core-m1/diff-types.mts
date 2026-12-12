// Usage (from the verify schema-form package dir): node --import tsx diff-types.mts <presence|union> <seed> [ops=300]
// Probe 4 item 1: the presence/union generator of diff-ref.mts with mixed field types (T1-T7) and mixed values.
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
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const { loadArm } = await import(`${H}/bench/alternating/utils/loadArm.ts`);
const { probeEngine, createInstrument } = await import(process.argv[5] ?? `${P}/engine.ts`);
const instrument = createInstrument?.();
const rebuilt = (await loadArm({
  name: 'rebuilt',
  path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs',
})).engine;

const [mode, seedText, opsText] = process.argv.slice(2);
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
// Mixed values: numbers (fractions, -0), number spellings, booleans and their spellings, null, strings, '' and containers.
// Probe C item 6 'local' mode: half the values have an output equal to absence at their path ('' and empty containers).
const VALUES = (): unknown => (mode === 'local' && rand() < 0.5 ? pick<unknown>(['', {}, [], '']) : VALUES0());
const VALUES0 = () => pick<unknown>([int(), int(), 2.5, -0, String(int()), ' 2', '1e1', '9007199254740993', 'true', 'false',
  true, false, null, 'x', 'y', '', { a: int() }, {}, [int(), 'x'], [], 1, 0]);
const TYPES: any[] = [{ type: 'number' }, { type: 'number' }, { type: 'integer' }, { type: 'string' }, { type: 'string' }, { type: 'boolean' },
  { type: 'null' }, { type: ['string', 'number'] }, { type: ['number', 'null'] }, { type: 'number', nullable: true },
  { type: ['boolean', 'string'] }, { type: 'object', options: { terminal: true }, properties: { q: { type: 'number' } } },
  { type: 'array', options: { terminal: true }, items: { type: 'number' } }];
const typed = () => pick(TYPES);
let mismatchWrites = 0;
const readingTypes: Record<string, number> = {};
const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
const rel = (from: string[], to: string[]) => {
  let common = 0;
  while (common < to.length && common < from.length && to[common] === from[common]) common++;
  return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
};
const isUnder = (path: string[], top: string[]) => top.every((s, i) => path[i] === s);

// Schema model: objects hold props; a leaf is a number field. `gate` is a controls.active expression.
type Leaf = { kind: 'leaf'; path: string[]; derived?: string; dflt?: unknown; gate?: string; chain: number; ty?: any };
type Obj = { kind: 'obj'; path: string[]; props: Record<string, Node>; gate?: string; branches?: Branch[]; style?: string; groups?: { name: string; fields: string[] }[] };
type Branch = { gate: string; props: Record<string, Node>; tags?: string[] };
// Item 2 'select' mode: each host picks a selection style: exclusive oneOf gates, overlapping oneOf/anyOf gates,
// a discriminator with const/enum tags, or allOf fragments.
const STYLES = ['gate', 'overlap', 'disc', 'allOf'];
type Node = Leaf | Obj;
const contextKeys = ['k0', 'k1', 'k2'];
const allLeaves: Leaf[] = [];
const allObjects: Obj[] = [];

const condition = (owner: string[], candidates: Leaf[]): string => {
  const a = pick(candidates);
  const atom = (l: Leaf) => pick([`${rel(owner, l.path)} > 0`, `${rel(owner, l.path)} !== 2`, `${rel(owner, l.path)} <= 1`,
    `typeof ${rel(owner, l.path)} === "string"`, `${rel(owner, l.path)} === undefined`, `${rel(owner, l.path)} === "x"`, `${rel(owner, l.path)} === true`]);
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
    ? pick([`${rel(leaf.path, a.path)} + ${rel(leaf.path, b.path)}`, `(${rel(leaf.path, a.path)} - ${rel(leaf.path, b.path)}) * ${k}`,
        `${rel(leaf.path, a.path)} === undefined ? ${rel(leaf.path, b.path)} : ${rel(leaf.path, a.path)}`])
    : pick([`${rel(leaf.path, a.path)} + ${k}`, `(${rel(leaf.path, a.path)} + 1) * ${k} - 3`, `${rel(leaf.path, a.path)} + "s"`,
        `typeof ${rel(leaf.path, a.path)} === "number" ? "n" : ${rel(leaf.path, a.path)} === "x"`, `!${rel(leaf.path, a.path)}`]);
};

const root: Obj = { kind: 'obj', path: [], props: {} };
allObjects.push(root);
if ((mode === 'presence' || mode === 'departure' || mode === 'edge' || mode === 'virtual' || mode === 'cread' || mode === 'wait' || mode === 'local')) {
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
    else if (rand() < (mode === 'wait' ? 0.5 : 0.2)) leaf.dflt = int();
    parent.props[`f${i}`] = leaf;
    allLeaves.push(leaf);
  }
  // Gates: about a quarter of the fields and of the objects; a gate reads earlier-declared fields outside the
  // gated subtree (sibling or cousin fields) and context keys.
  const gated = [...allLeaves, ...allObjects.slice(1)].filter(() => rand() < 0.25);
  const free = (l: Leaf) => !l.derived && !gated.some((g) => isUnder(l.path, g.path));
  for (const node of gated) {
    let outside = allLeaves.filter((l) => free(l) && !isUnder(l.path, node.path));
    // Probe C item 2 'wait' mode: gates read pending defaults where they can (MODEL 253).
    if (mode === 'wait' && rand() < 0.8 && outside.some((l) => l.dflt !== undefined)) outside = outside.filter((l) => l.dflt !== undefined);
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
    o.style = mode === 'select' ? pick(STYLES) : mode === 'ifs' ? pick(['if', 'if', 'gate']) : 'gate';
    const sel: Leaf = o.style === 'disc' ? { kind: 'leaf', path: [...path, 'sel'], chain: 0, ty: { type: 'string' } } : { kind: 'leaf', path: [...path, 'sel'], chain: 0 };
    const base: Leaf = { kind: 'leaf', path: [...path, `b${n++}`], chain: 0 };
    o.props.sel = sel;
    o.props[base.path.at(-1)!] = base;
    allLeaves.push(sel, base);
    const count = o.style === 'if' ? 2 : 2 + Math.floor(rand() * 3);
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
        const leaf: Leaf = { kind: 'leaf', path: [...path, 'shared'], chain: 0, ty: b % 4 === 0 ? { type: 'number' } : { type: 'string' } };
        props.shared = leaf;
        if (b === 0) allLeaves.push(leaf);
      } else {
        const obj: Obj = { kind: 'obj', path: [...path, 'shared'], props: { x: { kind: 'leaf', path: [...path, 'shared', 'x'], chain: 0, ty: { type: 'string' } } } };
        props.shared = obj;
        if (b === 1) allObjects.push(obj), allLeaves.push(obj.props.x as Leaf);
      }
      if (depth < 3 && rand() < 0.35) props[`h${n++}`] = host([...path, `h${n - 1}`], depth + 1);
      o.branches!.push({ gate: o.style === 'overlap' ? `./sel >= ${b}` : `./sel === ${b}`, props,
        tags: o.style === 'disc' ? (rand() < 0.5 ? [`t${b}`] : [`t${b}`, `u${b}`]) : undefined });
    }
    return o;
  };
  root.props.top = host(['top'], 1);
  root.props.plain = { kind: 'leaf', path: ['plain'], chain: 0 };
  allLeaves.push(root.props.plain as Leaf);
  if (rand() < 2) root.props.second = host(['second'], 1);
}

// Item 5 'virtual' mode: up to three objects get a group of 2-3 direct leaf members and a string field whose formula
// reads the group's path (always ⊥ by MODEL line 176).
const groups: { path: string[]; fields: string[] }[] = [];
if (mode === 'virtual') {
  let k = 0;
  for (const o of allObjects) {
    const leaves = Object.keys(o.props).filter((n) => o.props[n].kind === 'leaf');
    if (k >= 3 || leaves.length < 2 || rand() < 0.3) continue;
    const fields = leaves.filter(() => rand() < 0.7).slice(0, 3);
    if (fields.length < 2) continue;
    const name = `g${k++}`;
    // Probe C item 5 ('virtual' with a sixth-position flag 'gdef'): a group active reading a non-member sibling and a
    // group default tuple (some elements undefined).
    const others = leaves.filter((n) => !fields.includes(n));
    const controls: any = {};
    if (process.argv.includes('gdef') && rand() < 0.8) {
      controls.default = fields.map(() => (rand() < 0.25 ? undefined : VALUES()));
      if (others.length && rand() < 0.7) controls.active = `../${pick(others)} ${pick(['!== 2', '> 0', '=== undefined'])}`;
    }
    // Probe C2 item 6 (flag 'gder'): a group `derived` reading a terminal number array beside it (any length, so wrong
    // shapes throw) and a group handler writing a non-member sibling; members lose their own defaults (V7).
    if (process.argv.includes('gder')) {
      if (rand() < 0.7) {
        const src: Leaf = { kind: 'leaf', path: [...o.path, `gs${k}`], chain: 0, ty: { type: 'array', options: { terminal: true }, items: { type: 'number' } } };
        o.props[`gs${k}`] = src;
        allLeaves.push(src);
        controls.derived = `../gs${k}`;
        delete controls.default;
        for (const f of fields) delete (o.props[f] as Leaf).dflt;
      }
      const target = others.find((n) => !(o.props[n] as Leaf).derived);
      if (target && rand() < 0.6) controls.injectTo = (v: unknown) => ({ [`../${target}`]: v === undefined ? 1 : 2 });
      if (others.length && !controls.active && rand() < 0.6) controls.active = `../${pick(others)} ${pick(['!== 2', '> 0', '=== undefined'])}`;
    }
    (o.groups ??= []).push({ name, fields, ...(Object.keys(controls).length ? { controls } : {}) } as any);
    groups.push({ path: [...o.path, name], fields });
    const reader: Leaf = { kind: 'leaf', path: [...o.path, `gr${k}`], chain: 0, ty: { type: 'string' }, derived: `../${name} === undefined ? "absent" : "present"` };
    o.props[`gr${k}`] = reader;
    allLeaves.push(reader);
  }
}
// Probe C item 1 'cread' mode: 8 derived readers and 4 gated readers of object outputs (MODEL 162, 212). A reader
// never sits inside the object it reads, and nothing reads a reader, so the form stays acyclic.
if (mode === 'cread') {
  const atoms = (from: string[], o: Obj) => {
    const r = rel(from, o.path);
    const k = pick(Object.keys(o.props).length ? Object.keys(o.props) : ['none']);
    return [`${r} === undefined ? "absent" : "present"`, `typeof (${r})["${k}"]`, `(${r})["${k}"] + 1`, `(${r})["${k}"] === undefined ? 0 : (${r})["${k}"]`,
      `${r} !== undefined && (${r})["${k}"] !== 2`];
  };
  const targets = allObjects.slice(1);
  const box: Obj = { kind: 'obj', path: ['cr'], props: {} };
  root.props.cr = box;
  allObjects.push(box);
  for (let k = 0; k < 12; k++) {
    const o = pick(targets);
    const q = rand() < 0.5 ? root : box;
    const leaf: Leaf = { kind: 'leaf', path: [...q.path, `cr${k}`], chain: 9, ty: { type: ['string', 'number', 'boolean'] } };
    if (k < 8) leaf.derived = pick(atoms(leaf.path, o));
    else leaf.gate = `${rel(leaf.path, o.path)} !== undefined && ${pick([`(${rel(leaf.path, o.path)})["${pick(Object.keys(o.props).length ? Object.keys(o.props) : ['none'])}"] !== 2`, 'true'])}`;
    q.props[`cr${k}`] = leaf;
    allLeaves.push(leaf);
  }
}
const toSchema = (node: Node): any => {
  if (node.kind === 'leaf') {
    const controls: any = {};
    if (node.derived) controls.derived = node.derived;
    if (node.gate) controls.active = node.gate;
    if ((mode === 'departure' || mode === 'select' || mode === 'edge') && !node.path.includes('shared') && rand() < 0.35) {
      if (rand() < 0.5) controls.unsetOnInactive = rand() < 0.6;
      else controls.inactiveValue = VALUES();
    }
    node.ty ??= node.path.at(-1) === 'sel' ? { type: 'number' } : typed();
    if (node.dflt !== undefined && rand() < 0.5) node.dflt = VALUES();
    return { ...node.ty, ...(node.dflt !== undefined ? { default: node.dflt } : {}), ...(Object.keys(controls).length ? { controls } : {}) };
  }
  const out: any = { type: 'object', properties: Object.fromEntries(Object.entries(node.props).map(([k, v]) => [k, toSchema(v)])) };
  if (node.gate) out.controls = { active: node.gate };
  if (node.groups) out.options = { virtual: Object.fromEntries(node.groups.map((g: any) => [g.name, { fields: g.fields, ...(g.controls ? { controls: g.controls } : {}) }])) };
  if ((mode === 'departure' || mode === 'select' || mode === 'edge') && node.path.length && !node.path.includes('shared') && rand() < 0.3) out.controls = { ...out.controls, unsetOnInactive: rand() < 0.6 };
  if (node.branches && node.style === 'if') {
    // Probe C item 3c 'ifs' mode: if/then/else with the shared host predicate (const, enum, maximum, required).
    out.if = pick([{ properties: { sel: { const: 0 } } }, { properties: { sel: { enum: [0, 2, 4] } } }, { required: ['sel'], properties: { sel: { maximum: 0 } } }, { properties: { sel: { type: 'integer', minimum: 0, maximum: 0 } } }]);
    out.then = { properties: Object.fromEntries(Object.entries(node.branches[0].props).map(([k, v]) => [k, toSchema(v)])) };
    out.else = { properties: Object.fromEntries(Object.entries(node.branches[1].props).map(([k, v]) => [k, toSchema(v)])) };
  } else if (node.branches) {
    const keyword = node.style === 'allOf' ? 'allOf' : node.style === 'overlap' && rand() < 0.5 ? 'anyOf' : 'oneOf';
    out[keyword] = node.branches.map((b) => {
      const properties = Object.fromEntries(Object.entries(b.props).map(([k, v]) => [k, toSchema(v)]));
      if (!b.tags) return { controls: { active: b.gate }, properties };
      return { properties: { sel: b.tags.length === 1 ? { const: b.tags[0] } : { enum: b.tags }, ...properties } };
    });
    if (node.style === 'disc') out.controls = { ...out.controls, discriminator: 'sel' };
  }
  return out;
};
const schema = toSchema(root);

// A random whole value of an object: every declared key (rarely one omitted); for a host, one branch's keys
// with `sel` set to fit it.
const randomValue = (node: Node): any => {
  if (node.kind === 'leaf') return VALUES();
  const out: any = {};
  for (const [k, v] of Object.entries(node.props)) if (rand() > (mode === 'wait' ? 0.5 : 0.1)) out[k] = randomValue(v);
  // Probe C item 8 ('extras' argument): undeclared keys in loads and whole writes.
  if (process.argv.includes('extras') && rand() < 0.35) out[pick(['zz', 'yy', 'xq'])] = VALUES();
  if (node.branches) {
    const b = Math.floor(rand() * node.branches.length);
    out.sel = node.branches[b].tags ? pick(node.branches[b].tags!) : b;
    for (const [k, v] of Object.entries(node.branches[b].props)) if (rand() > 0.1) out[k] = randomValue(v);
  }
  return out;
};
const context = () => Object.fromEntries(contextKeys.map((k) => [k, Math.floor(rand() * 3)]));
const initialContext = context();
const initial = randomValue(root);
if ((globalThis as any).__harvest) { (globalThis as any).__harvest(schema, initial); throw new Error('harvested'); }
const { referenceEngine } = await import('/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/scratch/refEngine.mts');
if (mode === 'ifs') {
  const { predicate, provider } = await import(`${P}/scratchc/predicate.mts`);
  (await import(process.argv[5] ?? `${P}/engine.ts`)).setConditionPredicate(predicate);
  referenceEngine.useSwitches({ conditionProvider: provider });
}
const engines = [probeEngine, referenceEngine];
const mounted = engines.map((e: any) => e.create(schema, initial, initialContext, e === probeEngine ? instrument : undefined));
const counters: any = instrument ?? (mounted[0] as any).form;
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
// 'nogroupnode' (diagnostic for stop question Q4): the group nodes themselves are left out of the comparison.
const pointers = [...new Set([...allObjects.map((o) => ptr(o.path)), ...allLeaves.map((l) => ptr(l.path)), ...(process.argv.includes('nogroupnode') ? [] : groups.map((g) => ptr(g.path)))])];
const virtualSanity = { groupWrites: 0, refusedShapes: 0, clears: 0 };
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));

let badStates = 0;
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
    if (nb) { const v = nb.value; const c = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v; readingTypes[c] = (readingTypes[c] ?? 0) + 1; }
    const [a, b] = [view(na), view(nb)];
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
// Item 3 'edge' mode: listeners on every field occurrence of the probe; after each operation the expected calls are
// the pointers whose reference value differs between the operation's endpoints (MODEL line 436), once each.
const calls = new Map<string, number>();
const { compile } = await import(process.argv[5] ?? '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1/engine.ts');
const graph = compile(schema);
if (mode === 'edge') graph.pointer.forEach((p: string, id: number) => {
  if (graph.kind[id] > 2) return;
  (mounted[0] as any).form.node(id).subscribe(() => calls.set(p, (calls.get(p) ?? 0) + 1));
});
const edge = { batches: 0, manual: 0, resets: 0, deliveryBad: 0, notified: 0 };
const snapshot = () => new Map(pointers.map((p) => [p, at(mounted[1], p)?.value]));
const writeOne = (i: number, r: number, manual: boolean, inBatch = false) => {
  let target: string;
  let value: unknown;
  if (r < 0.5) {
    const leaf = pick(r < 0.3 && toggles.length ? toggles : sources);
    target = ptr(leaf.path);
    value = VALUES();
  } else {
    const o = pick(allObjects.filter((x) => !x.path.includes('shared')));
    target = ptr(o.path);
    value = randomValue(o);
  }
  // Inside a batch the reference collects its members unapplied, so the live target is found on the probe and the
  // reference receives the same path (its fold applies the members in order).
  const judge = inBatch ? mounted[0] : mounted[1];
  let path = target.split('/').slice(1);
  while (path.length && !at(judge, ptr(path))) {
    const name = path.pop()!;
    value = { [name]: value };
  }
  if (inBatch) {
    at(mounted[0], ptr(path)).setValue(value);
    mounted[1].writePath(ptr(path), value);
  } else for (const m of mounted) manual ? at(m, ptr(path)).setValueManual(value) : at(m, ptr(path)).setValue(value);
  return { pointer: ptr(path), value, manual };
};
for (let i = 0; i < ops; i++) {
  const r = rand();
  let what: any;
  const before = mode === 'edge' ? snapshot() : null;
  calls.clear();
  if (mode === 'virtual' && groups.length && r >= 0.12 && r < 0.35) {
    const g = pick(groups);
    const k = rand();
    const value = k < 0.7 ? g.fields.map(() => VALUES()) : k < 0.85 ? undefined : pick<unknown>([[1], 'x', [1, 2, 3, 4], null]);
    if (k >= 0.7 && k < 0.85) virtualSanity.clears++;
    if (k >= 0.85) virtualSanity.refusedShapes++;
    virtualSanity.groupWrites++;
    what = { op: i, group: ptr(g.path), value };
    if (at(mounted[1], ptr(g.path))) for (const m of mounted) at(m, ptr(g.path)).setValue(value);
  } else if (mode === 'edge' && r >= 0.12 && r < 0.5) {
    const k = rand();
    if (k < 0.3) {
      edge.batches++;
      const members: unknown[] = [];
      const n = 2 + Math.floor(rand() * 3);
      // Both engines run the same member list: each member's target is chosen against the reference state.
      mounted[0].batch(() => mounted[1].batch(() => { for (let j = 0; j < n; j++) members.push(writeOne(i, rand(), false, true)); }));
      what = { op: i, batch: members };
    } else if (k < 0.6) {
      edge.manual++;
      what = { op: i, ...writeOne(i, rand(), true) };
    } else {
      edge.resets++;
      const candidates = [...allObjects.slice(1), ...allLeaves].map((n) => ptr(n.path)).filter((p) => at(mounted[1], p));
      const p = pick(candidates.length ? candidates : ['']);
      what = { op: i, reset: p };
      for (const m of mounted) at(m, p).resetSubtree();
    }
  } else if ((mode === 'presence' || mode === 'departure' || mode === 'edge' || mode === 'virtual' || mode === 'cread' || mode === 'wait' || mode === 'local') && r < 0.12) {
    const c = context();
    what = { op: i, context: c };
    engines.forEach((e: any, j) => e.setContext(mounted[j], c));
  } else {
    let target: string;
    let value: unknown;
    if (r < 0.5) {
      const leaf = pick(r < 0.3 && toggles.length ? toggles : sources);
      target = ptr(leaf.path);
      value = leaf.path.at(-1) === 'sel' ? (leaf.ty?.type === 'string' ? pick(['t0', 't1', 't2', 't3', 'u1', 'u2', 'zz']) : Math.floor(rand() * 5)) : VALUES();
      const t = leaf.ty?.type;
      const cls = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
      if (!(Array.isArray(t) ? t : [t]).includes(cls === 'number' ? (t === 'integer' ? 'integer' : 'number') : cls)) mismatchWrites++;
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
  if (process.argv[6] && i === 0) console.log('SCHEMA', JSON.stringify(process.argv[6].split('/').slice(1).reduce((n: any, k) => n?.properties?.[k], schema)), JSON.stringify(schema.properties.o2?.options));
  if (process.argv[6]) console.log('TRACE', i, JSON.stringify(what).slice(0, 160), process.argv[6], mounted.map((m) => JSON.stringify(at(m, process.argv[6])?.value) + '/' + at(m, process.argv[6])?.isActive).join(' | '));
  compare(what);
  if (before) {
    for (const p of pointers) {
      const expected = isDeepStrictEqual(before.get(p), at(mounted[1], p)?.value) ? 0 : 1;
      const got = calls.get(p) ?? 0;
      edge.notified += got;
      if (got !== expected) {
        edge.deliveryBad++;
        if (edge.deliveryBad <= 3) console.log('DELIVERY', seedText, JSON.stringify(what).slice(0, 200), p, 'expected', expected, 'got', got);
      }
    }
  }
}
if (mode === 'edge') console.log(`edge sanity=${JSON.stringify(edge)}`);
if (mode === 'virtual') console.log(`virtual groups=${groups.length} sanity=${JSON.stringify(virtualSanity)}`);
const pf = (mounted[0] as any).form;
if (mode === 'virtual') console.log(`virtual gdef sanity groups=${groups.length} groupDefaultsApplied=${counters.groupDefaults} throws=${counters.throws}`);
if (process.argv.includes('extras')) console.log(`extras sanity extrasSeen=${counters.extrasSeen}`);
if (mode === 'local') console.log(`local sanity quietChanges=${counters.quietChanges}`);
if (mode === 'wait') console.log(`wait sanity waited=${counters.waited}`);
if (mode === 'cread') console.log(`cread sanity produced=${counters.producedChanges}`);
console.log(`diff-types styles=${allObjects.filter((o) => o.style).map((o) => o.style).join('+')} departures=${counters.departures} restores=${counters.restores} mismatchWrites=${mismatchWrites} readingTypes=${JSON.stringify(readingTypes)} ${mode} seed=${seedText}: fields=${allLeaves.length} objects=${allObjects.length} ops=${ops} disagreeingStates=${badStates} sanity(existenceFlips=${existenceFlips}, absentNodeReadings=${inactiveSeen}) nodeDisagreementsByKind=${JSON.stringify(Object.fromEntries(kinds))}`);
