import { createDice } from './dice.mjs';

/**
 * Forms with a list whose rows also take null. A number shows and hides the list, by itself, by an object around it or
 * by a fragment that declares the list, so its rows are often null while it is hidden. The input that shows the list
 * often writes it as well, and an object, a list or null then stands where the row was null or was not.
 * @param {number} seed
 */
export function createNullRowForm(seed) {
  const { chance, pick, count, many } = createDice(seed * 65537 + 43);
  const number = { type: 'number' };
  const withDefault = () => ({
    ...number,
    ...(chance(0.25) && { default: 7 }),
  });
  const record = () => ({
    type: ['object', 'null'],
    properties: {
      x: withDefault(),
      ...(chance(0.3) && { l: { type: ['array', 'null'], items: number } }),
    },
    ...(chance(0.4) && {
      allOf: [
        {
          controls: {
            active: pick([
              './x === 1',
              './x !== 1',
              './x === undefined',
              '/on === 1',
            ]),
          },
          properties: { v: withDefault() },
        },
      ],
    }),
  });
  const rows = {
    record: {
      declare: record,
      value: () => ({
        ...(chance(0.8) && { x: count(1, 3) }),
        ...(chance(0.4) && { v: 5 }),
        ...(chance(0.3) && { y: 6 }),
        ...(chance(0.2) && { l: many(0, 2, () => count(1, 4)) }),
      }),
    },
    list: {
      declare: () => ({
        type: ['array', 'null'],
        items: chance(0.6) ? number : record(),
      }),
      value: () => many(0, 2, () => pick([1, 2, null, { x: 3 }])),
    },
    number: {
      declare: () => ({ type: ['number', 'null'] }),
      value: () => count(1, 4),
    },
  };
  const drawn = pick([
    ['record'],
    ['record'],
    ['record'],
    ['list'],
    ['record', 'list'],
    ['number', 'record'],
    ['record', 'record'],
  ]);
  const gates = ['/on !== 0', '/on !== 0', '/on === 1', '/on !== 2'];
  const declare = (kind) => ({
    type: chance(0.15) ? ['array', 'null'] : 'array',
    items: rows[kind].declare(),
  });
  const place = pick(['fragment', 'fragment', 'field', 'holder']);
  const isAlone = drawn.length === 1;
  const inner = {
    type: 'object',
    properties: {
      ...(isAlone &&
        place !== 'fragment' && {
          s: {
            ...declare(drawn[0]),
            ...(place === 'field' && { controls: { active: pick(gates) } }),
          },
        }),
      ...(chance(0.4) && {
        q: {
          ...number,
          controls: {
            active: pick([
              '../s === undefined',
              '../s/0 === null',
              '../s/0/x === 3',
            ]),
          },
        },
      }),
    },
    ...(!(isAlone && place !== 'fragment') && {
      allOf: drawn.map((kind, index) => ({
        controls: { active: isAlone ? pick(gates) : '/on === ' + (index + 1) },
        properties: { s: declare(kind) },
      })),
    }),
  };
  const isHeld = place === 'holder' || chance(0.25);
  const schema = isHeld
    ? {
        type: 'object',
        properties: {
          on: number,
          b: {
            ...inner,
            ...(place === 'holder' && { controls: { active: pick(gates) } }),
          },
        },
      }
    : { ...inner, properties: { on: number, ...inner.properties } };
  const at = isHeld ? ['b', 's'] : ['s'];
  const list = () =>
    many(1, 3, () => (chance(0.45) ? null : rows[pick(drawn)].value()));
  const held = (value) => (isHeld ? { b: { s: value } } : { s: value });
  const step = () =>
    pick([
      () => ({ set: ['on', 0] }),
      () => ({ set: ['on', 0] }),
      () => ({ set: ['on', count(1, 2)] }),
      () => ({ merge: { on: count(1, 2), ...held(list()) } }),
      () => ({ merge: { on: count(1, 2), ...held(list()) } }),
      () => ({ merge: held(list()) }),
      () => ({ overwrite: { on: count(0, 2), ...held(list()) } }),
      () => ({ set: [at, list()] }),
      () => ({ set: [[...at, 0], pick([null, rows[pick(drawn)].value()])] }),
      () => ({ push: [at, pick([null, rows[pick(drawn)].value()])] }),
      () => ({ insert: [at, 0, pick([null, rows[pick(drawn)].value()])] }),
      () => ({ remove: [at, 0] }),
    ])();
  return {
    schema,
    initial: { on: count(0, 2), ...held(list()) },
    steps: many(2, 5, step),
  };
}
