import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

const number = { type: 'number' };

it.each(['oneOf', 'anyOf'])(
  'uses the sole declaration at an address but no shared default from a bare %s',
  (group) => {
    const schema = {
      type: 'object',
      [group]: [1, 2].map((id) => ({
        properties: {
          kind: { ...number, const: id },
          ['only' + id]: { ...number, default: id },
          shared: { ...number, default: id },
        },
      })),
    };
    const readings = playForm({
      name: group,
      schema,
      initial: { kind: 1 },
      steps: [{ set: ['kind', 2] }],
    });
    if (typeof readings === 'string') throw new Error(readings);
    expect(readings.map(({ output }) => output)).toEqual([
      { kind: 1, only1: 1, only2: 2 },
      { kind: 2, only1: 1, only2: 2 },
    ]);
  },
);

it('keeps the last formula in an unconditional conjunction', () => {
  const schema = {
    type: 'object',
    properties: { source: number },
    allOf: [1, 2].map((add) => ({
      properties: {
        x: { ...number, controls: { derived: '/source + ' + add } },
      },
    })),
  };
  const readings = playForm({
    name: 'allOf',
    schema,
    initial: { source: 2 },
    steps: [{ set: ['source', 5] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    { source: 2, x: 4 },
    { source: 5, x: 7 },
  ]);
});

const ref = { $ref: '#/$defs/node' };
const node = {
  type: 'object',
  properties: { v: number, kids: { type: 'array', items: ref } },
};
const extra = { properties: { x: { ...number, default: 3 } } };

/** Add declarations only to the next level of rows. */
function rows(items: object) {
  return { properties: { kids: { items } } };
}

it.each([
  { name: 'first', piece: rows(extra), at: 1 },
  { name: 'second', piece: rows(rows(extra)), at: 2 },
  { name: 'beside the reference', piece: undefined, at: 1 },
])(
  'limits a declaration to the recursive rows marked $name',
  ({ name, piece, at }) => {
    const schema = {
      type: 'object',
      properties: { t: piece ? ref : { ...ref, ...rows(extra) } },
      ...(piece && { allOf: [{ properties: { t: piece } }] }),
      $defs: { node },
    };
    const initial = {
      t: { kids: [{ v: 1, kids: [{ v: 2, kids: [{ v: 3 }] }] }] },
    };
    const readings = playForm({ name, schema, initial, steps: [] });
    if (typeof readings === 'string') throw new Error(readings);
    expect(readings[0].output).toEqual({
      t: {
        kids: [
          {
            v: 1,
            ...(at === 1 && { x: 3 }),
            kids: [{ v: 2, ...(at === 2 && { x: 3 }), kids: [{ v: 3 }] }],
          },
        ],
      },
    });
  },
);

it('applies a piece of the recursive declaration at every level', () => {
  const schema = {
    type: 'object',
    properties: { t: ref },
    $defs: { node: { ...node, allOf: [extra] } },
  };
  const initial = { t: { kids: [{ kids: [{}] }] } };
  const readings = playForm({ name: 'every row', schema, initial, steps: [] });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings[0].output).toEqual({
    t: { x: 3, kids: [{ x: 3, kids: [{ x: 3 }] }] },
  });
});

it.each([
  {
    name: 'properties',
    kind: 'object',
    inferred: { properties: { v: number } },
  },
  { name: 'items', kind: 'array', inferred: { items: number } },
])(
  'only a written type can exclude null before or after $name',
  ({ name, kind, inferred }) => {
    const nullable = { type: [kind, 'null'] };
    const requiredType = { type: kind };
    for (const [pieces, expected] of [
      [[inferred], { p: null }],
      [[inferred, nullable], { p: null }],
      [[nullable, inferred], { p: null }],
      [[inferred, requiredType], {}],
      [[requiredType, inferred], {}],
    ] as const) {
      const schema = {
        type: 'object',
        allOf: pieces.map((p) => ({ properties: { p } })),
      };
      const readings = playForm({
        name,
        schema,
        initial: { p: null },
        steps: [],
      });
      if (typeof readings === 'string') throw new Error(readings);
      expect(readings[0].output, JSON.stringify(pieces)).toEqual(expected);
    }
  },
);
