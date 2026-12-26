import { expect, it } from 'vitest';

import { step } from './step';

it('consumes whole-write staleness when a derived expression throws', () => {
  const schema = {
    type: 'object',
    properties: {
      group: {
        properties: {
          dep: { type: 'string' },
          d: { type: 'number', controls: { derived: '@.calculate(../dep)' } },
          other: { type: 'number' },
        },
      },
      trigger: { type: 'number' },
    },
  };
  let fails = false;
  const before = step(schema, undefined, {
    kind: 'load',
    value: { group: { dep: 'x', d: 7, other: 0 }, trigger: 0 },
    context: {
      calculate: () => {
        if (fails) throw new Error('cannot calculate x');
        return 7;
      },
    },
  });
  const write = { path: '/group', value: { dep: 'x', d: 7, other: 1 } };
  const held = step(schema, before.state, write);
  fails = true;
  const thrown = step(schema, before.state, write);
  expect(thrown.failures).toEqual([
    expect.objectContaining({
      kind: 'derived',
      path: '/group/d',
      cause: new Error('cannot calculate x'),
    }),
  ]);
  expect(held.failures).toBeUndefined();
  expect(thrown.state).toEqual(held.state);
  expect(thrown.state.memory.keys).toEqual(before.state.memory.keys);

  const next = { path: '/trigger', value: 1 };
  expect(step(schema, held.state, next).failures).toBeUndefined();
  expect(step(schema, thrown.state, next).failures).toBeUndefined();
});
