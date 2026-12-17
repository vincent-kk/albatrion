// Schema and random draws copied from ../../diff-cyc.mts; operation calls return verb descriptions.
import type { ReadLive, Workload } from './workload-types.mts';

export function cycWorkload(seedText: string): Workload {
  let seed = Number(seedText) >>> 0 || 1;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
  const int = () => Math.floor(rand() * 11) - 5;
  const rel = (from: string[], to: string[]) => {
    let common = 0;
    while (common < to.length && common < from.length && to[common] === from[common]) common++;
    return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
  };
  type Leaf = { path: string[]; derived?: string; gate?: string; role: 'source' | 'member' | 'reader' | 'chain' };
  // Probe C item 3b (fourth argument 'gate'): in about 60% of the loops one member is gated by an expression that reads
  // the previous member, so the gate is a loop member and its decision changes the layout during the run.
  const gating = false;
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
  let n = 0;
  for (let k = 0, count = 1 + Math.floor(rand() * 3); k < count; k++) {
    const members = Array.from({ length: 2 + Math.floor(rand() * 3) }, () => place(`m${n++}`, 'member'));
    // About three quarters of the loops are built only from forms that reach a fixed point within a few sweeps
    // (copies, clamps, min/max with a source, absorption), as a real form's loops do.
    // Probe C item 4 ('converge' argument): every loop converging, and member writes only through whole objects.
    const converging = rand() < 0.75;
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
    if (gating && rand() < 0.6) {
      const j = Math.floor(rand() * members.length);
      const prev = rel(members[j].path, members[(j + members.length - 1) % members.length].path);
      members[j].gate = pick([`${prev} === undefined || ${prev} < 5`, `${prev} !== 2`, `${prev} > -3`]);
    }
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
      [k, 'props' in v ? toSchema(v) : { type: 'number', ...(v.derived || v.gate ? { controls: { ...(v.derived ? { derived: v.derived } : {}), ...(v.gate ? { active: v.gate } : {}) } } : {}) }])),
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
  const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
  const members = loops.flat();
  return { schema, initial: { kind: 'load', value: initial }, operation };

  function operation(read: ReadLive) {
    const r = rand();
    let target: string;
    let value: unknown;
    if (r < 0.6) {
      target = ptr(pick(sources).path);
      value = int();
    } else if (r < 0.65) {
      target = ptr(pick(rand() < 0.75 ? members : leaves.filter((l) => l.role === 'reader' || l.role === 'chain')).path);
      value = int();
    } else {
      const o = pick(objects);
      target = ptr(o.path);
      value = randomValue(o);
    }
    let path = target.split('/').slice(1);
    while (path.length && !read(ptr(path))) value = { [path.pop()!]: value };
    return { path: ptr(path), value };
  }
}
