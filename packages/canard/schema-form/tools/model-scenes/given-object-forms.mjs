import { createDice } from './dice.mjs';

/**
 * Forms that give the object `b` as a whole, or null: a handler on `on` does, or a formula that copies `src`. Below `b` are
 * fields, a fragment, a list of rows and a nested object, most of them shown by a condition.
 * A handler that gives a list to the list itself is not drawn: the forms of `give-list/` in `boundary-answers.jsonl` do that.
 * @param {number} seed
 */
export function createGivenObjectForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 7919 + 13);
  const number = { type: 'number' };
  const plain = (share = 0.3) => ({ ...number, ...(chance(share) && { default: pick([3, 7]) }) });
  const beside = ['../p === 1', '../p === 2', '/on === 1', '/on === 2', '/k === 1', '/k !== 1'];
  const within = ['./p === 1', './p === 2', '/on === 1', '/k === 1'];
  const when = (conditions) => ({ controls: { active: pick(conditions) } });

  const row = () => ({
    type: 'object',
    properties: { p: plain(0.2), ...(chance(0.5) && { q: { ...plain(), ...when(beside) } }) },
    ...(chance(0.5) && { allOf: [{ ...when(within), properties: { r: plain() } }] }),
  });
  const properties = {
    p: plain(0.2),
    ...(chance(0.7) && { h: { ...plain(), ...when(beside) } }),
    ...(chance(0.6) && { l: { type: 'array', items: chance(0.7) ? row() : plain(), ...(chance(0.4) && when(beside)) } }),
    ...(chance(0.5) && {
      n: {
        type: 'object',
        properties: {
          p: plain(0.2),
          q: { ...plain(), ...(chance(0.7) && when(beside)) },
          ...(chance(0.3) && { l: { type: 'array', items: row() } }),
        },
        ...(chance(0.4) && when(beside)),
      },
    }),
  };
  const fragment = () => ({
    ...when(within),
    properties: { u: plain(), ...(chance(0.4) && { l: { items: { properties: { s: plain() } } } }) },
  });
  const b = {
    type: chance(0.6) ? ['object', 'null'] : 'object',
    properties,
    ...(chance(0.6) && { allOf: [fragment()] }),
    ...(chance(0.25) && when(['/k === 1', '/k !== 1'])),
  };
  const isCopied = chance(0.2);
  if (isCopied) b.controls = { ...b.controls, derived: '../src' };
  const readers = ['../b/p + 1', '../b/h + 1', '../b/l/0/p + 1', '../b/n/q + 1'];
  const schema = {
    type: 'object',
    properties: {
      on: number,
      k: plain(0.1),
      ...(isCopied && { src: { type: ['object', 'null'], properties: {} } }),
      b,
      ...(chance(0.4) && { see: { ...number, controls: { derived: pick(readers) } } }),
    },
  };

  const digit = () => count(0, 2);
  const item = () =>
    properties.l?.items.type === 'number'
      ? digit()
      : {
          p: digit(),
          ...(chance(0.5) && { q: digit() }),
          ...(chance(0.5) && { r: digit() }),
          ...(chance(0.3) && { s: digit() }),
        };
  const nested = () => ({
    ...(chance(0.7) && { p: digit() }),
    ...(chance(0.6) && { q: digit() }),
    ...(properties.n.properties.l && chance(0.6) && { l: many(1, 2, () => ({ p: digit(), q: digit(), r: digit() })) }),
  });
  /** A value of `b`, which can hold keys that no declaration in effect names. */
  const value = () => ({
    ...(chance(0.7) && { p: digit() }),
    ...(properties.h && chance(0.6) && { h: digit() }),
    ...(chance(0.4) && { u: digit() }),
    ...(properties.l && chance(0.7) && { l: many(0, 2, item) }),
    ...(properties.n && chance(0.7) && { n: nested() }),
    ...(chance(0.2) && { z: digit() }),
  });
  const give = () => ({ '/b': { give: chance(0.85) ? value() : null } });
  const inject = !isCopied && {
    '#/properties/on': [{ when: 1, write: give() }, ...(chance(0.6) ? [{ when: 2, write: give() }] : [])],
  };

  const first = pick([undefined, null, null, value()]);
  const initial = {
    ...(chance(0.8) && { on: isCopied ? digit() : pick([0, 0, 1]) }),
    ...(chance(0.5) && { k: digit() }),
    ...(first !== undefined && { b: first }),
    ...(isCopied && chance(0.5) && { src: value() }),
  };
  const step = () =>
    pick([
      ...Array(5).fill(isCopied ? { merge: { src: pick([value(), value(), null]) } } : { set: ['on', digit()] }),
      { set: ['k', digit()] },
      { set: ['k', digit()] },
      { merge: { b: value() } },
      { overwrite: { on: digit(), k: digit(), b: pick([null, value()]) } },
      { delete: ['b'] },
      { merge: { on: 1, k: digit() } },
      { merge: { on: digit(), b: null } },
      { set: [['b', 'p'], digit()] },
    ]);
  return { schema, ...(inject && { inject }), initial, steps: many(2, 5, step) };
}
