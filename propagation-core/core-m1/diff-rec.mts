// Usage (from the verify schema-form package dir): node --import tsx diff-rec.mts <seed> [ops=300]
// Check B, item 4 ($ref recursion): a recursive tree `node = { amount, total: derived, label: string with a default,
// flag: boolean, extra: gated by flag, kids: array of $ref node }` plus outside fields, against the reference.
// Operations at random live tree nodes found on the reference: leaf writes (mixed values), whole node writes with
// random subtrees, whole kids writes changing extent, insert/remove/push/pop of kids. After each operation the root
// value and every pointer of the reference's current tree (existence and value) are compared.
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1';
const { probeEngine } = await import(process.argv[4] ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const [seedText, opsText] = process.argv.slice(2);
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
const VALUES = () => pick<unknown>([int(), int(), 2.5, String(int()), 'true', true, false, null, 'x', '', undefined]);

const formulas = ['../amount + 1', '../amount === undefined ? "none" : ../amount * 2', 'typeof ../label === "string" ? ../amount : -1'];
const node: any = {
  type: 'object',
  properties: {
    amount: { type: 'number' },
    total: { type: pick(['number', 'string']), controls: { derived: pick(formulas) } },
    label: { type: 'string', default: pick(['L', 'M']) },
    flag: { type: 'boolean' },
    extra: { type: 'number', default: 3, controls: { active: '../flag === true' } },
    kids: { type: 'array', items: { $ref: '#/$defs/node' } },
  },
};
const schema = { type: 'object', properties: { top: { $ref: '#/$defs/node' }, out: { type: 'number' } }, $defs: { node } };
const tree = (depth: number): any => {
  const v: any = {};
  if (rand() < 0.8) v.amount = int();
  if (rand() < 0.3) v.label = pick(['a', '', 5]);
  if (rand() < 0.4) v.flag = rand() < 0.5;
  if (rand() < 0.2) v.extra = int();
  if (depth < 4 && rand() < 0.7) v.kids = Array.from({ length: Math.floor(rand() * 3) }, () => tree(depth + 1));
  return v;
};
const initial = { top: tree(0), out: 1 };
const mounted = [probeEngine, referenceEngine].map((e: any) => e.create(schema, initial));
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const pointersOf = (v: any, base: string, out: string[]) => {
  out.push(base);
  if (v === null || typeof v !== 'object') return out;
  for (const k of Object.keys(v)) pointersOf(v[k], `${base}/${k}`, out);
  return out;
};
const nodes = () => {
  const out: string[] = [];
  const walk = (p: string, v: any) => {
    out.push(p);
    (v?.kids ?? []).forEach((k: any, i: number) => walk(`${p}/kids/${i}`, k));
  };
  walk('/top', at(mounted[1], '/top')?.value);
  return out.filter((p) => at(mounted[1], p));
};
const sanity = { leafWrites: 0, nodeWrites: 0, kidsWrites: 0, inserted: 0, removed: 0, pushed: 0, popped: 0, maxDepth: 0 };
let bad = 0;
const compare = (what: unknown) => {
  const ps = new Set([...pointersOf(mounted[0].value, '', []), ...pointersOf(mounted[1].value, '', [])]);
  let wrong = !same(mounted[0].value, mounted[1].value);
  for (const p of ps) {
    const [a, b] = mounted.map((r) => at(r, p));
    if (!!a !== !!b || (a && !same(a.value, b.value))) wrong = true;
    sanity.maxDepth = Math.max(sanity.maxDepth, p.split('/kids/').length - 1);
  }
  if (wrong) {
    bad++;
    if (bad <= 3) console.log('DISAGREE', seedText, JSON.stringify(what).slice(0, 300), '\n probe', JSON.stringify(mounted[0].value), '\n ref  ', JSON.stringify(mounted[1].value));
  }
};
compare({ op: 'load' });
const ops = Number(opsText ?? 300);
for (let i = 0; i < ops; i++) {
  const p = pick(nodes());
  const r = rand();
  let what: any;
  const kids = at(mounted[1], `${p}/kids`);
  const n = (kids?.value ?? []).length;
  if (r < 0.35) {
    const leaf = pick(['amount', 'label', 'flag', 'total', 'extra']);
    const target = at(mounted[1], `${p}/${leaf}`) ? `${p}/${leaf}` : p;
    const value = target === p ? { [leaf]: VALUES() } : VALUES();
    what = { op: i, write: target, value };
    for (const m of mounted) at(m, target).setValue(value);
    sanity.leafWrites++;
  } else if (r < 0.45) {
    const value = tree(p.split('/kids/').length);
    what = { op: i, write: p, value };
    for (const m of mounted) at(m, p).setValue(value);
    sanity.nodeWrites++;
  } else if (r < 0.55 && kids) {
    const value = Array.from({ length: Math.floor(rand() * 4) }, () => tree(3));
    what = { op: i, write: `${p}/kids`, value };
    for (const m of mounted) at(m, `${p}/kids`).setValue(value);
    sanity.kidsWrites++;
  } else if (r < 0.75 && kids) {
    const index = Math.floor(rand() * (n + 1));
    const value = tree(3);
    what = { op: i, insert: `${p}/kids`, index, value };
    for (const m of mounted) at(m, `${p}/kids`).insert(index, value);
    sanity.inserted++;
  } else if (r < 0.88 && kids && n) {
    const index = Math.floor(rand() * n);
    what = { op: i, remove: `${p}/kids`, index };
    for (const m of mounted) at(m, `${p}/kids`).remove(index);
    sanity.removed++;
  } else if (r < 0.95 && kids) {
    const value = tree(3);
    what = { op: i, push: `${p}/kids`, value };
    for (const m of mounted) at(m, `${p}/kids`).push(value);
    sanity.pushed++;
  } else if (kids && n) {
    what = { op: i, pop: `${p}/kids` };
    for (const m of mounted) at(m, `${p}/kids`).pop();
    sanity.popped++;
  } else continue;
  compare(what);
}
console.log(`diff-rec seed=${seedText}: ops=${ops} disagreeingStates=${bad} sanity=${JSON.stringify(sanity)}`);
