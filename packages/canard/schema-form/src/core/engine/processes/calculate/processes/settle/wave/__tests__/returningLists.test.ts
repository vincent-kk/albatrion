import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

const number = { type: 'number' } as const;
const open = (value: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { kind: { type: 'string' } },
      allOf: [
        {
          controls: { active: './kind === "list"' },
          properties: { v: { type: 'array', items: number } },
        },
        {
          controls: { active: './kind === "map"' },
          properties: { v: { type: 'object', properties: { k: number } } },
        },
      ],
    },
    defaultValue: value,
  }) as unknown as FieldNode;
const find = (form: FieldNode, path: string) => form.find(path) as FieldNode;

// The object replaced the value of the list, so the list has no rows to go on with, whatever was shown in between.
it.each([
  ['at once', ['list']],
  ['after nothing showed there', [undefined, 'list']],
])('shows no former row in a list that comes back %s', (_, kinds) => {
  const form = open({ kind: 'list', v: [1, 2] });
  find(form, '/kind').setValue('map');
  find(form, '/v/k').setValue(5);
  for (const kind of kinds) find(form, '/kind').setValue(kind);
  const list = find(form, '/v');
  expect([list.value, list.children]).toEqual([undefined, []]);
  if (list.type !== 'array') throw new Error('no list');
  list.push(9);
  expect(form.outputValue).toEqual({ kind: 'list', v: [9] });
});
