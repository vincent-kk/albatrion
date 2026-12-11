// Usage (from the verify package dir): node --import tsx defects.mts <a|b|c|d> [engine.ts]
// Probe C item 7: the four defect checks of the probe core; each prints PASS or FAIL with its numbers.
const P = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1';
const [which, enginePath] = process.argv.slice(2);
const { probeEngine } = await import(enginePath ?? `${P}/engine.ts`);
const { referenceEngine } = await import(`${P}/scratch/refEngine.mts`);
const formOf = (root: any) => root.form;
/** Every array-valued own property of the form with one entry per occurrence: its length, and its content where persistent. */
const PERSISTENT = ['stored', 'solved', 'published', 'live', 'holder', 'key', 'markedAt', 'appearedAt', 'original', 'parent', 'slot'];
const snapshot = (f: any) => {
  const n = f.stored.length;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(f)) if (Array.isArray(v) && (v.length === n || k === 'tmpl')) out[k] = v.length;
  for (const k of PERSISTENT) out[k + '#'] = JSON.stringify(f[k], (_k, x) => (x === undefined ? '~' : x));
  out['items#'] = JSON.stringify(f.items);
  out['extReaders#'] = JSON.stringify(f.extReaders.map((s: Set<number> | undefined) => (s ? [...s].sort() : null)));
  return out;
};
const diff = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]);
if (which === 'a') {
  // A failed insert: the new item's loop exhausts, so the operation must change nothing, lengths included.
  const schema = { type: 'object', properties: { s: { type: 'number' }, list: { type: 'array', items: { type: 'object', properties: {
    a: { type: 'number', controls: { derived: '../b === undefined ? 1 : ../b + 1' } }, b: { type: 'number', controls: { derived: '../a' } }, c: { type: 'number', default: 1 } } } } } };
  const root = probeEngine.create(schema, { s: 1, list: [] });
  // The public node is made before the snapshot: the node cache is filled by find, not by the operation.
  const list = root.find('/list');
  const before = snapshot(formOf(root));
  list.insert(0, { a: 1 });
  const after = snapshot(formOf(root));
  const changed = diff(before, after);
  console.log(`defect a: error=${JSON.stringify(root.error)} changed=${JSON.stringify(changed)} lengths ${before.stored} -> ${after.stored} ${changed.length === 0 && root.error ? 'PASS' : 'FAIL'}`);
}
if (which === 'b') {
  // 10,000 insert and remove cycles on a 16-item array of 4-field objects: columns stay bounded, values agree.
  const schema = { type: 'object', properties: { list: { type: 'array', items: { type: 'object', properties: {
    a: { type: 'number' }, b: { type: 'number' }, c: { type: 'number', default: 2 }, d: { type: 'number', controls: { derived: '../a + ../b' } } } } } } };
  const initial = { list: Array.from({ length: 16 }, (_, i) => ({ a: i, b: 1 })) };
  const roots = [probeEngine.create(schema, initial), referenceEngine.create(schema, initial)];
  const start = formOf(roots[0]).stored.length;
  let bad = 0;
  let max = start;
  for (let i = 0; i < 10000; i++) {
    const at = (i * 7) % 16;
    for (const r of roots) r.find('/list').insert(at, { a: i % 5, b: 2 });
    for (const r of roots) r.find('/list').remove((at + 3) % 17);
    if (i % 500 === 0 || i === 9999) { const [x, y] = roots.map((r) => JSON.stringify(r.value)); if (x !== y) bad++; }
    max = Math.max(max, formOf(roots[0]).stored.length);
  }
  const stale = roots[0].find('/list/0');
  console.log(`defect b: columns ${start} -> max ${max} (end ${formOf(roots[0]).stored.length}); value disagreements at 21 checkpoints=${bad} ${max <= start * 2 && bad === 0 ? 'PASS' : 'FAIL'}`);
}
if (which === 'c') {
  // Front insert into a 1,024-item array: the work of computing every item's path after the insert.
  for (const n of [256, 1024]) {
    const schema = { type: 'object', properties: { list: { type: 'array', items: { type: 'object', properties: { a: { type: 'number' } } } } } };
    const root = probeEngine.create(schema, { list: Array.from({ length: n }, (_, i) => ({ a: i })) });
    const f = formOf(root);
    root.find('/list').insert(0, { a: -1 });
    const items: number[] = f.items[f.inst[0][1]] ?? f.items.find((x: number[] | undefined) => x && x.length === n + 1);
    let probes = 0;
    const indexOf = Array.prototype.indexOf;
    Array.prototype.indexOf = function (this: unknown[], ...args: any[]) { probes += this.length; return indexOf.apply(this, args as any); };
    let ok = true;
    for (let i = 0; i < items.length; i++) if (f.pathOf(items[i]) !== `/list/${i}`) ok = false;
    Array.prototype.indexOf = indexOf;
    console.log(`defect c n=${n}: paths of all ${items.length} items correct=${ok}, elements scanned by indexOf=${probes}`);
  }
}
if (which === 'd') {
  // A listener of form A writes into form B of the same schema during A's delivery; both must hold the right values.
  const schema = { type: 'object', properties: { x: { type: 'number' }, y: { type: 'number', controls: { derived: '../x * 2' } }, z: { type: 'number', controls: { derived: '../y + ../x' } } } };
  const A = probeEngine.create(schema, { x: 1 });
  const B = probeEngine.create(schema, { x: 10 });
  A.find('/y').subscribe(() => B.find('/x').setValue(A.find('/x').value + 100));
  A.find('/x').setValue(3);
  const expectA = { x: 3, y: 6, z: 9 };
  const expectB = { x: 103, y: 206, z: 309 };
  const ok = JSON.stringify(A.value) === JSON.stringify(expectA) && JSON.stringify(B.value) === JSON.stringify(expectB);
  console.log(`defect d: A=${JSON.stringify(A.value)} B=${JSON.stringify(B.value)} ${ok ? 'PASS' : 'FAIL'}`);
}
