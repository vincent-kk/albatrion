import { expect, it } from 'vitest';

import { playForm } from './fixtures/playForm';

it.each([{ enum: [1, 2] }, { const: 1 }])(
  'lets the applied type alone exclude null beside %j',
  (literal) => {
    const readings = playForm({
      name: 'literal with a type gate',
      schema: {
        type: 'object',
        properties: {
          s: { type: 'number' },
          f: {
            ...literal,
            allOf: [{ type: 'number', controls: { active: '/s === 1' } }],
          },
        },
      },
      initial: { s: 0, f: null },
      steps: [{ set: ['s', 1] }, { set: ['s', 0] }],
    });
    if (typeof readings === 'string') throw new Error(readings);
    expect(readings.map(({ output }) => output)).toEqual([
      { s: 0, f: null }, { s: 1 }, { s: 0, f: null },
    ]);
  },
);

it('keeps null in an enum row and a const prefix position', () => {
  const readings = playForm({
    name: 'literal positions',
    schema: {
      type: 'array',
      prefixItems: [{ const: 1 }],
      items: { enum: [1, 2] },
    },
    initial: [null, null],
    steps: [{ set: [[], [1, 2]] }, { set: [[0], null] }, { set: [[1], null] }],
  });
  if (typeof readings === 'string') throw new Error(readings);
  expect(readings.map(({ output }) => output)).toEqual([
    [null, null], [1, 2], [null, 2], [null, null],
  ]);
});
