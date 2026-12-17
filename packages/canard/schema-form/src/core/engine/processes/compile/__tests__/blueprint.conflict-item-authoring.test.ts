import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { blueprint } from '../blueprint';

it('rejects the same ungated type conflict at a named field and an array position', () => {
  for (const { schema, schemaPath } of [
    {
      schema: {
        type: 'object',
        properties: { text: { type: 'string', allOf: [{ type: 'number' }] } },
      },
      schemaPath: '#/properties/text/allOf/0',
    },
    {
      schema: {
        type: 'array',
        prefixItems: [{ type: 'string' }],
        allOf: [{ items: { type: 'number' } }],
      },
      schemaPath: '#/allOf/0/items',
    },
  ]) {
    const refusal = expect.objectContaining({
      code: FormErrorCode.AllOfTypeRedefinition,
      details: expect.objectContaining({ schemaPath }),
    });
    expect(() => blueprint(schema), schemaPath).toThrow(refusal);
    expect(() => compileSchema(schema), schemaPath).toThrow(refusal);
  }
});
