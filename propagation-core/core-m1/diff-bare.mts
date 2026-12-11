// Usage (from the verify package dir): node --import tsx diff-bare.mts <seed> [ops=300] [engine.ts]
// Probe C2 item 8: bare arrays (no items) holding undeclared content, against the reference. Schema: bare arrays at
// the root and inside an object `o` gated by `../g > 0` and inside a list of objects; readers of a bare array's
// length and first position. Operations: whole writes of bare arrays (raw values of every JSON kind, nested), of
// `o`, of list items and of the root; writes to g and to the readers (manual values). List verbs on a bare array are
// outside the reference ("Outside the reference: push"), so none is generated. After every operation: the root value
// and every pointer's existence and value.
const same = (a: any, b: any): boolean => {
  if (a === b || (a !== a && b !== b)) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && same(a[k], b[k]));
};
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const [seedText, opsText, enginePath] = process.argv.slice(2);
const { probeEngine } = await import(enginePath ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
let seed = Number(seedText) >>> 0 || 1;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const int = () => Math.floor(rand() * 11) - 5;
const raw = (d = 0): unknown => pick<() => unknown>([int, () => pick(['', 'x', '2']), () => rand() < 0.5, () => null,
  () => (d < 2 ? Array.from({ length: Math.floor(rand() * 3) }, () => raw(d + 1)) : []),
  () => (d < 2 ? { k: raw(d + 1), ...(rand() < 0.5 ? { z: int() } : {}) } : {})])();
const bare = () => (rand() < 0.15 ? raw() : Array.from({ length: Math.floor(rand() * 5) }, () => raw()));
const schema = { type: 'object', properties: {
  g: { type: 'number' }, a: { type: 'array' },
  len: { type: 'number', controls: { derived: '(../a)["length"]' } },
  head: { type: ['number', 'string', 'boolean', 'null'], controls: { derived: '(../a)[0] === undefined || typeof (../a)[0] === "object" ? null : (../a)[0]' } },
  o: { type: 'object', controls: { active: '../g > 0' }, properties: { b: { type: 'array' }, x: { type: 'number' } } },
  list: { type: 'array', items: { type: 'object', properties: { c: { type: 'array' }, y: { type: 'number' } } } },
} };
const rootValue = () => ({ g: int(), ...(rand() < 0.8 ? { a: bare() } : {}), ...(rand() < 0.7 ? { o: { b: bare(), x: int() } } : {}),
  list: Array.from({ length: Math.floor(rand() * 3) }, () => ({ c: bare(), y: int() })) });
const initial = rootValue();
const mounted = [probeEngine, referenceEngine].map((e: any) => e.create(schema, initial));
const at = (r: any, p: string) => (p === '' ? r : r.find(p));
const n = (r: any) => (Array.isArray(at(r, '/list')?.value) ? at(r, '/list').value.length : 0);
const pointers = () => {
  const out = ['', '/g', '/a', '/a/0', '/len', '/head', '/o', '/o/b', '/o/b/0', '/o/x', '/list'];
  for (let i = 0; i < Math.max(...mounted.map(n)); i++) out.push(`/list/${i}`, `/list/${i}/c`, `/list/${i}/y`);
  return out;
};
let bad = 0, shown = 0;
const sanity: Record<string, number> = {};
const compare = (what: unknown) => {
  let wrong = false;
  for (const p of pointers()) {
    const view = (x: any) => (x ? { e: true, v: x.value } : { e: false });
    const [u, w] = mounted.map((r) => view(at(r, p)));
    if (!same(u, w)) { wrong = true; if (shown < 3) console.log('NODE', seedText, JSON.stringify(what), p, 'probe', JSON.stringify(u), 'judge', JSON.stringify(w)); }
  }
  if (wrong) { bad++; shown++; }
  const v = mounted[1].value;
  for (const arr of [v?.a, v?.o?.b, ...(v?.list ?? []).map((x: any) => x?.c)]) if (Array.isArray(arr) && arr.some((x: unknown) => x !== null && typeof x === 'object')) sanity.nestedRaw = (sanity.nestedRaw ?? 0) + 1;
};
compare({ op: 'load', initial });
const ops = Number(opsText ?? 300);
for (let i = 0; i < ops; i++) {
  const r = rand();
  let what: any;
  const write = (p: string, v: unknown) => { what = { op: i, p, v }; for (const m of mounted) at(m, p)?.setValue(v); };
  if (r < 0.3) write('/a', bare());
  else if (r < 0.45) { if (!at(mounted[1], '/o')) continue; write('/o/b', bare()); }
  else if (r < 0.6) { const k = n(mounted[1]); if (!k) continue; write(`/list/${Math.floor(rand() * k)}/c`, bare()); }
  else if (r < 0.7) write('/g', int());
  else if (r < 0.78) write(pick(['/len', '/head']), int());
  else if (r < 0.88) { if (!at(mounted[1], '/o')) continue; write('/o', { b: bare(), x: int() }); }
  else write('', rootValue());
  sanity.ops = (sanity.ops ?? 0) + 1;
  compare(what);
}
console.log(`diff-bare seed=${seedText} ops=${ops} disagreeingStates=${bad} sanity=${JSON.stringify(sanity)}`);
