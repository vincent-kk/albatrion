import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { item } from './fixtures/defaultBudget.setup';

it('charges 200 siblings from one reaction independently', () => {
  const schema = {
    type: 'object',
    properties: {
      go: {
        type: JSON_VALUE_TYPES,
        controls: {
          injectTo:
            'v => v === true ? ({ "/rows": Array.from({ length: 200 }, () => ({})) }) : ({})',
        },
      },
      rows: { type: 'array', items: item },
    },
  };
  const written = play(schema, { rows: [] }, { path: '/go', value: true });
  expect(written.error).toBeUndefined();
  expect(written.readings.get('/rows')?.output).toEqual(
    Array.from({ length: 200 }, () => ({ x: 1 })),
  );
});

it('charges 200 siblings from one caller write independently', () => {
  const schema = {
    type: 'object',
    properties: { rows: { type: 'array', items: item } },
  };
  const written = play(
    schema,
    { rows: [] },
    {
      path: '/rows',
      value: Array.from({ length: 200 }, () => ({})),
    },
  );
  expect(written.error).toBeUndefined();
  expect(written.readings.get('/rows')?.output).toEqual(
    Array.from({ length: 200 }, () => ({ x: 1 })),
  );
});
