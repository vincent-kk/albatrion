// Schema and random draws copied from ../../diff-bare.mts; operation calls return verb descriptions.
import type { ReadLive, Workload } from './workload-types.mts';

export function bareWorkload(seedText: string): Workload {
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
  return { schema, initial: { kind: 'load', value: initial }, operation };

  function operation(read: ReadLive) {
    const r = rand();
    const write = (path: string, value: unknown) => read(path) ? { path, value } : undefined;
    if (r < 0.3) return write('/a', bare());
    if (r < 0.45) { if (!read('/o')) return; return write('/o/b', bare()); }
    if (r < 0.6) {
      const list = read('/list')?.value;
      const k = Array.isArray(list) ? list.length : 0;
      if (!k) return;
      return write(`/list/${Math.floor(rand() * k)}/c`, bare());
    }
    if (r < 0.7) return write('/g', int());
    if (r < 0.78) return write(pick(['/len', '/head']), int());
    if (r < 0.88) { if (!read('/o')) return; return write('/o', { b: bare(), x: int() }); }
    return write('', rootValue());
  }
}
