// Usage (from the verify package dir): node --import tsx diff-tuple.mts <seed> [ops=300] [engine.ts]
// Probe C2 item 4: tuples against the reference. Odd seeds: `prefixItems` + `items`; even seeds: legacy array `items`
// + `additionalItems`. Prefix: number, string, object { k, j derived from k, g active while k > 0 }; tail: an object
// of another template { k, m } (seeds 1, 2, 5, 6) or a boolean. Outside: f, len = the tuple's length, first = its
// position 0. The extent never falls below the prefix (vacated places are Q6). Operations: insert anywhere, push,
// remove and pop above the prefix, leaf writes in positions, whole position writes with values of every kind,
// whole tuple writes, root writes, writes to f. After every operation: the root value and every pointer's node.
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
const legacy = Number(seedText) % 2 === 0;
const objectTail = [1, 2, 5, 6].includes(Number(seedText));
const prefix = [
  { type: 'number' },
  { type: 'string' },
  { type: 'object', properties: { k: { type: 'number' }, j: { type: 'number', controls: { derived: '../k + 1' } }, g: { type: 'number', controls: { active: '../k > 0' } } } },
];
const tail = objectTail ? { type: 'object', properties: { k: { type: 'number' }, m: { type: 'string' } } } : { type: 'boolean' };
const t = legacy ? { type: 'array', items: prefix, additionalItems: tail } : { type: 'array', prefixItems: prefix, items: tail };
const schema = { type: 'object', properties: {
  f: { type: 'number' }, t,
  len: { type: 'number', controls: { derived: '(../t)["length"]' } },
  first: { type: ['number', 'string', 'boolean', 'null'], controls: { derived: '(../t)[0] === undefined ? null : (../t)[0]' } },
} };
const anyValue = (): unknown => pick<() => unknown>([int, () => pick(['x', '3', 'true', '']), () => rand() < 0.5, () => ({ k: int(), ...(rand() < 0.4 ? { m: pick(['a', 'b']) } : {}), ...(rand() < 0.3 ? { g: int() } : {}) }), () => null])();
const tupleValue = () => Array.from({ length: 3 + Math.floor(rand() * 4) }, (_, i) => (i === 0 ? int() : i === 1 ? pick(['a', 'b', 7]) : anyValue()));
const initial = { f: int(), t: tupleValue() };
const engines = [probeEngine, referenceEngine];
const mounted = engines.map((e: any) => e.create(schema, initial));
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const length = (r: any) => (Array.isArray(at(r, '/t')?.value) ? at(r, '/t').value.length : 0);
const pointers = () => {
  const out = ['', '/f', '/t', '/len', '/first'];
  const n = Math.max(...mounted.map(length));
  for (let i = 0; i < n; i++) for (const s of ['', '/k', '/j', '/g', '/m']) out.push(`/t/${i}${s}`);
  return out;
};
let bad = 0, shown = 0;
const sanity: Record<string, number> = {};
const count = (k: string) => (sanity[k] = (sanity[k] ?? 0) + 1);
const compare = (what: unknown) => {
  let wrong = !same(mounted[0].value, mounted[1].value);
  if (wrong && shown < 3) console.log('ROOT', seedText, JSON.stringify(what), '\n probe', JSON.stringify(mounted[0].value), '\n judge', JSON.stringify(mounted[1].value));
  for (const p of pointers()) {
    const view = (n: any) => (n ? { exists: true, value: n.value } : { exists: false });
    const [a, b] = mounted.map((r) => view(at(r, p)));
    if (!same(a, b)) { wrong = true; if (shown < 3) console.log('NODE', seedText, JSON.stringify(what), p, 'probe', JSON.stringify(a), 'judge', JSON.stringify(b)); }
  }
  if (wrong) { bad++; shown++; }
};
compare({ op: 'load', initial });
const ops = Number(opsText ?? 300);
for (let i = 0; i < ops; i++) {
  const r = rand();
  const n = length(mounted[1]);
  let what: any;
  const all = (f: (m: any) => void) => { for (const m of mounted) f(m); };
  if (r < 0.1) { what = { op: i, write: '/f' }; const v = int(); all((m) => m.find('/f').setValue(v)); count('outside'); }
  else if (r < 0.3) { const k = Math.floor(rand() * (n + 1)); const v = anyValue(); what = { op: i, insert: k, v }; all((m) => m.find('/t').insert(k, v)); count(k < 3 ? 'insertIntoPrefix' : 'insertTail'); }
  else if (r < 0.37) { const v = anyValue(); what = { op: i, push: v }; all((m) => m.find('/t').push(v)); count('push'); }
  else if (r < 0.5) { if (n <= 3) continue; const k = Math.floor(rand() * n); what = { op: i, remove: k }; all((m) => m.find('/t').remove(k)); count(k < 3 ? 'removeShiftsPrefix' : 'removeTail'); }
  else if (r < 0.55) { if (n <= 3) continue; what = { op: i, pop: true }; all((m) => m.find('/t').pop()); count('pop'); }
  else if (r < 0.75) {
    const k = Math.floor(rand() * n);
    const sub = pick(['', '/k', '/m', '/j']);
    const p = `/t/${k}${sub}`;
    if (!at(mounted[1], p)) continue;
    const v = sub === '' ? anyValue() : sub === '/m' ? pick(['a', 'z', 3]) : int();
    what = { op: i, write: p, v };
    all((m) => m.find(p).setValue(v));
    count('positionWrite');
  } else if (r < 0.9) { const v = tupleValue(); what = { op: i, write: '/t', v }; all((m) => m.find('/t').setValue(v)); count('wholeTuple'); }
  else { const v = { f: int(), t: tupleValue() }; what = { op: i, write: '', v }; all((m) => m.setValue(v)); count('root'); }
  compare(what);
}
console.log(`diff-tuple seed=${seedText} legacy=${legacy} objectTail=${objectTail} ops=${ops} disagreeingStates=${bad} sanity=${JSON.stringify(sanity)}`);
