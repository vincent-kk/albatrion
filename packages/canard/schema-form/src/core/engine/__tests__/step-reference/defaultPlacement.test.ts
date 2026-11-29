import { expect, it } from 'vitest';

import { defaultPlacements } from './defaultPlacements';
import { play } from './play';

it.each([
  ['node', 'fields', 'node'],
  ['node', 'fragment', 'fragment'],
  ['fields', 'fragment', 'fragment'],
] as const)(
  'chooses between %s and %s defaults by declaration order',
  (first, second, value) => {
    const result = play(defaultPlacements(first, second), {});
    expect(result.readings.get('')?.output).toEqual({ value });
  },
);

it('orders two injections on the same field by their schema declarations', () => {
  const result = play(
    {
      properties: {
        source: {
          type: 'string',
          controls: { injectTo: () => ({ '../target': 'node' }) },
        },
        target: { type: 'string' },
      },
      allOf: [
        {
          controls: { active: 'true' },
          properties: {
            source: {
              controls: {
                injectTo: () => ({ '../target': 'fragment property' }),
              },
            },
          },
        },
      ],
    },
    { source: 'input' },
  );
  expect(result.readings.get('')?.output).toEqual({
    source: 'input',
    target: 'fragment property',
  });
});
