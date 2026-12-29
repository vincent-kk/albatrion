import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import type { ArrayNode, FieldNode } from '@/schema-form/core/surface';

/** The rows are numbers while mode is 0. */
const numbers = { controls: { active: '/mode === 0' }, items: { type: 'number' } };
/** The rows are lists of objects while mode is 1. */
const lists = {
  controls: { active: '/mode === 1' },
  items: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        show: { type: 'number' },
        x: { type: 'number', controls: { active: '../show === 1' } },
      },
    },
  },
};

it.each([
  { first: 'numbers', allOf: [numbers, lists] },
  { first: 'lists', allOf: [lists, numbers] },
])('a field that a reset hides keeps the original it had, with $first declared first', ({ allOf }) => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { mode: { type: 'number' }, rows: { type: 'array', allOf } },
    } as AuthoredSchema,
    defaultValue: { mode: 1, rows: [[{ show: 0, x: 1 }]] } as never,
  }) as FieldNode;
  const list = root.find('/rows/0') as ArrayNode;
  list.insert(0, { show: 1, x: 7 });
  const hidden = root.find('/rows/0/0/x')!;
  expect(hidden.defaultValue).toBe(7);
  list.resetSubtree();
  expect(root.find('/rows/0/0/x')).toBeNull();
  expect(hidden.defaultValue).toBe(7);
});
