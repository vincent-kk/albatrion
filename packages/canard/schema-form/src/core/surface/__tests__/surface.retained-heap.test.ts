import { expect, it } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

it('reads the last of repeated root writes', () => {
  const fields = Array.from({ length: 3 }, (_, index) => `field${index}`);
  const { root } = makeFieldNodeTree({
    type: 'object',
    properties: Object.fromEntries(
      fields.map((field) => [field, { type: 'string' }]),
    ),
  });
  for (let index = 0; index < 3; index++)
    root.setValue(
      Object.fromEntries(fields.map((field) => [field, `${field}-${index}`])),
    );
  expect(root.find('/field2')?.value).toBe('field2-2');
});
