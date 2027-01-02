import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Both addresses inherit one formula unless the use supplies its own. */
function mount(target: string | undefined, derived: string | undefined): FieldNode {
  const $ref = '#/$defs/base';
  const controls = { derived };
  return nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base: { type: 'number', controls: { derived: target } } },
      properties: {
        source: { type: 'number' },
        field: { $ref, controls },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { field: { controls, $ref } } },
        },
      },
    } as AuthoredSchema,
    defaultValue: { source: 1, field: 9, rows: [{ field: 9 }] } as never,
  }) as FieldNode;
}

it.each([
  ['keeps', '/source + 1', undefined, 4],
  ['adds', undefined, '/source + 2', 5],
  ['replaces', '/source + 1', '/source + 2', 5],
  ['switches off', '/source + 1', '', 9],
  ['restarts', '', '/source + 1', 4],
] as const)('%s a formula at a property and inside a row', (_, target, local, expected) => {
  const root = mount(target, local);
  root.find('/source')!.setValue(3);
  expect(root.outputValue).toStrictEqual({
    source: 3,
    field: expected,
    rows: [{ field: expected }],
  });
});
