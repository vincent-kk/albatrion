import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

it('publishes a row again when a longer list ends its omission', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        // Trailing omission is served in a form with a handler.
        source: { type: 'string', controls: { inject: () => undefined } },
        rows: {
          type: 'array',
          items: { type: 'string' },
          options: { omitTrailingEmpty: true },
        },
      },
    },
    defaultValue: { rows: [''] },
  });
  const rows = root.find('/rows');
  if (!isArrayNode(rows)) throw new Error('Expected an array');
  expect(root.find('/rows/0')?.outputValue).toBeUndefined();
  rows.push('a');
  expect(rows.outputValue).toEqual(['', 'a']);
  expect(root.find('/rows/0')?.outputValue).toBe('');
  rows.pop();
  expect(root.find('/rows/0')?.outputValue).toBeUndefined();
});
