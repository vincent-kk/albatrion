import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('intersects every active type list while the later default decides', () => {
  const schema = {
    type: 'object',
    properties: {
      first: { type: 'boolean' },
      second: { type: 'boolean' },
      value: { type: ['string', 'number', 'boolean'] },
    },
    allOf: [
      {
        controls: { active: './first' },
        properties: { value: { type: ['number', 'string'], default: '3' } },
      },
      {
        controls: { active: './second' },
        properties: { value: { type: ['boolean', 'integer'], default: '4' } },
      },
      {
        controls: { active: './first && !./second' },
        properties: { value: { type: 'boolean' } },
      },
    ],
  };
  const loaded = play(schema, { first: true, second: true });
  expect(loaded.readings.get('/value')).toMatchObject({
    types: ['integer'],
    output: 4,
  });
  expect(loaded.readings.get('/value')?.hasTypeConflict).toBeUndefined();
  const conflicted = step(schema, loaded.state, {
    path: '/second',
    value: false,
  });
  expect(conflicted.readings.get('/value')).toMatchObject({
    types: ['string', 'number', 'boolean'],
    keptSource: '4',
    hasTypeConflict: true,
  });
});
