import { expect, it } from 'vitest';

import { blueprint } from '../../compile';

it('orders a chain of definitions that is longer than the calls a host allows', () => {
  const count = 2000;
  const $defs = Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      'D' + index,
      {
        type: 'object',
        properties: {
          x: { type: 'number' },
          ...(index + 1 < count && { a: { $ref: '#/$defs/D' + (index + 1) } }),
        },
      },
    ]),
  );
  const { nodes } = blueprint({
    type: 'object',
    $defs,
    properties: { p: { $ref: '#/$defs/D0' } },
  });
  // The root, and a number beside each definition.
  expect(nodes).toHaveLength(1 + 2 * count);
});
