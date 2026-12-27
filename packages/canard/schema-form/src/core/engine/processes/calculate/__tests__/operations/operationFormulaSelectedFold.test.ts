import { expect, it } from 'vitest';

import { mountFieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { buildFieldNodeTree } from '../../../../../surface/utils/binding/buildFieldNodeTree';

it('discards the load when a formula reads the list whose item type it selects', () => {
  // Under text the row reads '1' and the formula turns to numbers; under numbers it reads 1 and turns back to text.
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        a: { type: 'boolean', controls: { derived: "../list/0 !== '1'" } },
        list: {
          type: 'array',
          allOf: [
            { controls: { active: '../a' }, items: { type: 'string' } },
            { controls: { active: '!../a' }, items: { type: 'number' } },
          ],
        },
      },
    },
    defaultValue: { list: ['1'] },
  });
  expect(() => mountFieldNode(root)).toThrow(
    expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
  );
  expect(root.outputValue).toBeUndefined();
});
