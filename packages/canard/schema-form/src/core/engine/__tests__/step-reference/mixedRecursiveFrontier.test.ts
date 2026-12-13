import { expect, it } from 'vitest';

import { step } from './step';

it('checks loop exhaustion before following any exhausted array proposal', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'object',
        properties: {
          deep: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '[...(../deep ?? []), 0]' },
          },
        },
      },
      shallow: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '[...(../shallow ?? []), 0]' },
      },
    },
  };
  const result = step(schema, undefined, { kind: 'load', value: {} });
  expect(result.error?.kind).toBe('solve');
  expect(result.error?.members.map(({ path }) => path)).toEqual([
    '/x/deep',
    '/shallow',
  ]);
});
