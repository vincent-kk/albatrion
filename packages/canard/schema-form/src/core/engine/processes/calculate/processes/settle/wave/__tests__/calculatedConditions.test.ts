import { expect, it } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
  setContext,
} from '@/schema-form/core/surface';

it('decides an if on the value a formula gave the field it reads', () => {
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        level: { type: 'number', controls: { derived: '@.value' } },
      },
      if: { properties: { level: { minimum: 1 } }, required: ['level'] },
      then: { title: 'On' },
      else: { title: 'Off' },
    },
    defaultValue: { level: 0 },
    validator: createTestValidator(),
    context: { value: 0 },
  }) as FieldNode;
  mountFieldNode(root);
  const readTitle = () =>
    typeof root.jsonSchema === 'object' ? root.jsonSchema.title : undefined;
  const titles = [readTitle()];
  for (const value of [2, 0]) {
    setContext(root, { value });
    titles.push(readTitle());
  }
  expect(titles).toEqual(['Off', 'On', 'Off']);
});
