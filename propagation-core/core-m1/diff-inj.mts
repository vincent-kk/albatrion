// Usage (from the verify schema-form package dir): node --import tsx diff-inj.mts <seed> [ops=300] [engine path]
// Check B, item 3: injectTo against the reference interpreter. Number fields in nested objects; about a third
// carry an injectTo handler whose return targets later-declared fields (a DAG, so chains end): siblings by a
// relative path, fields across objects by a relative or an absolute path, one or two targets, conditional
// returns and an `undefined` entry; some targets are derived fields (the write is a manual value) and some carry
// their own rule (chains). Not covered: targets in array items, handlers that throw, budget exhaustion.
// After every operation: the root value and every pointer's existence and value.
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const [seedText, opsText, enginePath] = process.argv.slice(2);
const { probeEngine, createInstrument } = await import(enginePath ?? `${P}/engine-inj.ts`);
const instrument = createInstrument?.();
let budgetErrors = 0;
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
type Leaf = { path: string[]; derived?: string; rule?: (v: unknown) => unknown; ruleText?: string };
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
for (let i = 0; i < 16; i++) {
  const parent = pick(objects);
  const leaf: Leaf = { path: [...parent.path, `f${i}`] };
  parent.props[`f${i}`] = leaf;
  leaves.push(leaf);
}
// Declaration order is preorder; a rule targets fields later in that order so chains end.
const order: Leaf[] = [];
const walk = (o: Obj) => { for (const v of Object.values(o.props)) ('props' in v ? walk(v) : order.push(v)); };
walk(root);
order.forEach((leaf, i) => {
  const later = order.slice(i + 1);
  if (later.length && i > 1 && rand() < 0.2) {
    const a = pick(order.slice(0, i));
    leaf.derived = `${rel(leaf.path, a.path)} + 1`;
  }
  // Probe C2 item 7 (fourth argument 'cycle'): a rule may also target an earlier field, so chains can run into the
  // injection chain limit (B1); after a refused layer both arms commit the first solved state and keep being compared.
  const cyc = process.argv[5] === 'cycle';
  if ((later.length || cyc) && rand() < 0.35) {
    const pool = cyc ? order.filter((x) => x !== leaf) : later;
    const t1 = pick(pool);
    const t2 = pick(pool);
    const k = Math.floor(rand() * 3) + 1;
    const r1 = rel(leaf.path, t1.path);
    const a2 = '/' + t2.path.join('/');
    const form = Math.floor(rand() * 4);
    leaf.ruleText = `${form}:${r1}:${a2}:${k}`;
    leaf.rule = (v: unknown) => {
      if (typeof v !== 'number') return {};
      if (form === 0) return { [r1]: v + k };
      if (form === 1) return { [r1]: v, [a2]: v * k };
      if (form === 2) return v > 0 ? { [r1]: v } : { [a2]: -v + k };
      return { [r1]: v - k, [a2]: undefined };
    };
  }
});
const toSchema = (o: Obj): any => ({
  type: 'object',
  properties: Object.fromEntries(Object.entries(o.props).map(([k, v]) => {
    if ('props' in v) return [k, toSchema(v)];
    const controls: any = {};
    if (v.derived) controls.derived = v.derived;
    if (v.rule) controls.injectTo = v.rule;
    return [k, { type: 'number', ...(Object.keys(controls).length ? { controls } : {}) }];
  })),
});
const schema = toSchema(root);
const randomValue = (o: Obj): any => {
  const out: any = {};
  for (const [k, v] of Object.entries(o.props)) {
    if ('props' in v) { if (rand() > 0.2) out[k] = randomValue(v); }
    else if (rand() > 0.3) out[k] = int();
  }
  return out;
};
const initial = randomValue(root);
const mounted = [probeEngine, referenceEngine].map((e: any) => e.create(schema, initial, undefined, e === probeEngine ? instrument : undefined));
const counters: any = instrument ?? (mounted[0] as any).form;
const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
const pointers = [...objects.map((o) => ptr(o.path)), ...leaves.map((l) => ptr(l.path))];
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
let badStates = 0;
const kinds = new Map<string, number>();
const compare = (what: unknown) => {
  let bad = 0;
  const note = (kind: string, detail: string) => {
    bad++;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    if (badStates < 3) console.log(kind, seedText, JSON.stringify(what).slice(0, 200), detail);
  };
  const [ra, rb] = mounted.map((r) => r.value);
  if (!same(ra, rb)) note('root', `probe ${JSON.stringify(ra)} ref ${JSON.stringify(rb)}`);
  for (const p of pointers) {
    const [na, nb] = mounted.map((r) => at(r, p));
    const [a, b] = [na ? { v: na.value } : null, nb ? { v: nb.value } : null];
    if (!same(a, b)) note('node', `${p} probe ${z(a?.v)} ref ${z(b?.v)}`);
  }
  // B1: the reported budget errors compare too (sorted member paths).
  const errs = mounted.map((m) => JSON.stringify([...(m.error ?? [])].sort()));
  if (errs[0] !== '[]' || errs[1] !== '[]') budgetErrors++;
  if (errs[0] !== errs[1]) note('error', `probe ${errs[0]} ref ${errs[1]}`);
  if (bad) badStates++;
};
compare({ op: 'load', initial });
const ops = Number(opsText ?? 300);
const sanity = { rules: leaves.filter((l) => l.rule).length, leafWrites: 0, wholeWrites: 0, injectionsApplied: 0 };
for (let i = 0; i < ops; i++) {
  let target: string;
  let value: unknown;
  if (rand() < 0.7) {
    target = ptr(pick(rand() < 0.6 ? leaves.filter((l) => l.rule) : leaves).path);
    value = int();
    sanity.leafWrites++;
  } else {
    const o = pick(objects);
    target = ptr(o.path);
    value = randomValue(o);
    sanity.wholeWrites++;
  }
  const what = { op: i, target, value };
  for (const m of mounted) at(m, target).setValue(value);
  if (process.argv[6] === 'trace') console.log('TRACE', i, JSON.stringify(what), mounted.map((m) => JSON.stringify(m.value) + ' err=' + JSON.stringify(m.error)).join(' || '));
  compare(what);
  // After a budget error the form's later states are skipped (the judge's rule since probe 3).
  if (mounted.some((m) => m.error && m.error.length)) { console.log(`diff-inj stopped after a budget error at op ${i}`); break; }
}
sanity.injectionsApplied = counters.injected ?? -1;
console.log(`diff-inj seed=${seedText}: ops=${ops} budgetErrorStates=${budgetErrors} disagreeingStates=${badStates} sanity=${JSON.stringify(sanity)} byKind=${JSON.stringify(Object.fromEntries(kinds))} rules=${JSON.stringify(leaves.filter((l) => l.rule).map((l) => [ptr(l.path), l.ruleText]))}`);
