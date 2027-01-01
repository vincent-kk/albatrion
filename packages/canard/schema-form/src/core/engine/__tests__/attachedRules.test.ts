import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';
import { ValidationMode } from '../foundations/types/state';

const open = (properties: object, allOf: object[], defaultValue: unknown) =>
  nodeFromJSONSchema({
    jsonSchema: { type: 'object', properties, allOf } as AuthoredSchema,
    defaultValue,
    validationMode: ValidationMode.None,
  });

/** A piece that calculates `target` from `source` and lets `source` write `receipt`. */
const RULES = {
  controls: { active: '/flag === true' },
  properties: {
    source: {
      type: 'string',
      controls: { inject: (value: unknown) => ({ '/receipt': value }) },
    },
    target: { type: 'string', controls: { derived: '/source' } },
  },
};
const text = { type: 'string' };

it.each([
  [
    'a value of its own, which the formula leaves',
    { target: 'manual' },
    'manual',
  ],
  ['no value, which the formula gives', {}, 'A'],
])('starts the rules of a piece on a field with %s', (_title, own, shown) => {
  const root = open(
    { flag: { type: 'boolean' }, source: text, target: text, receipt: text },
    [RULES],
    { flag: false, source: 'A', ...own },
  );
  root.find('/flag')!.setValue(true);
  expect(root.value).toEqual({
    flag: true,
    source: 'A',
    target: shown,
    receipt: 'A',
  });
  root.find('/source')!.setValue('B');
  expect(root.value).toEqual({
    flag: true,
    source: 'B',
    target: 'B',
    receipt: 'B',
  });
});
