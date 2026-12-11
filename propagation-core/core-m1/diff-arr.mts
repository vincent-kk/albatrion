// Usage (from the verify schema-form package dir): node --import tsx diff-arr.mts <seed> [ops=300] [judge=reference|rebuilt]
// Check B, item 1: arrays of objects against the reference interpreter. The generated schema has outside number
// fields and 1-2 arrays whose items are objects with number leaves (some with defaults), derived fields reading
// item siblings and outside fields, a `controls.active` field, a nested union (oneOf on `./sel`) and a nested
// array of objects (depth 2) whose formulas read the enclosing item and the root. Operations: leaf writes inside
// and outside the arrays (derived fields included, which hold manual values), item and object whole writes,
// whole array writes changing the extent, insert/remove at any index, push and pop, at both depths.
// After every operation: the root value and, for every pointer the schema instantiates at either engine's
// current extents, existence, value, isVisible and isActive. Leaves compare with `===` plus NaN = NaN.
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const H = '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form';
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const { probeEngine, createInstrument } = await import(process.argv[5] ?? `${P}/engine.ts`);
const instrument = createInstrument?.();
// Optional sixth argument 'inject' (probe 4 item 6): item leaves carry injectTo rules into their item and outside.
const injecting = process.argv[6] === 'inject';
const [seedText, opsText, judgeName] = process.argv.slice(2);
const judge = judgeName === 'rebuilt'
  ? (await (await import(`${H}/bench/alternating/utils/loadArm.ts`)).loadArm({ name: 'rebuilt', path: '/Users/Vincent/Workspace/albatrion-union-design/step-engine/ratio-1210/bundles/rebuilt-3b280e2a9/index.mjs' })).engine
  : (await import(`${P}/scratch/refEngine.mts`)).referenceEngine;
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
const up = (n: number) => Array(n).fill('..').join('/');

