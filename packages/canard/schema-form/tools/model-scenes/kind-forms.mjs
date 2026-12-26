import { createDice } from './dice.mjs';

/**
 * Forms whose fields are declared with another type by each of several fragments that never apply together, with
 * conditions and fragments below the object ones, and values that suit one of the types or none.
 * @param {number} seed
 */
export function createKindForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 11);
  const number = () => ({ type: 'number', ...(chance(0.25) && { default: 9 }) });
  const string = () => ({ type: 'string', ...(chance(0.25) && { default: 'd' }) });
  const record = () => {
    const allOf = [
      ...(chance(0.5) ? [{ controls: { active: pick(['./p === 6', './p === undefined', '/on === 1', '/m === 1']) }, properties: { v: number() } }] : []),
      ...(chance(0.3) ? [{ controls: { active: pick(['./p === 6', './p !== 6']) }, properties: { w: pick([number, string])() } }] : []),
    ];
    return {
      type: 'object',
      properties: { p: number(), ...(chance(0.4) && { q: { ...number(), controls: { active: pick(['../p === 6', '../p !== 6', '/on === 1']) } } }) },
      ...(allOf.length > 0 && { allOf }),
    };
  };
  const list = () => ({ type: 'array', items: pick([number, record])() });
  const names = chance(0.4) ? ['c', 'd'] : ['c'];
  const isNested = chance(0.35);
  const allOf = Array.from({ length: count(2, 3) }, (_, index) => ({
    controls: { active: '/on === ' + (index + 1) },
    properties: Object.fromEntries(names.filter(() => chance(0.85)).map((name) => [name, pick([number, string, record, record, list])()])),
  }));
  const own = { ...(chance(0.3) && { z: number() }) };
  const root = { on: { type: 'number' }, m: { type: 'number' } };
  const schema = isNested
    ? { type: 'object', properties: { ...root, b: { type: 'object', properties: own, allOf } } }
    : { type: 'object', properties: { ...root, ...own }, allOf };

  const recordValue = () => ({
    ...(chance(0.8) && { p: pick([6, 6, 5]) }),
    ...(chance(0.6) && { q: 3 }),
    ...(chance(0.5) && { v: 4 }),
    ...(chance(0.4) && { w: pick([7, 't']) }),
    ...(chance(0.3) && { x: 1 }),
  });
  const value = () =>
    pick([() => count(0, 8), () => pick(['a', '7']), recordValue, recordValue, recordValue, () => many(0, 2, () => (chance(0.5) ? count(0, 4) : recordValue()))])();
  const fields = () => ({ ...(chance(0.85) && { c: value() }), ...(chance(0.4) && { d: value() }), ...(chance(0.2) && { z: 1 }) });
  const held = () => (isNested ? { b: fields() } : fields());
  const rootValue = () => ({ ...(chance(0.85) && { on: count(1, 3) }), ...(chance(0.4) && { m: count(0, 1) }), ...held() });
  const initial = rootValue();
  const at = isNested ? ['b', 'c'] : ['c'];
  const step = () =>
    pick([
      ...Array(4).fill(() => ({ set: ['on', count(1, 3)] })),
      () => ({ set: ['m', count(0, 1)] }),
      () => ({ merge: held() }),
      () => ({ overwrite: rootValue() }),
      // The same data again, which must not count as nothing when a field could not read what it held.
      () => ({ overwrite: chance(0.5) ? initial : { on: initial.on ?? 1, ...held() } }),
      () => ({ set: [[...at, 'p'], pick([5, 6])] }),
      () => ({ delete: [at] }),
    ])();
  return { schema, initial, steps: many(1, 5, step) };
}
