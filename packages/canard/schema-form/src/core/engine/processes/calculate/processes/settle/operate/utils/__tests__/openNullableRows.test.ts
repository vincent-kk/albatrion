import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { isArrayNode } from '@/schema-form/core/surface';

it('opens rows that are an object or null beside a referenced field', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { text: { type: 'string' } },
      properties: {
        p: { $ref: '#/$defs/text' },
        rows: { type: 'array', items: { type: ['object', 'null'] } },
      },
    },
    defaultValue: { p: 'x', rows: [null, {}] },
  });
  const rows = root.find('/rows');
  if (!isArrayNode(rows)) throw new Error('Expected an array');
  rows.push(null);
  root.find('/p')!.setValue('y');
  expect(root.outputValue).toEqual({ p: 'y', rows: [null, {}, null] });
});
