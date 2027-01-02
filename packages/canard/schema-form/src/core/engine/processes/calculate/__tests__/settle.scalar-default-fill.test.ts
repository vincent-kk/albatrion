import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

it('matches the scalar default fill', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { value: { type: 'string', default: 'filled' } },
    },
    defaultValue: {},
  });
  expect(root.outputValue).toEqual({ value: 'filled' });
});
