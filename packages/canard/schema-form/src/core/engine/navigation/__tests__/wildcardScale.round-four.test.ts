import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

it('wildcard aliases preserve distinct node order and parent deduplication', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { start: { type: 'string' }, end: { type: 'string' } },
      options: { virtual: { period: { fields: ['start', 'end'] } } },
    },
  });
  expect(root.findNodes('/*/*')).toEqual([
    root.find('/start'),
    root.find('/end'),
  ]);
  expect(root.findNodes('/*/..')).toEqual([root]);
});

it('a wildcard over array items matches one node per item', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'array',
      items: { type: 'object', properties: { name: { type: 'string' } } },
    },
    defaultValue: Array.from({ length: 3 }, () => ({ name: 'n' })),
  });
  expect(root.findNodes('/*/name')).toHaveLength(3);
});
