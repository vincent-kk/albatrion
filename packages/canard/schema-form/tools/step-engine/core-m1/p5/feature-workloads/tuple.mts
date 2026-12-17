// Schema and random draws copied from ../../diff-tuple.mts; operation calls return verb descriptions.
import type { ReadLive, Workload } from './workload-types.mts';

export function tupleWorkload(seedText: string): Workload {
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
  return { schema, initial: { kind: 'load', value: initial }, operation };

  function operation(read: ReadLive) {
    const r = rand();
    const value = read('/t')?.value;
    const n = Array.isArray(value) ? value.length : 0;
    if (r < 0.1) return { path: '/f', value: int() };
    if (r < 0.3) return { kind: 'insert' as const, path: '/t', index: Math.floor(rand() * (n + 1)), value: anyValue() };
    if (r < 0.37) return { kind: 'push' as const, path: '/t', value: anyValue() };
    if (r < 0.5) {
      if (n <= 3) return;
      return { kind: 'remove' as const, path: '/t', index: Math.floor(rand() * n) };
    }
    if (r < 0.55) {
      if (n <= 3) return;
      return { kind: 'pop' as const, path: '/t' };
    }
    if (r < 0.75) {
      const k = Math.floor(rand() * n);
      const sub = pick(['', '/k', '/m', '/j']);
      const p = `/t/${k}${sub}`;
      if (!read(p)) return;
      return { path: p, value: sub === '' ? anyValue() : sub === '/m' ? pick(['a', 'z', 3]) : int() };
    }
    if (r < 0.9) return { path: '/t', value: tupleValue() };
    return { path: '', value: { f: int(), t: tupleValue() } };
  }
}
