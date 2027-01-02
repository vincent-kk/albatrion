import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import { isIssueShown } from './fixtures/isIssueShown';

/**
 * A root union whose branch `y` and property `a` both apply a `false` definition named `properties`.
 * @returns A fresh authored schema.
 */
const falseDefinitionUnion = (): BlueprintSchema => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    a: { type: 'string', allOf: [{ $ref: '#/$defs/properties' }] },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    {
      properties: { kind: { const: 'y' } },
      allOf: [{ $ref: '#/$defs/properties' }],
    },
  ],
  $defs: { properties: false },
});

/**
 * A root union over `kind` and `a` whose branch `y` holds the given `false` keywords.
 * @param rejecting - Keywords added to branch `y`.
 * @returns A fresh authored schema.
 */
const rejectingUnion = (rejecting: object): BlueprintSchema => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, a: { type: 'string' } },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    { properties: { kind: { const: 'y' } }, ...rejecting },
  ],
});

/** Branch `x` selected, `a` present. */
const X = { kind: 'x', a: 'v' };

it.each([
  [
    'keeps a false schema issue with a rejected key when one of its two instance locations is not off',
    falseDefinitionUnion(),
    X,
    {
      dataPath: '',
      keyword: 'false schema',
      rejectedKey: 'a',
      schemaPath: '#/$defs/properties/false schema',
    },
    true,
  ],
  [
    'hides a false schema issue moved to its parent from an unselected branch',
    rejectingUnion({ properties: { kind: { const: 'y' }, a: false } }),
    X,
    {
      dataPath: '',
      keyword: 'false schema',
      rejectedKey: 'a',
      schemaPath: '#/oneOf/1/properties/a/false schema',
    },
    false,
  ],
  [
    'hides a false schema issue with a rejected key that was not moved, under an unselected branch',
    rejectingUnion({ propertyNames: false }),
    X,
    {
      dataPath: '',
      keyword: 'false schema',
      rejectedKey: 'a',
      schemaPath: '#/oneOf/1/propertyNames/false schema',
    },
    false,
  ],
] as const)('%s', (_, schema, value, issue, shown) => {
  expect(isIssueShown(schema, value, issue)).toBe(shown);
});