// Item template of depth-2 arrays: { a, b: derived from the enclosing item and the root, c with a default }.
const inner = (depthFromRoot: number) => ({
  type: 'object',
  properties: {
    a: { type: 'number' },
    b: { type: 'number', controls: { derived: pick([`../a + ${up(3)}/n0`, `../a * 2 - ${up(depthFromRoot + 1)}/f0`]) } },
    c: { type: 'number', default: 7 },
  },
});
// Item template of top-level arrays; `d` is the item's depth below the root (array path length + 1).
const item = (d: number) => {
  const props: any = {
    n0: { type: 'number' },
    n1: { type: 'number', default: pick([1, 2, 3]) },
    d0: { type: 'number', controls: { derived: pick(['../n0 + 1', '../n0 + ../n1', `../n0 - ${up(d + 1)}/f1`]) } },
    d1: { type: 'number', controls: { derived: pick([`../d0 * 2`, `${up(d + 1)}/f2 + ../n1`]) } },
    g: { type: 'number', controls: { active: pick(['../n0 > 0', `${up(d + 1)}/f3 !== 2`, '../n1 <= 1']) } },
    u: {
      type: 'object',
      properties: { sel: { type: 'number' } },
      oneOf: [
        { controls: { active: './sel === 0' }, properties: { p: { type: 'number', default: 4 } } },
        { controls: { active: './sel === 1' }, properties: { q: { type: 'number' }, r: { type: 'number', controls: { derived: '../q + 1' } } } },
      ],
    },
  };
  if (rand() < 0.8) props.sub = { type: 'array', items: inner(d + 2) };
  if (injecting) {
    props.n0.controls = { injectTo: pick([(v: unknown) => (typeof v === 'number' ? { '../n1': v + 1 } : {}), (v: unknown) => ({ '../n1': v === undefined ? 0 : 7 })]) };
    props.d1.controls = { ...props.d1.controls, injectTo: pick([(v: unknown) => ({ [`${up(d + 1)}/f0`]: v }), (v: unknown) => (typeof v === 'number' && v > 3 ? { '../u/sel': 1 } : {})]) };
  }
  return { type: 'object', properties: props };
};
const arrays: string[][] = [];
const props: any = { f0: { type: 'number' }, f1: { type: 'number' }, f2: { type: 'number', default: 5 }, f3: { type: 'number' } };
props.list = { type: 'array', items: item(2) };
arrays.push(['list']);
if (rand() < 0.7) {
  props.box = { type: 'object', properties: { tag: { type: 'number' }, rows: { type: 'array', items: item(3) } } };
  arrays.push(['box', 'rows']);
}
// Probe C item 1 (sixth argument 'cread'): root readers of the arrays' and the box's outputs (MODEL 162, 212).
if (process.argv[6] === 'cread') {
  props.cnt = { type: 'number', controls: { derived: '(../list)["length"]' } };
  props.first = { type: 'number', controls: { derived: '(../list)[0] === undefined ? -1 : ((../list)[0])["n0"]' } };
  props.sum = { type: 'number', controls: { derived: '(../list)["length"] > 1 ? ((../list)[1])["d1"] + ../cnt : 0' } };
  props.gl = { type: 'number', controls: { active: '(../list)["length"] > 1' } };
  if (props.box) props.boxr = { type: ['number', 'string'], controls: { derived: '(../box)["rows"] === undefined ? "none" : ((../box)["rows"])["length"] + ((../box)["tag"] === undefined ? 0 : 1)' } };
}
// Probe C2 item 1 (sixth argument 'xloop'): total sums the first six list items' n0 (reads the array's output) and
// each list item's pct reads its n0 and the root total: a loop across the array boundary (MODEL 212, 222).
const xloop = process.argv[6] === 'xloop';
if (xloop) {
  const term = (i: number) => `((../list)[${i}] === undefined ? 0 : (((../list)[${i}])["n0"] === undefined ? 0 : ((../list)[${i}])["n0"]))`;
  props.total = { type: 'number', controls: { derived: Array.from({ length: 6 }, (_, i) => term(i)).join(' + ') } };
  props.list.items.properties.pct = { type: 'number', controls: { derived: pick(['../../../total === 0 ? 0 : ../n0 * 100 / ../../../total', '../d0 + ../../../total']) } };
}
const schema = { type: 'object', properties: props };

const innerValue = () => {
  const v: any = {};
  if (rand() > 0.2) v.a = int();
  if (rand() > 0.7) v.b = int();
  if (rand() > 0.6) v.c = int();
  return v;
};
const itemValue = (hasSub: boolean) => {
  const v: any = {};
  for (const k of ['n0', 'n1', 'd0', 'g']) if (rand() > (k === 'd0' ? 0.8 : 0.4)) v[k] = int();
  if (rand() > 0.3) v.u = rand() < 0.5 ? { sel: 0, ...(rand() < 0.5 ? { p: int() } : {}) } : { sel: 1, q: int() };
  if (hasSub && rand() > 0.3) v.sub = Array.from({ length: Math.floor(rand() * 3) }, innerValue);
  return v;
};
const hasSub = (arr: string[]) => !!(arr[0] === 'list' ? props.list.items.properties.sub : props.box?.properties.rows.items.properties.sub);
const arrayValue = (arr: string[]) => Array.from({ length: Math.floor(rand() * 4) }, () => itemValue(hasSub(arr)));
const rootValue = () => {
  const v: any = {};
  for (const k of ['f0', 'f1', 'f2', 'f3']) if (rand() > 0.2) v[k] = int();
  if (rand() > 0.2) v.list = arrayValue(['list']);
  if (props.box && rand() > 0.2) v.box = { tag: int(), ...(rand() > 0.2 ? { rows: arrayValue(['box', 'rows']) } : {}) };
  return v;
};

