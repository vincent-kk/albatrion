import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { FieldNode } from '@/schema-form/core/surface';
import { SetValueOption } from '@/schema-form/core/surface';

import { nodeFromJSONSchema } from '../../../__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** The form of `models/Checks/Scenes/Integrated/ObjectDefaults.lean`: the default of `p` also names its children. */
const objectDefaults = {
  type: 'object',
  properties: { on: { type: 'number' } },
  if: { properties: { on: { const: 1 } }, required: ['on'] },
  then: {
    properties: {
      p: {
        type: 'object',
        default: { k: 1, h: 9 },
        properties: {
          k: { type: 'number', default: 2 },
          h: { type: 'number' },
        },
      },
    },
  },
} as AuthoredSchema;

// The scene converter takes no object default with content, so these cases are no scenes. The expected rows are those of
// the model; `wave-reference/modelFieldCases.test.ts` checks the reference with the same ones.
it.each([
  ['a child default before the parent default', { on: 1 }, [1, 2, 9]],
  ['a supplied child before both defaults', { on: 1, p: { k: 8 } }, [1, 8, 9]],
])('completes an entering object with %s', (_, patch, settled) => {
  const root = nodeFromJSONSchema({
    jsonSchema: objectDefaults,
    defaultValue: { on: 0 } as never,
    validator: createTestValidator(),
  }) as FieldNode;
  const read = () =>
    ['/on', '/p/k', '/p/h'].map((path) => {
      const node = root.find(path);
      return node ? node.value : 'off';
    });
  expect(read()).toStrictEqual([0, 'off', 'off']);
  root.setValue(patch as never, SetValueOption.Merge);
  expect(read()).toStrictEqual(settled);
});
