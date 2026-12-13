// Schema and random draws copied from ../../diff-rec.mts; operation calls return verb descriptions.
import type { ReadLive, Workload } from './workload-types.mts';

export function refWorkload(seedText: string): Workload {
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
  return { schema, initial: { kind: 'load', value: initial }, operation };

  function operation(read: ReadLive) {
    const paths: string[] = [];
    const walk = (p: string, v: any) => {
      paths.push(p);
      (v?.kids ?? []).forEach((k: any, i: number) => walk(`${p}/kids/${i}`, k));
    };
    walk('/top', read('/top')?.value);
    const p = pick(paths.filter((path) => read(path)));
    const r = rand();
    const path = `${p}/kids`;
    const kids = read(path);
    const n = ((kids?.value ?? []) as unknown[]).length;
    if (r < 0.35) {
      const leaf = pick(['amount', 'label', 'flag', 'total', 'extra']);
      const target = read(`${p}/${leaf}`) ? `${p}/${leaf}` : p;
      const value = target === p ? { [leaf]: VALUES() } : VALUES();
      return { path: target, value };
    } else if (r < 0.45) {
      return { path: p, value: tree(p.split('/kids/').length) };
    } else if (r < 0.55 && kids) {
      return { path, value: Array.from({ length: Math.floor(rand() * 4) }, () => tree(3)) };
    } else if (r < 0.75 && kids) {
      const index = Math.floor(rand() * (n + 1));
      return { kind: 'insert' as const, path, index, value: tree(3) };
    } else if (r < 0.88 && kids && n) {
      return { kind: 'remove' as const, path, index: Math.floor(rand() * n) };
    } else if (r < 0.95 && kids) {
      return { kind: 'push' as const, path, value: tree(3) };
    } else if (kids && n) {
      return { kind: 'pop' as const, path };
    }
  }
}
