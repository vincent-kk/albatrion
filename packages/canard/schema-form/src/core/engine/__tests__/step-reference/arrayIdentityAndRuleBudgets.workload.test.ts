import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';

it('65 already-created item rules have separate budgets', () => {
  const schema = {
    type: 'object',
    properties: {
      arr: {
        items: {
          properties: {
            v: {
              type: JSON_VALUE_TYPES,
              controls: { injectTo: 'v => ({"../echo": v})' },
            },
            echo: { type: JSON_VALUE_TYPES },
          },
        },
      },
    },
  };
  const result = play(
    schema,
    { arr: Array.from({ length: 65 }, () => ({ v: -1 })) },
    { path: '/arr', value: Array.from({ length: 65 }, (_, v) => ({ v })) },
  );
  expect(result.error).toBeUndefined();
  expect(result.calls).toHaveLength(65);
  expect(result.readings.get('/arr/64/echo')?.output).toBe(64);
});
