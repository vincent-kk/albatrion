// Usage (from the verify schema-form package dir): node --import tsx diff-cyc.mts <seed> [ops=300]
// Check B, item 2: loops among derived fields against the reference interpreter. The generated schema has
// sources in nested objects, 1-3 loops of 2-4 derived members (each member reads the previous member and maybe a
// source; formulas that converge, alternate or diverge, so some reach the budget), acyclic derived readers of
// members, and acyclic chains elsewhere. Operations: source writes, leaf writes of loop members and readers
// (manual values), whole object writes (invalidation) and root writes. After every operation: the root value,
// every pointer's existence and value, and the budget error's member list.
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const [seedText, opsText, enginePath] = process.argv.slice(2);
const { probeEngine } = await import(enginePath ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
const rel = (from: string[], to: string[]) => {
  let common = 0;
  while (common < to.length && common < from.length && to[common] === from[common]) common++;
  return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
};
type Leaf = { path: string[]; derived?: string; role: 'source' | 'member' | 'reader' | 'chain' };
type Obj = { path: string[]; props: Record<string, any> };
const root: Obj = { path: [], props: {} };
const objects: Obj[] = [root];
for (let i = 0; i < 4; i++) {
  const parent = pick(objects.filter((o) => o.path.length < 2));
  const o: Obj = { path: [...parent.path, `o${i}`], props: {} };
  parent.props[`o${i}`] = o;
  objects.push(o);
}
const leaves: Leaf[] = [];
const place = (name: string, role: Leaf['role']) => {
  const parent = pick(objects);
  const leaf: Leaf = { path: [...parent.path, name], role };
  parent.props[name] = leaf;
  leaves.push(leaf);
  return leaf;
};
const sources = Array.from({ length: 6 }, (_, i) => place(`s${i}`, 'source'));
const loops: Leaf[][] = [];
let convergingLoops = 0;
let n = 0;
for (let k = 0, count = 1 + Math.floor(rand() * 3); k < count; k++) {
  const members = Array.from({ length: 2 + Math.floor(rand() * 3) }, () => place(`m${n++}`, 'member'));
  // About three quarters of the loops are built only from forms that reach a fixed point within a few sweeps
  // (copies, clamps, min/max with a source, absorption), as a real form's loops do.
  const converging = rand() < 0.75;
  if (converging) convergingLoops++;
  members.forEach((m, i) => {
    const prev = members[(i + members.length - 1) % members.length];
    const p = rel(m.path, prev.path);
    const s = rel(m.path, pick(sources).path);
    m.derived = converging ? pick([
      `${p}`, // copies
      `${p} > 10 ? 10 : ${p}`, // clamps above
      `${p} < 0 ? 0 : ${p}`, // clamps below
      `${p} > ${s} ? ${s} : ${p}`, // min with a source
      `${p} < ${s} ? ${s} : ${p}`, // max with a source
      `${p} * 0 + ${s}`, // absorbs
    ]) : pick([
      `${p} + 1`, // diverges once a value is present
      `${p}`, // copies: converges
      `${p} * 0 + ${s}`, // absorbs: converges
      // No `-x` or `%`: they produce -0, and whether a write of 0 over -0 is equal is the open question Q1.
      `${p} > 0 ? ${p} - 3 : ${p} + ${s}`, // bounded: may cycle without converging
      `0 - ${p}`, // alternates when the loop has odd parity
      `${p} > 3 ? ${s} : ${p} + 1`, // climbs then resets
    ]);
  });
  loops.push(members);
  for (let r = 0; r < 2; r++) {
    const reader = place(`r${n++}`, 'reader');
    reader.derived = `${rel(reader.path, pick(members).path)} + ${rel(reader.path, pick(sources).path)}`;
  }
}
for (let c = 0; c < 4; c++) {
  const leaf = place(`c${n++}`, 'chain');
  const from = pick(leaves.filter((l) => l !== leaf && (l.role === 'source' || l.role === 'chain')));
  leaf.derived = `${rel(leaf.path, from.path)} * 2`;
}
const toSchema = (o: Obj): any => ({
  type: 'object',
  properties: Object.fromEntries(Object.entries(o.props).map(([k, v]) =>
    [k, 'props' in v ? toSchema(v) : { type: 'number', ...(v.derived ? { controls: { derived: v.derived } } : {}) }])),
});
const schema = toSchema(root);
const randomValue = (o: Obj): any => {
  const out: any = {};
  for (const [k, v] of Object.entries(o.props)) {
    if ('props' in v) { if (rand() > 0.2) out[k] = randomValue(v); }
    else if (v.role === 'source' ? rand() > 0.1 : rand() > 0.6) out[k] = int();
  }
  return out;
};
const initial = randomValue(root);
const mounted = [probeEngine, referenceEngine].map((e: any) => e.create(schema, initial));
const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
const pointers = [...objects.map((o) => ptr(o.path)), ...leaves.map((l) => ptr(l.path))];
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
let badStates = 0;
const sanity = { exhaustedOps: 0, repeats: 0, sourceWrites: 0, memberWrites: 0, wholeWrites: 0 };
const kinds = new Map<string, number>();
// Criterion (owner decision 21:43): (a) every state of an operation without a budget error, in a form that has
// had none so far, equals the reference; (b) an operation the reference ends with a budget error also reports
// an error in the probe naming the loop (members a subset of the reference's); later states are not compared.
let compared = 0;
let skipped = 0;
let formFailed = false;
let refErrors = 0;
const compare = (what: unknown) => {
  if (mounted[1].error) refErrors++;
  if (formFailed) {
    skipped++;
    return;
  }
  if (mounted[1].error) {
    formFailed = true;
    sanity.exhaustedOps++;
    const ea = mounted[0].error as string[] | null;
    const eb = mounted[1].error as string[];
    compared++;
    if (!ea || !ea.length || !ea.every((m) => eb.includes(m))) {
      badStates++;
      kinds.set('error', (kinds.get('error') ?? 0) + 1);
      if (badStates < 4) console.log('error', seedText, JSON.stringify(what).slice(0, 200), `probe ${JSON.stringify(ea)} ref ${JSON.stringify(eb)}`);
    }
    return;
  }
  compared++;
  let bad = 0;
  const note = (kind: string, detail: string) => {
    bad++;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    if (badStates < 3) console.log(kind, seedText, JSON.stringify(what).slice(0, 200), detail);
  };
  const [ra, rb] = mounted.map((r) => r.value);
  if (!same(ra, rb)) note('root', `probe ${JSON.stringify(ra)} ref ${JSON.stringify(rb)}`);
  if (mounted[0].error) note('error', `probe ${JSON.stringify(mounted[0].error)} ref null`);
  for (const p of pointers) {
    const [na, nb] = mounted.map((r) => at(r, p));
    const [a, b] = [na ? { v: na.value } : null, nb ? { v: nb.value } : null];
    if (!same(a, b)) note('node', `${p} probe ${z(a?.v)} ref ${z(b?.v)}`);
  }
  if (bad) badStates++;
};
console.log(JSON.stringify(loops.map((l) => l.map((m) => [ptr(m.path), m.derived]))));
compare({ op: "load", initial });
const ops = Number(opsText ?? 300);
const members = loops.flat();
for (let i = 0; i < ops; i++) {
  const r = rand();
  let target: string;
  let value: unknown;
  if (r < 0.45) {
    target = ptr(pick(sources).path);
    value = int();
    sanity.sourceWrites++;
  } else if (r < 0.75) {
    target = ptr(pick(rand() < 0.75 ? members : leaves.filter((l) => l.role === 'reader' || l.role === 'chain')).path);
    value = int();
    sanity.memberWrites++;
  } else {
    const o = pick(objects);
    target = ptr(o.path);
    value = randomValue(o);
    sanity.wholeWrites++;
  }
  const what = { op: i, target, value };
  for (const m of mounted) at(m, target).setValue(value);
  if (mounted[1].error && !formFailed) console.log("FIRST", i, JSON.stringify(what), JSON.stringify(mounted[1].error), JSON.stringify(mounted[1].value));
  compare(what);
}
sanity.repeats = (mounted[0] as any).form?.repeats ?? -1;
(sanity as any).converging = convergingLoops;
console.log(`diff-cyc seed=${seedText}: loops=${loops.map((l) => l.length).join('+')} ops=${ops} disagreeingStates=${badStates} compared=${compared} skipped=${skipped} refErrorOps=${refErrors} sanity=${JSON.stringify(sanity)} byKind=${JSON.stringify(Object.fromEntries(kinds))}`);
