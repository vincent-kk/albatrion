import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('resets each virtual member from its snapshot without resetting a sibling', () => {
  const schema = {
    type: 'object',
    options: { virtual: { group: { fields: ['a', 'b'] } } },
    properties: {
      a: { type: 'number' },
      b: { type: 'number' },
      outside: { type: 'number' },
    },
  };
  const edited = play(
    schema,
    { a: 1, b: 3, outside: 0 },
    { path: '/group', value: [4, 5] },
    { path: '/outside', value: 9 },
  );
  expect(edited.readings.get('/group')?.value).toEqual([4, 5]);
  const reset = step(schema, edited.state, { kind: 'reset', path: '/group' });
  expect(reset.readings.get('/group')?.value).toEqual([1, 3]);
  expect(reset.readings.get('')?.output).toEqual({ a: 1, b: 3, outside: 9 });
});

it('protects both supplied member snapshots from reactions during virtual reset', () => {
  const schema = {
    type: 'object',
    options: { virtual: { group: { fields: ['a', 'b'] } } },
    properties: {
      a: { type: 'number', controls: { injectTo: () => ({ '../b': 8 }) } },
      b: { type: 'number' },
    },
  };
  const edited = play(
    schema,
    { a: 1, b: 3 },
    { path: '/group', value: [4, 5] },
  );
  expect(edited.readings.get('/group')?.value).toEqual([4, 8]);
  const reset = step(schema, edited.state, { kind: 'reset', path: '/group' });
  expect(reset.readings.get('/group')?.value).toEqual([1, 3]);
});
