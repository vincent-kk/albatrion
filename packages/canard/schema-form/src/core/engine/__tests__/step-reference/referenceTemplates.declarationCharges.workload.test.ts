import { expect, it } from 'vitest';

import { play } from './play';

it('charges repeated recursive shape demand to the active declaration', () => {
  const schema = {
    $defs: {
      L: {
        type: 'object',
        properties: {
          next: { $ref: '#/$defs/L', controls: { active: true } },
        },
      },
    },
    $ref: '#/$defs/L',
  };
  const result = play(schema, {});
  expect(result.error).toEqual({
    kind: 'materialize',
    members: [
      expect.objectContaining({
        path: '/next'.repeat(66),
        schemaPath: '#/$defs/L/properties/next/controls/active',
      }),
    ],
  });
});

it('charges recursive shape demand from a derived object to the formula', () => {
  const result = play(
    {
      $defs: {
        L: {
          type: 'object',
          controls: { derived: '({ next: {} })' },
          properties: { next: { $ref: '#/$defs/L' } },
        },
      },
      $ref: '#/$defs/L',
    },
    {},
  );
  expect(result.error).toEqual({
    kind: 'materialize',
    members: [
      expect.objectContaining({
        schemaPath: '#/$defs/L/controls/derived',
      }),
    ],
  });
});
