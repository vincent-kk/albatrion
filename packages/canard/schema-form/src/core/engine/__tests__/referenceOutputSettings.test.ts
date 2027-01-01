import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../foundations/types/jsonSchema';

/** Both positions share a target, with the reference key on opposite sides of the option. */
function output(
  base: object,
  options: object,
  value: unknown,
): unknown {
  const $ref = '#/$defs/base';
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      $defs: { base },
      properties: {
        field: { $ref, options },
        rows: { type: 'array', items: { options, $ref } },
      },
    } as AuthoredSchema,
    defaultValue: { field: value, rows: [value] } as never,
  }) as FieldNode;
  return root.outputValue;
}

it('keeps empty property and item values when the reference overrides omission', () => {
  const base = { type: 'string', options: { omitEmpty: true } };
  expect(output(base, { omitEmpty: false }, '')).toStrictEqual({
    field: '',
    rows: [''],
  });
});

it('trims only when the winning array option requests it', () => {
  const base = {
    type: 'array',
    items: { type: 'string' },
    options: { omitTrailingEmpty: false },
  };
  expect(output(base, { omitTrailingEmpty: true }, ['a', ''])).toStrictEqual({
    field: ['a'],
    rows: [['a']],
  });
});

it('inherits each output setting independently through undefined', () => {
  const base = {
    type: 'array',
    items: { type: 'string' },
    options: { omitEmpty: false, omitTrailingEmpty: true },
  };
  expect(output(base, { omitEmpty: undefined, omitTrailingEmpty: undefined }, [''])).toStrictEqual({
    field: [],
    rows: [[]],
  });
});
