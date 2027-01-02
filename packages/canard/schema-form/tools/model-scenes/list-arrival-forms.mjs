import { createDice } from './dice.mjs';

/**
 * Forms where one input changes the type of a place to a list, or to an object that holds one, and writes its rows.
 * The rows declare fields directly, by conditions of their own, and by fragments that read the row or the form, at one
 * or two levels. The place was a number, a string, an object, a list of numbers or undeclared before.
 * @param {number} seed
 */
export function createListArrivalForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 83);
  const number = { type: 'number' };
  const plain = () => ({ ...number, ...(chance(0.15) && { default: 9 }) });
  const when = (own) => pick(['/on === 1', '/on === 1', '/m === 1', '/m === 1', '/on !== 2', ...own]);
  const record = (depth) => ({
    type: chance(0.85) ? 'object' : ['object', 'null'],
    properties: {
      ...(chance(0.85) && { p: plain() }),
      ...(chance(0.3) && { f: { ...plain(), controls: { active: when(['../p === 5', '../p === 5']) } } }),
      ...(depth > 0 && chance(0.3) && { o: record(depth - 1) }),
      ...(depth > 0 && chance(0.3) && { k: list(depth - 1) }),
    },
    ...(chance(0.8) && {
      allOf: many(1, 2, () => ({
        controls: { active: when(['./p === 5', './p === undefined']) },
        properties: { [pick(['v', 'v', 'w', 'p'])]: depth > 0 && chance(0.15) ? record(0) : plain() },
      })),
    }),
  });
  const list = (depth) => {
    const items = depth > 0 && chance(0.12) ? list(depth - 1) : chance(0.12) ? plain() : record(depth);
    return { type: chance(0.85) ? 'array' : ['array', 'null'], ...(chance(0.15) ? { prefixItems: [items] } : { items }) };
  };
  const arriving = () => (chance(0.8) ? list(1) : { type: 'object', properties: { k: list(1) } });
  const before = () =>
    pick([number, number, { type: ['number', 'null'] }, { type: 'string' }, { type: 'object', properties: { p: number } }, { type: 'array', items: number }, undefined]);
  const other = before();
  const third = chance(0.4) ? pick([before, arriving])() : undefined;
  const fragments = [[1, arriving()], [2, other], [3, third]].filter(([, declared]) => declared);
  const isNested = chance(0.2);
  const reader = chance(0.3) && {
    r: { ...number, controls: { active: pick(['/d === undefined', '/d/0 === undefined', '/d/0/p === 5', '/d/0/v === 4', '/d/length === 1']) } },
  };
  const allOf = fragments.map(([value, declared]) => ({ controls: { active: '/on === ' + value }, properties: { d: declared } }));
  const flags = { on: number, m: number };
  const schema = isNested
    ? { type: 'object', properties: { ...flags, b: { type: 'object', properties: {}, allOf } } }
    : { type: 'object', properties: { ...flags, ...reader }, allOf };

  const recordValue = (depth) => ({
    ...(chance(0.8) && { p: pick([5, 5, 6]) }),
    ...(chance(0.75) && { v: 4 }),
    ...(chance(0.3) && { w: 8 }),
    ...(chance(0.4) && { f: 3 }),
    ...(chance(0.3) && { x: 7 }),
    ...(depth > 0 && chance(0.4) && { o: recordValue(depth - 1) }),
    ...(depth > 0 && chance(0.4) && { k: rows(depth - 1) }),
  });
  const rows = (depth) => many(0, 2, () => (chance(0.85) ? recordValue(depth) : pick([null, 1, [recordValue(0)]])));
  const plainValue = () => pick([3, 3, 'a', null, [3], [], { p: 5, v: 4 }]);
  const listValue = () => (chance(0.8) ? rows(1) : { k: rows(1) });
  const held = (value) => (isNested ? { b: { d: value } } : { d: value });
  const at = isNested ? ['b', 'd'] : ['d'];
  const flag = () => ({ ...(chance(0.4) && { m: count(0, 1) }) });
  const arrival = () => ({ [pick(['merge', 'overwrite'])]: { on: 1, ...flag(), ...held(listValue()) } });
  const step = () =>
    pick([
      arrival,
      arrival,
      () => ({ [pick(['merge', 'overwrite'])]: { on: pick([2, 2, 3]), ...flag(), ...held(plainValue()) } }),
      () => ({ set: ['on', count(1, 3)] }),
      () => ({ set: ['m', count(0, 1)] }),
      () => ({ set: [at, pick([listValue, plainValue])()] }),
      () => ({ set: [[...at, 0, 'p'], pick([5, 6])] }),
      () => ({ push: [at, recordValue(1)] }),
      () => ({ remove: [at, 0] }),
    ])();
  return {
    schema,
    initial: { on: chance(0.85) ? 2 : count(1, 3), m: count(0, 1), ...(chance(0.8) && held(plainValue())) },
    steps: [...(chance(0.7) ? [arrival()] : []), ...many(1, 4, step)],
  };
}