const initial = rootValue();
if ((globalThis as any).__harvest) { (globalThis as any).__harvest(schema, initial); throw new Error('harvested'); }
const engines = [probeEngine, judge];
const mounted = engines.map((e: any) => e.create(schema, initial, undefined, e === probeEngine ? instrument : undefined));
const counters: any = instrument ?? (mounted[0] as any).form;
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const length = (r: any, p: string) => { const n = at(r, p); return Array.isArray(n?.value) ? n.value.length : 0; };
// Every pointer the schema instantiates at the larger of the two engines' extents.
const pointers = (): string[] => {
  const out: string[] = [''];
  const walk = (s: any, p: string) => {
    out.push(p);
    if (s.type === 'object') {
      for (const [k, c] of Object.entries(s.properties ?? {})) walk(c, `${p}/${k}`);
      for (const b of s.oneOf ?? []) for (const [k, c] of Object.entries(b.properties ?? {})) walk(c, `${p}/${k}`);
    } else if (s.type === 'array') {
      const n = Math.max(...mounted.map((r) => length(r, p)));
      for (let i = 0; i < n; i++) walk(s.items, `${p}/${i}`);
    }
  };
  for (const [k, c] of Object.entries(props)) walk(c, `/${k}`);
  return [...new Set(out)];
};
const z = (v: unknown) => (Object.is(v, -0) ? '-0' : JSON.stringify(v));
let badStates = 0;
const kinds = new Map<string, number>();
const compare = (what: unknown) => {
  let bad = 0;
  const [ra, rb] = mounted.map((r) => r.value);
  if (!same(ra, rb)) {
    bad++;
    if (badStates < 3) console.log('ROOT', seedText, JSON.stringify(what).slice(0, 300), '\n probe', JSON.stringify(ra), '\n judge', JSON.stringify(rb));
  }
  for (const p of pointers()) {
    const view = (n: any) => (n ? { exists: true, value: n.value, isVisible: n.isVisible, isActive: n.isActive } : { exists: false });
    const [a, b] = mounted.map((r) => view(at(r, p)));
    if (!same(a, b)) {
      bad++;
      const kind = a.exists !== b.exists ? 'existence' : !same(a.value, b.value) ? 'value' : 'flag';
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      if (badStates < 3) console.log('NODE', seedText, JSON.stringify(what).slice(0, 300), p, kind, 'probe', z(a.value), a.exists, 'judge', z(b.value), b.exists);
    }
  }
  if (bad) badStates++;
};
compare({ op: 'load', initial });
const sanity: any = { inserted: 0, removed: 0, pushed: 0, popped: 0, extentWrites: 0, nestedVerbs: 0, leafInItem: 0, outsideWrites: 0, wholeWrites: 0 };
const ops = Number(opsText ?? 300);
for (let i = 0; i < ops; i++) {
  const r = rand();
  // Live arrays at both depths with their current extent on the judge.
  const live: string[] = [];
  for (const arr of arrays) {
    const p = '/' + arr.join('/');
    if (!at(mounted[1], p)) continue;
    live.push(p);
    const n = length(mounted[1], p);
    for (let j = 0; j < n; j++) if (at(mounted[1], `${p}/${j}/sub`)) live.push(`${p}/${j}/sub`);
  }
  let what: any;
  const verb = (name: string, p: string, ...args: unknown[]) => {
    what = { op: i, verb: name, pointer: p, args };
    for (const m of mounted) at(m, p)[name](...args);
    if (p.endsWith('/sub')) sanity.nestedVerbs++;
  };
  const write = (p: string, value: unknown) => {
    what = { op: i, pointer: p, value };
    for (const m of mounted) at(m, p).setValue(value);
  };
  if (r < 0.15) {
    write(pick(['/f0', '/f1', '/f2', '/f3']), int());
    sanity.outsideWrites++;
  } else if (r < 0.4 && live.length) {
    // A leaf inside an item: a source, a derived field (manual value), a gate input, a union selector.
    const p = pick(live);
    const n = length(mounted[1], p);
    if (!n) continue;
    const j = Math.floor(rand() * n);
    const leaf = p.endsWith('/sub') ? pick(['a', 'b', 'c']) : pick(xloop && !p.startsWith('/box') ? ['n0', 'n1', 'd0', 'd1', 'u/sel', 'u/q', 'u/p', 'pct', 'n0'] : ['n0', 'n1', 'd0', 'd1', 'u/sel', 'u/q', 'u/p']);
    const target = `${p}/${j}/${leaf}`;
    if (!at(mounted[1], target)) continue;
    write(target, leaf === 'u/sel' ? Math.floor(rand() * 3) : int());
    sanity.leafInItem++;
  } else if (r < 0.55 && live.length) {
    const p = pick(live);
    const n = length(mounted[1], p);
    const index = Math.floor(rand() * (n + 1));
    verb('insert', p, index, p.endsWith('/sub') ? innerValue() : itemValue(hasSub(p.split('/').slice(1, -1).length ? ['box', 'rows'] : ['list'])));
    sanity.inserted++;
  } else if (r < 0.68 && live.length) {
    const p = pick(live);
    const n = length(mounted[1], p);
    if (!n) continue;
    verb('remove', p, Math.floor(rand() * n));
    sanity.removed++;
  } else if (r < 0.74 && live.length) {
    const p = pick(live);
    verb('push', p, p.endsWith('/sub') ? innerValue() : itemValue(hasSub(p.startsWith('/box') ? ['box', 'rows'] : ['list'])));
    sanity.pushed++;
  } else if (r < 0.8 && live.length) {
    const p = pick(live);
    if (!length(mounted[1], p)) continue;
    verb('pop', p);
    sanity.popped++;
  } else if (r < 0.9 && live.length) {
    const p = pick(live);
    const value = p.endsWith('/sub') ? Array.from({ length: Math.floor(rand() * 4) }, innerValue) : arrayValue(p.startsWith('/box') ? ['box', 'rows'] : ['list']);
    write(p, value);
    sanity.extentWrites++;
  } else {
    // Whole writes of an item, of `box` or of the root (an omitted array ends its items).
    const p = live.length && rand() < 0.5 ? pick(live) : '';
    const n = p ? length(mounted[1], p) : 0;
    if (p && n) write(`${p}/${Math.floor(rand() * n)}`, p.endsWith('/sub') ? innerValue() : itemValue(hasSub(p.startsWith('/box') ? ['box', 'rows'] : ['list'])));
    else if (props.box && rand() < 0.5) write('/box', { tag: int(), ...(rand() > 0.3 ? { rows: arrayValue(['box', 'rows']) } : {}) });
    else write('', rootValue());
    sanity.wholeWrites++;
  }
  // After a budget error values are not compared: the reported members are, and the form's later states are skipped.
  const errors = mounted.map((m) => JSON.stringify([...(m.error ?? [])].sort()));
  if (errors[0] !== '[]' || errors[1] !== '[]') {
    sanity.budgetErrors = (sanity.budgetErrors ?? 0) + 1;
    if (errors[0] !== errors[1]) { badStates++; console.log('ERROR', seedText, JSON.stringify(what), 'probe', errors[0], 'judge', errors[1]); }
    console.log(`diff-arr stopped after a budget error at op ${i}`);
    break;
  }
  compare(what);
  if (xloop) { const v = mounted[1].value; if (typeof v?.total === 'number' && v.total !== 0 && Array.isArray(v.list) && v.list.some((x: any) => typeof x?.pct === 'number')) sanity.loopStates = (sanity.loopStates ?? 0) + 1; }
}
console.log(`diff-arr produced=${counters.producedChanges} injected=${counters.injected} seed=${seedText}: arrays=${arrays.length} ops=${ops} disagreeingStates=${badStates} sanity=${JSON.stringify(sanity)} nodeDisagreementsByKind=${JSON.stringify(Object.fromEntries(kinds))}`);
