// Schema and random draws copied from ../../diff-inj.mts; operation calls return verb descriptions.
import type { Workload } from './workload-types.mts';

export function injectWorkload(seedText: string): Workload {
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
    const cyc = false;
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
  const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
  return { schema, initial: { kind: 'load', value: initial }, operation };

  function operation() {
    let path: string;
    let value: unknown;
    if (rand() < 0.7) {
      path = ptr(pick(rand() < 0.6 ? leaves.filter((l) => l.rule) : leaves).path);
      value = int();
    } else {
      const o = pick(objects);
      path = ptr(o.path);
      value = randomValue(o);
    }
    return { path, value };
  }
}
