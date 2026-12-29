import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

/** Rows whose field x is also read through the group g. */
const mount = (rows: readonly { x: number }[]) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: {
        row: {
          type: 'object',
          properties: { x: { type: 'number' } },
          options: { virtual: { g: { fields: ['x'] } } },
        },
      },
      properties: { rows: { type: 'array', items: { $ref: '#/$defs/row' } } },
    },
    defaultValue: { rows: [...rows] },
  }) as FieldNode;
  return { root, rows: root.find('/rows') as ArrayNode };
};

it('keeps the original of a row that was inserted for the group of the removed row', () => {
  const { root, rows } = mount([]);
  rows.insert(0, { x: 7 });
  const group = root.find('/rows/0/g')!;
  expect(group.defaultValue).toEqual([7]);
  rows.remove(0);
  expect(group.defaultValue).toEqual([7]);
});

it('keeps the original of a row that moved for the group of the removed row', () => {
  const { root, rows } = mount([{ x: 1 }, { x: 7 }]);
  const group = root.find('/rows/1/g')!;
  rows.remove(0);
  expect(group.defaultValue).toEqual([7]);
  rows.remove(0);
  expect(group.defaultValue).toEqual([7]);
});
