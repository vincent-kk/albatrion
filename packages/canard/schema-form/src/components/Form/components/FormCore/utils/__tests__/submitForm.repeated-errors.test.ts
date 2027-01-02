import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { ValidationMode } from '@/schema-form/core';

import { submitForm } from '../submitForm';

it('gives a submit the errors of the form, each of them once', async () => {
  const tooShort = () => ({
    dataPath: '/name',
    schemaPath: '#/$defs/name/minLength',
    keyword: 'minLength',
    details: { limit: 3 },
  });
  const root = nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties: { name: { type: 'string' } } },
    defaultValue: { name: 'x' },
    validator: {
      compile: () => () => [tooShort(), tooShort()],
      compileGuard: () => () => true,
    },
    validationMode: ValidationMode.OnRequest,
    deferMountValidation: true,
  });
  const onInvalid = vi.fn();
  await submitForm(root, undefined, undefined, onInvalid);
  expect(onInvalid).toHaveBeenCalledOnce();
  expect(onInvalid.mock.calls[0][0].details.errors).toEqual([tooShort()]);
  expect(root.globalErrors).toEqual([tooShort()]);
  expect(root.find('/name')!.errors).toEqual([tooShort()]);
});
