import { expect, it } from 'vitest';

import { itemFolds } from './itemFolds';
import { play } from './play';
import { step } from './step';

it('selects the wildcard fold independently for the existing array position', () => {
  const loaded = play(itemFolds, { numeric: true, list: ['7'] });
  expect(loaded.readings.get('/list/0')).toMatchObject({
    types: ['number'],
    output: 7,
  });
  const switched = step(itemFolds, loaded.state, {
    path: '/numeric',
    value: false,
  });
  expect(switched.readings.get('/list/0')).toMatchObject({
    types: ['string'],
    output: null,
  });
  expect(switched.readings.get('/list/0')?.instance).not.toBe(
    loaded.readings.get('/list/0')?.instance,
  );
  const restored = step(itemFolds, switched.state, {
    path: '/numeric',
    value: true,
  });
  expect(restored.readings.get('/list/0')?.output).toBe(7);
});

it('gives an items tuple fixed positions and additionalItems a list tail', () => {
  const result = play(
    {
      type: 'array',
      items: [{ type: 'string', default: 'empty' }, { type: 'number' }],
      additionalItems: { type: 'number' },
    },
    [undefined, '2', '3'],
  );
  expect(result.readings.get('')?.output).toEqual(['empty', 2, 3]);
});
