import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

it('keeps the output of a recursive object for the first reading of a formula that reads it', () => {
  const number = { type: 'number' } as const;
  const next = { $ref: '#/$defs/row' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        top: next,
        seen: { ...number, controls: { derived: '((/top/next) || {}).x' } },
      },
      $defs: {
        row: { type: ['object', 'null'], properties: { x: number, next } },
      },
    },
    defaultValue: { top: { next: { x: 2, next: null } } },
  });
  expect(root.find('/seen')?.value).toBe(2);
});
