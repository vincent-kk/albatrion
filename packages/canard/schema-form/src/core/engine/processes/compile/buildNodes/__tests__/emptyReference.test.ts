import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { blueprint } from '../../blueprint';

it('refuses an empty reference inside an embedded resource', () => {
  const schema = {
    definitions: {
      inner: {
        $id: 'inner.json',
        type: 'string',
        h: { $ref: '' },
      },
    },
    allOf: [{ $ref: '#/definitions/inner/h' }],
  };

  expect(() => blueprint(schema)).toThrow(
    expect.objectContaining({
      code: FormErrorCode.UnknownJsonSchema,
      message: expect.stringContaining('#/definitions/inner/h'),
      details: expect.objectContaining({ reference: '' }),
    }),
  );
});
