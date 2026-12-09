import { expect, it } from 'vitest';

import { itemFolds } from './itemFolds';
import { play } from './play';
import { step } from './step';

it('stores an empty non-nullable item as null when automatic writes are disabled', () => {
  const schema = { type: 'array', items: { type: 'string', default: 'D' } };
  const loaded = play(schema, ['x']);
  const written = step(schema, loaded.state, {
    path: '',
    value: ['x', undefined],
    automatic: 'off',
  });
  expect(written.readings.get('/1')).toMatchObject({
    keptSource: null,
    value: undefined,
  });
  expect(written.readings.get('')?.output).toEqual(['x', null]);
});

it('stores an empty non-nullable item as null after an inactive array switches folds', () => {
  const schema = {
    ...itemFolds,
    properties: {
      ...itemFolds.properties,
      open: { type: 'boolean' },
      list: {
        ...itemFolds.properties.list,
        controls: { active: '../open' },
      },
    },
  };
  const reopened = play(
    schema,
    { open: true, numeric: false, list: ['A'] },
    { path: '/open', value: false },
    { path: '/numeric', value: true },
    { path: '/open', value: true },
  );
  expect(reopened.readings.get('/list/0')).toMatchObject({
    keptSource: null,
    value: undefined,
  });
  expect(reopened.readings.get('/list')?.output).toEqual([null]);
  const closed = step(schema, reopened.state, { path: '/open', value: false });
  expect(closed.readings.get('/list')?.keptSource).toEqual([null]);
});
