import { expect, it } from 'vitest';

import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';

it('orders a property rule before an allOf rule when the fragment is the first keyword', () => {
  const result = play(
    {
      type: 'object',
      allOf: [
        {
          controls: { active: './ready' },
          properties: {
            first: { controls: { injectTo: 'v => ({"../out": "fragment"})' } },
          },
        },
      ],
      properties: {
        first: { type: JSON_VALUE_TYPES },
        ready: { type: JSON_VALUE_TYPES },
        second: {
          type: JSON_VALUE_TYPES,
          controls: { injectTo: 'v => ({"../out": "property"})' },
        },
        out: { type: JSON_VALUE_TYPES },
      },
    },
    { first: 1, ready: true, second: 2 },
  );
  expect(result.calls.map(({ path }) => path)).toEqual(['/second', '/first']);
  expect(result.readings.get('/out')?.output).toBe('fragment');
});
