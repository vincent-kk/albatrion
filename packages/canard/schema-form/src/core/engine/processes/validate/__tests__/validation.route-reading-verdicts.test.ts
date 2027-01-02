import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import type { ValidationIssue } from '../types/issue';
import { isIssueShown } from './fixtures/isIssueShown';

/**
 * A root union discriminated by `kind`: branch `x` gives `value` a `minLength` and references
 * `b` at `v`; branch `y` gives `value` a `pattern` and references `a` at `v`.
 * @param extra - Root keywords added beside the union.
 * @param defs - Definitions added to or replacing `a` and `b`.
 * @returns A fresh authored schema.
 */
const union = (extra: object = {}, defs: object = {}): BlueprintSchema => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    value: { type: 'string' },
    v: { type: 'string' },
  },
  oneOf: [
    {
      properties: {
        kind: { const: 'x' },
        value: { minLength: 3 },
        v: { $ref: '#/$defs/b' },
      },
    },
    {
      properties: {
        kind: { const: 'y' },
        value: { pattern: '^y' },
        v: { $ref: '#/$defs/a' },
      },
    },
  ],
  $defs: { a: { minLength: 3 }, b: { maxLength: 9 }, ...defs },
  ...extra,
});

/** Branch `x` selected. */
const X = { kind: 'x', value: 'a', v: 'a' };

/** Branch `y` selected. */
const Y = { kind: 'y', value: 'a', v: 'a' };

/** Fails the `pattern` of branch `y` at `value`. */
const UNION_ISSUE: ValidationIssue = {
  dataPath: '/value',
  keyword: 'pattern',
  schemaPath: '#/oneOf/1/properties/value/pattern',
};

/** Fails `a` at `v`, written from `#` as a separately compiled reference writes it. */
const RESTARTED_ISSUE: ValidationIssue = {
  dataPath: '/v',
  keyword: 'minLength',
  schemaPath: '#/minLength',
};

/** Fails `a` at `v`, written after the reference string as an inlined reference writes it. */
const INLINED_ISSUE: ValidationIssue = {
  dataPath: '/v',
  keyword: 'minLength',
  schemaPath: '#/$defs/a/minLength',
};

/** A reference to `a` placed under each applicator the blueprint binds nothing for. */
const untracked = (keyword: string): object => {
  const target = { $ref: '#/$defs/a' };
  if (keyword === 'patternProperties')
    return { patternProperties: { '^z': target } };
  if (keyword === 'dependentSchemas' || keyword === 'dependencies')
    return { [keyword]: { kind: target } };
  return { [keyword]: target };
};

/** A second discriminated union whose branch `y` holds a `pattern`, as the root's does. */
const patternUnion = () => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' } },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    { properties: { kind: { const: 'y' } }, pattern: '^z' },
  ],
});

