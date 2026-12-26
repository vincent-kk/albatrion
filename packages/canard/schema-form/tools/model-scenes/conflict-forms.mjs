import { createDice } from './dice.mjs';

/**
 * Forms where declarations of one field with other types often apply together, so that no type is common to them: at the
 * root, below an object, in a row and for the rows of a list. Conditions read the field, and inputs write it, clear it
 * and end the conflict. Some defaults suit none of the types. In some forms every declaration also takes null, so that
 * null alone is common to them.
 * @param {number} seed
 */
export function createConflictForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 29);
  const number = { type: 'number' };
  // A default that the type may not read either.
  const withDefault = (type) => ({ type, ...(chance(0.35) && { default: pick([7, 7, 'd', '3']) }) });
  const record = () => ({
    type: 'object',
    properties: { x: withDefault('number') },
    ...(chance(0.4) && {
      allOf: [{ controls: { active: pick(['./x === 1', './x !== 1', './x === undefined']) }, properties: { v: number } }],
    }),
  });
  const types = {
    number: { declare: () => withDefault('number'), value: () => count(1, 4) },
    string: { declare: () => withDefault('string'), value: () => pick(['a', '7']) },
    record: {
      declare: record,
      value: () => ({ ...(chance(0.8) && { x: count(1, 2) }), ...(chance(0.5) && { v: 5 }), ...(chance(0.4) && { y: 6 }) }),
    },
    list: { declare: () => ({ type: 'array', items: pick([number, number, record()]) }), value: () => many(0, 2, () => (chance(0.7) ? count(1, 4) : { x: 1 })) },
  };
  const drawn = pick([
    ['number', 'string'],
    ['record', 'list'],
    ['list', 'record'],
    ['record', 'number'],
    ['string', 'record'],
    ['list', 'number'],
    ['record', 'list', 'number'],
    ['record', 'record', 'list'],
  ]);
  const gates = ['/on !== 0', '/on !== 1', '/on === 2', '/on !== 3'];
  const isBased = chance(0.25);
  const asItems = chance(0.2);
  const declared = [];
  const place = (declaration) => {
    declared.push(declaration);
    return { s: asItems ? { type: 'array', items: declaration } : declaration };
  };
  const fragments = drawn.slice(isBased ? 1 : 0).map((type) => ({ controls: { active: pick(gates) }, properties: place(types[type].declare()) }));
  const reader = pick(['../s === undefined', '../s !== undefined', '../s/x === 1', '../s/0 === 1']);
  const inner = {
    type: 'object',
    properties: {
      ...(isBased && place(types[drawn[0]].declare())),
      ...(chance(0.6) && { q: { ...number, controls: { active: reader } } }),
    },
    allOf: fragments,
  };
  const holder = pick(['root', 'root', 'object', 'row']);
  const schema = {
    root: { ...inner, properties: { on: number, ...inner.properties } },
    object: { type: 'object', properties: { on: number, b: inner } },
    row: { type: 'object', properties: { on: number, b: { type: 'array', items: inner } } },
  }[holder];
  const value = () => {
    const one = () => types[pick(drawn)].value();
    return asItems ? many(0, 2, one) : one();
  };
  const own = () => ({ ...(chance(0.85) && { s: value() }), ...(chance(0.6) && { q: 9 }) });
  const held = { root: own, object: () => ({ b: own() }), row: () => ({ b: many(1, 2, own) }) }[holder];
  const at = { root: ['s'], object: ['b', 's'], row: ['b', 0, 's'] }[holder];
  const step = () =>
    pick([
      ...Array(5).fill(() => ({ set: ['on', count(0, 3)] })),
      () => ({ merge: held() }),
      () => ({ merge: { on: count(0, 3), ...held() } }),
      () => ({ overwrite: { on: count(0, 3), ...held() } }),
      () => ({ delete: [at] }),
      () => ({ set: [at, value()] }),
      () => ({ set: [[...at, asItems ? 0 : 'x'], 1] }),
      ...(holder === 'row' ? [() => ({ insert: ['b', 0, own()] }), () => ({ remove: ['b', 0] }), () => ({ push: ['b', own()] })] : []),
    ])();
  const form = { schema, initial: { ...(chance(0.9) && { on: count(0, 3) }), ...held() }, steps: many(2, 5, step) };
  // Drawn last, so the other forms stay what they were.
  if (chance(0.25)) {
    for (const declaration of declared) declaration.type = [declaration.type, 'null'];
    if (chance(0.5)) form.steps.splice(count(0, form.steps.length), 0, { set: [asItems ? [...at, 0] : at, null] });
  }
  return form;
}
