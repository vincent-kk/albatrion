import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { JSONSchema } from '@/schema-form/types';

import { OutsideReferenceError } from '../step-reference/OutsideReferenceError';
import { step } from '../step-reference/step';

it('classifies the same authored unsetValue load as outside-the-reference', () => {
  const schema = {
    type: 'object',
    properties: {
      clear: { type: 'boolean' },
      target: { type: 'string', controls: { unsetValue: '../clear' } },
    },
  } satisfies JSONSchema;
  const value = { clear: true, target: 'held' };
  const engine = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: value,
  });

  expect(engine.outputValue).toStrictEqual({ clear: true });
  expect(() => step(schema, undefined, { kind: 'load', value })).toThrow(
    new OutsideReferenceError('unsetValue'),
  );
});
