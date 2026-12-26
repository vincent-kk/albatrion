import { createDice } from './dice.mjs';

/**
 * Forms with conditions and handlers: a handler on a plain field, on a field a condition hides, in one or two fragments
 * that declare the same field, and in rows. The handlers write to plain fields, to fields a condition hides, below a
 * hidden object or array, and to an address whose declaration a fragment chooses.
 * No value is loaded at an address only a fragment declares with another type than the fragment states.
 * @param {number} seed
 */
export function createInjectForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 57557 + 41);
  const number = { type: 'number' };
  const plain = (share = 0.25) => ({ ...number, ...(chance(share) && { default: pick([3, 7]) }) });
  const outer = ['/on === 1', '/on === 2', '/on !== 1'];
  const when = (conditions = outer) => ({ controls: { active: pick(conditions) } });
  const maybe = (share, conditions) => (chance(share) ? when(conditions) : {});

  const properties = {
    on: number,
    x: plain(),
    c: { ...plain(), ...maybe(0.7) },
    t: plain(),
    h: { ...plain(), ...when() },
    ...(chance(0.5) && { d: { ...number, controls: { derived: pick(['../x + 1', '../t', '../c']) } } }),
    ...(chance(0.6) && { o: { type: 'object', properties: { p: plain(), q: { ...plain(), ...maybe(0.4, ['../p === 1', ...outer]) } }, ...maybe(0.6) } }),
    ...(chance(0.5) && { l: { type: 'array', items: plain(), ...maybe(0.5) } }),
  };
  const isNested = chance(0.45);
  if (isNested)
    properties.r = {
      type: 'array',
      items: {
        type: 'object',
        properties: { a: plain(), b: { ...plain(), ...maybe(0.5, ['../a === 1', ...outer]) } },
        ...(chance(0.4) && { allOf: [{ ...when(['./a === 1', ...outer]), properties: { v: plain() } }] }),
      },
    };
  const fragments = many(1, 2, () => ({
    ...when(),
    properties: { ...(chance(0.8) && { v: plain() }), ...(chance(0.4) && { x: {} }), ...(chance(0.4) && { u: plain() }) },
  }));
  const schema = { type: 'object', properties, allOf: fragments };

  const targets = ['/t', '/t', '/h', '/h', '/v', '/u', '/x', '/on', ...(properties.o ? ['/o/p', '/o/q', '/o/q'] : []), ...(properties.l ? ['/l/0', '/l/1'] : []), ...(properties.d ? ['/d'] : [])];
  const rowTargets = ['../b', '../b', '../v', '../a', '/t', '/h'];
  const handler = (names) => {
    // A sum never reaches a field a handler watches, so the form settles.
    const write = () => Object.fromEntries(many(1, 2, () => [pick(names), pick([1, 2, 5, 5, { clear: 1 }])]).map(([name, value]) => [name, name === '/t' && chance(0.3) ? { add: 1 } : value]));
    const rows = [{ ...(chance(0.8) ? { when: pick([1, 1, 2]) } : {}), write: write() }];
    if (rows[0].when !== undefined && chance(0.25)) rows.push({ ...(chance(0.4) && { when: '' }), write: write() });
    return rows;
  };
  const places = [
    ['#/properties/x', targets],
    ['#/properties/c', targets],
    ...fragments.flatMap((fragment, index) => ['v', 'x'].filter((name) => fragment.properties[name]).map((name) => [`#/allOf/${index}/properties/${name}`, targets])),
    ...(properties.o ? [['#/properties/o/properties/p', targets]] : []),
    ...(isNested ? [['#/properties/r/items/properties/a', rowTargets], ['#/properties/r/items/properties/b', rowTargets]] : []),
  ];
  const inject = Object.fromEntries(many(1, 3, () => pick(places)).map(([place, names]) => [place, handler(names)]));

  const digit = () => count(0, 2);
  const row = () => ({ ...(chance(0.7) && { a: digit() }), ...(chance(0.4) && { b: digit() }) });
  const held = (share) => ({
    ...Object.fromEntries(['x', 'c', 't', 'h'].filter(() => chance(share)).map((name) => [name, digit()])),
    ...(properties.o && chance(share) && { o: { ...(chance(0.6) && { p: digit() }), ...(chance(0.4) && { q: digit() }) } }),
    ...(properties.l && chance(share) && { l: many(0, 2, digit) }),
    ...(isNested && chance(share) && { r: many(0, 2, row) }),
  });
  const step = () =>
    pick([
      ...Array(4).fill({ set: ['on', digit()] }),
      { set: ['x', digit()] },
      { set: ['x', digit()] },
      { set: ['c', digit()] },
      { set: ['v', digit()] },
      { set: ['t', digit()] },
      { delete: [pick(['x', 't', 'h', 'c'])] },
      { merge: held(0.4) },
      { overwrite: { on: digit(), ...held(0.6) } },
      ...(properties.o ? [{ set: [['o', 'p'], digit()] }, { delete: ['o'] }] : []),
      ...(properties.l ? [{ push: ['l', digit()] }, { set: ['l', many(0, 2, digit)] }] : []),
      ...(isNested ? [{ push: ['r', row()] }, { insert: ['r', 0, row()] }, { remove: ['r', 0] }, { set: [['r', 0, 'a'], digit()] }, { set: [['r', 0, 'b'], digit()] }] : []),
    ]);
  return { schema, inject, initial: { ...(chance(0.85) && { on: digit() }), ...held(0.5) }, steps: many(1, 5, step) };
}
