import { expect, it } from 'vitest';

import { play } from './play';

it('orders a property rule before an allOf rule when the fragment is the first keyword', () => {
  const result = play(
    {
      allOf: [
        {
          controls: { active: './ready' },
          properties: {
            first: { controls: { injectTo: 'v => ({"../out": "fragment"})' } },
          },
        },
      ],
      properties: {
        first: {},
        ready: {},
        second: { controls: { injectTo: 'v => ({"../out": "property"})' } },
        out: {},
      },
    },
    { first: 1, ready: true, second: 2 },
  );
  expect(result.calls.map(({ path }) => path)).toEqual(['/second', '/first']);
  expect(result.readings.get('/out')?.output).toBe('fragment');
});
