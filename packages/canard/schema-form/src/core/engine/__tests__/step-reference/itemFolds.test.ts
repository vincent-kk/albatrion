import { expect, it } from 'vitest';

import { itemFolds } from './itemFolds';
import { play } from './play';
import { step } from './step';

it('starts each selected item type with its own source', () => {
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
  const returned = step(itemFolds, switched.state, {
    path: '/numeric',
    value: true,
  });
  expect(returned.readings.get('/list/0')?.output).toBeNull();
  expect(returned.readings.get('/list/0')?.instance).not.toBe(loaded.readings.get('/list/0')?.instance);
});

it('forgets inactive item sources inside a reset subtree', () => {
  const changed = play(
    itemFolds,
    { numeric: true, list: ['7', '8'] },
    { path: '/list/0', value: 9 },
  );
  const reset = step(itemFolds, changed.state, {
    kind: 'batch',
    writes: [
      { path: '/numeric', value: false },
      { kind: 'reset', path: '/list' },
      { path: '/numeric', value: true },
    ],
  });
  expect(reset.readings.get('/list')?.output).toEqual([null, null]);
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