it.each([
  ['hides an issue off by a union step', union(), X, UNION_ISSUE, false],
  [
    'hides an issue of an unselected branch whose location names a property through a pointer-escaped key',
    {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, 'a/b': { type: 'string' } },
      oneOf: [
        { properties: { kind: { const: 'x' } } },
        { properties: { kind: { const: 'y' }, 'a/b': { minLength: 3 } } },
      ],
    },
    { kind: 'x', 'a/b': 'a' },
    {
      dataPath: '/a~1b',
      keyword: 'minLength',
      schemaPath: '#/oneOf/1/properties/a~1b/minLength',
    },
    false,
  ],
  [
    'keeps an issue of the selected branch',
    union(),
    X,
    {
      ...UNION_ISSUE,
      keyword: 'minLength',
      schemaPath: '#/oneOf/0/properties/value/minLength',
    },
    true,
  ],
  [
    'keeps an issue whose keyword is not the location end',
    union(),
    X,
    { ...UNION_ISSUE, keyword: 'minLength' },
    true,
  ],
  [
    'hides a restarted issue off by its base',
    union(),
    X,
    RESTARTED_ISSUE,
    false,
  ],
  ['hides an inlined issue off by its base', union(), X, INLINED_ISSUE, false],
  [
    'keeps a base issue of the selected branch',
    union(),
    Y,
    RESTARTED_ISSUE,
    true,
  ],
  [
    'keeps a union issue when no branch of the union is committed',
    union(),
    { ...X, kind: 'z' },
    UNION_ISSUE,
    true,
  ],
  [
    'keeps a union issue when a copy of its branch is committed',
    {
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        mode: { type: 'string' },
        need: { type: 'string' },
      },
      oneOf: [
        {
          properties: { kind: { const: 'x' } },
          allOf: [{ $ref: '#/$defs/u' }],
        },
        {
          properties: { kind: { const: 'y' } },
          allOf: [{ $ref: '#/$defs/u' }],
        },
      ],
      $defs: {
        u: {
          oneOf: [
            { properties: { mode: { const: 'm' } } },
            { properties: { mode: { const: 'n' } }, required: ['need'] },
          ],
        },
      },
    },
    { kind: 'x', mode: 'n' },
    {
      dataPath: '/need',
      keyword: 'required',
      schemaPath: '#/$defs/u/oneOf/1/required',
    },
    true,
  ],
  [
    'keeps a base issue when a copy of the base is committed',
    union({}, { b: { $ref: '#/$defs/a' } }),
    X,
    RESTARTED_ISSUE,
    true,
  ],
  [
    'keeps a base issue whose copy is uncommitted only because then was not taken',
    union(
      {
        if: { properties: { kind: { const: 'y' } } },
        then: { properties: { v: { $ref: '#/$defs/c' } } },
      },
      { c: { minLength: 3 } },
    ),
    X,
    { ...RESTARTED_ISSUE, schemaPath: '#/$defs/c/minLength' },
    true,
  ],
  [
    'keeps a base issue where the base is not bound',
    union(),
    X,
    { ...RESTARTED_ISSUE, dataPath: '/value' },
    true,
  ],
  [
    'keeps a union issue of an open object',
    union({ not: { $ref: '#' } }),
    X,
    UNION_ISSUE,
    true,
  ],
  [
    'keeps every issue when a reference cannot be resolved',
    union({ not: { $ref: 'https://example.com/elsewhere.json' } }),
    X,
    UNION_ISSUE,
    true,
  ],
  [
    'keeps a base issue of an object referenced from inside an open object',
    union(
      { not: { $ref: '#/$defs/c' } },
      { c: { allOf: [{ $ref: '#/$defs/a' }] } },
    ),
    X,
    RESTARTED_ISSUE,
    true,
  ],
  ...[
    'if',
    'not',
    'patternProperties',
    'additionalProperties',
    'contains',
    'propertyNames',
    'dependentSchemas',
    'dependencies',
    'unevaluatedProperties',
    'unevaluatedItems',
  ].map(
    (keyword) =>
      [
        `keeps a base issue of an object referenced under ${keyword}`,
        union(untracked(keyword)),
        X,
        RESTARTED_ISSUE,
        true,
      ] as const,
  ),
  [
    'hides an inlined issue through a chain without sibling keywords',
    union({}, { a: { $ref: '#/$defs/a2' }, a2: { minLength: 3 } }),
    X,
    INLINED_ISSUE,
    false,
  ],
  [
    'hides a restarted issue through a chain without sibling keywords',
    union({}, { a: { $ref: '#/$defs/a2' }, a2: { minLength: 3 } }),
    X,
    RESTARTED_ISSUE,
    false,
  ],
  [
    'hides an inlined issue through a chain with sibling keywords',
    union(
      {},
      { a: { $ref: '#/$defs/a2', maxLength: 9 }, a2: { minLength: 3 } },
    ),
    X,
    INLINED_ISSUE,
    false,
  ],
  [
    'hides a restarted issue through a chain with sibling keywords',
    union(
      {},
      { a: { $ref: '#/$defs/a2', maxLength: 9 }, a2: { minLength: 3 } },
    ),
    X,
    RESTARTED_ISSUE,
    false,
  ],
  [
    'keeps a chain issue of the selected branch',
    union(
      {},
      { a: { $ref: '#/$defs/a2', maxLength: 9 }, a2: { minLength: 3 } },
    ),
    Y,
    INLINED_ISSUE,
    true,
  ],
  [
    'hides a restarted issue that the root without a reference cannot have below the root node',
    {
      ...patternUnion(),
      properties: { kind: { type: 'string' }, p: { $ref: '#/$defs/T' } },
      $defs: { T: patternUnion() },
    },
    { kind: 'y', p: { kind: 'x' } },
    { dataPath: '/p', keyword: 'pattern', schemaPath: '#/oneOf/1/pattern' },
    false,
  ],
] as const)('%s', (_, schema, value, issue, shown) => {
  expect(isIssueShown(schema, value, issue)).toBe(shown);
});
