import { expect, it } from 'vitest';

import { blueprint } from '../blueprint';

it('accepts recursion through a gated oneOf branch', () => {
  expect(() =>
    blueprint({
      type: 'object',
      oneOf: [
        {
          controls: { active: './enabled' },
          properties: { next: { $ref: '#' } },
        },
      ],
    }),
  ).not.toThrow();
});
