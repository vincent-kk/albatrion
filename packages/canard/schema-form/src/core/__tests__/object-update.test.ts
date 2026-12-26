import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { ValidationMode } from '@/schema-form/core/engine';

it('patches one object leaf and keeps the committed value on an equal write', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: Object.fromEntries(
        Array.from({ length: 3 }, (_, index) => [
          `value${index}`,
          { type: 'string', default: 'before' },
        ]),
      ),
    },
    validationMode: ValidationMode.None,
  });
  const previous = root.value;
  root.find('/value0')!.setValue('after');
  expect(root.value).toEqual({ ...previous, value0: 'after' });
  const committed = root.value;
  root.find('/value0')!.setValue('after');
  expect(root.value).toBe(committed);
});
