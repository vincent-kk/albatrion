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
