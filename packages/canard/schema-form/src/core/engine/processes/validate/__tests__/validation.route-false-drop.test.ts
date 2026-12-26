import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import {
  type RouteOracleDialect,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** What one shape shows under one validator configuration, compared with its truth. */
interface FalseDropResult {
  /** Truth issues the form does not show although their instance path names a node, sorted. */
  readonly hidden: readonly string[];
  /** Truth issues no node can show because their instance path names no node, sorted. */
  readonly unplaced: readonly string[];
}

/**
 * A shape whose requirement is that no truth issue is missing from the issues the form shows,
 * where a union, a reference or an embedded resource can make the routing hide one.
 */
interface FalseDropShape {
  /** Unique name stating what the shape is. */
  readonly name: string;
  /** Dialects whose validators run the shape; absent means every dialect. */
  readonly dialects?: readonly RouteOracleDialect[];
  /** Authored schema; a fresh object per call. */
  readonly schema: () => BlueprintSchema;
  /** Load value of the form. */
  readonly value: unknown;
  /** Authored schema with every unselected branch removed by hand, for a shape the oracle refuses. */
  readonly truth?: () => BlueprintSchema;
  /** Truth issues whose instance path names no node, which no branch decision can show, sorted. */
  readonly unplaced?: readonly string[];
}

/** Branch 0 of a host union: `kind` `x`, `value` of at least 3 characters. */
const branchX = () => ({
  properties: {
    kind: { type: 'string', const: 'x' },
    value: { type: 'string', minLength: 3 },
  },
});

/** Branch 1 of a host union: `kind` `y`, `value` starting with `y`. */
const branchY = () => ({
  properties: {
    kind: { type: 'string', const: 'y' },
    value: { type: 'string', pattern: '^y' },
  },
});

/**
 * Object schema discriminated by `kind` with the given branches.
 * @param branches - The union's branches, in order.
 * @returns A fresh union host schema.
 */
const host = (branches: readonly object[]) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, value: { type: 'string' } },
  oneOf: branches,
});

/** Branch 0 of a second union: `mode` `m`, `b` of at least 3 characters. */
const modeM = () => ({
  properties: { mode: { const: 'm' }, b: { minLength: 3 } },
});

/** Branch 1 of a second union: `mode` `n`, `b` starting with `n`. */
const modeN = () => ({
  properties: { mode: { const: 'n' }, b: { pattern: '^n' } },
});

/** `q` is required by the other inner branch, which the form commits too; no node holds `q`. */
const Q_REQUIRED = '/q required {"missingProperty":"q"}';

/**
 * Root union whose second branch, like property `a`, applies a `false` definition named like a
 * child keyword; the AJV 6 plugin reads that name as a keyword and moves the issue to the root.
 * @param name - The definition's name: `properties` or `items`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const falseDefinitionHost = (name: string, isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    a: { type: 'string', allOf: [{ $ref: `#/$defs/${name}` }] },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [
          {
            properties: { kind: { const: 'y' } },
            allOf: [{ $ref: `#/$defs/${name}` }],
          },
        ]
      : []),
  ],
  $defs: { [name]: false },
});

/**
 * Root union beside `a`, which applies a definition through a dynamic reference only; `b`
 * applies the same definition through `$ref`, and the second branch applies it at `a` too.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const dynamicReferenceHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    b: { type: 'string', $ref: '#/$defs/S' },
    a: { type: 'string', $dynamicRef: '#S' },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [{ properties: { kind: { const: 'y' }, a: { $ref: '#/$defs/S' } } }]
      : []),
  ],
  $defs: { S: { $dynamicAnchor: 'S', type: 'string', minLength: 3 } },
});

/**
 * Root union beside `a`, which applies the anchored property `b` through a dynamic reference
 * only; the second branch applies `b` at `a` through `$ref`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const inlineDynamicAnchorHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    b: { $dynamicAnchor: 'S', type: 'string', minLength: 3 },
    a: { type: 'string', $dynamicRef: '#S' },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [{ properties: { kind: { const: 'y' }, a: { $ref: '#/properties/b' } } }]
      : []),
  ],
});

/**
 * Root union beside `a`, which applies through `$ref` an object kept at `holder`; that object
 * applies a definition through a dynamic reference only, which `b` applies through `$ref` and
 * the second branch applies at `a` too.
 * @param holder - Members of the root that hold the referenced object `A` and any object it refers to.
 * @param target - The reference `a` holds, into `holder`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const referencedDynamicReferenceHost = (
  holder: Readonly<Record<string, object>>,
  target: string,
  isBranchKept: boolean,
) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    b: { type: 'string', $ref: '#/$defs/S' },
    a: { type: 'string', $ref: target },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [{ properties: { kind: { const: 'y' }, a: { $ref: '#/$defs/S' } } }]
      : []),
  ],
  $defs: { S: { $dynamicAnchor: 'S', type: 'string', minLength: 3 } },
  ...holder,
});

/**
 * Root union beside the object `a`, which applies through `$ref` an object under a key that is
 * not a keyword; that object applies the definition `S` to every property of `a` under
 * `additionalProperties`, and the second branch applies `S` at `a/k` through `$ref`.
 * @param isBranchKept - Whether the second branch is present; without it the schema is the hand truth.
 * @returns A fresh schema.
 */
const untrackedInsideReferencedObjectHost = (isBranchKept: boolean) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: {
    kind: { type: 'string' },
    a: {
      type: 'object',
      properties: { k: { type: 'string' } },
      $ref: '#/x-defs/A',
    },
  },
  oneOf: [
    { properties: { kind: { const: 'x' } } },
    ...(isBranchKept
      ? [
          {
            properties: {
              kind: { const: 'y' },
              a: { properties: { k: { $ref: '#/$defs/S' } } },
            },
          },
        ]
      : []),
  ],
  $defs: { S: { type: 'string', minLength: 3 } },
  'x-defs': { A: { additionalProperties: { $ref: '#/$defs/S' } } },
});

/** Shapes outside the matrix where a union, a reference or an embedded resource can make the rule hide a truth issue. */
const shapes: readonly FalseDropShape[] = [
  {
    name: 'property applying a definition through a dynamic reference that the unselected branch applies through $ref',
    dialects: ['2020-12'],
    schema: () => dynamicReferenceHost(true),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () => dynamicReferenceHost(false),
  },
  {
    name: 'property applying an anchored property through a dynamic reference that the unselected branch applies through $ref',
    dialects: ['2020-12'],
    schema: () => inlineDynamicAnchorHost(true),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () => inlineDynamicAnchorHost(false),
  },
  {
    name: 'property referencing a definitions entry that applies a definition through a dynamic reference that the unselected branch applies through $ref',
    dialects: ['2020-12'],
    schema: () =>
      referencedDynamicReferenceHost(
        { definitions: { A: { $dynamicRef: '#S' } } },
        '#/definitions/A',
        true,
      ),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () =>
      referencedDynamicReferenceHost(
        { definitions: { A: { $dynamicRef: '#S' } } },
        '#/definitions/A',
        false,
      ),
  },
  {
    name: 'property referencing an object under a key that is not a keyword that applies a definition through a dynamic reference that the unselected branch applies through $ref',
    dialects: ['2020-12'],
    schema: () =>
      referencedDynamicReferenceHost(
        { 'x-defs': { A: { $dynamicRef: '#S' } } },
        '#/x-defs/A',
        true,
      ),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () =>
      referencedDynamicReferenceHost(
        { 'x-defs': { A: { $dynamicRef: '#S' } } },
        '#/x-defs/A',
        false,
      ),
  },
  {
    name: 'property referencing an object under a key that is not a keyword whose reference leads to a second one that applies a definition through a dynamic reference',
    dialects: ['2020-12'],
    schema: () =>
      referencedDynamicReferenceHost(
        { 'x-defs': { A: { $ref: '#/x-defs/B' }, B: { $dynamicRef: '#S' } } },
        '#/x-defs/A',
        true,
      ),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () =>
      referencedDynamicReferenceHost(
        { 'x-defs': { A: { $ref: '#/x-defs/B' }, B: { $dynamicRef: '#S' } } },
        '#/x-defs/A',
        false,
      ),
  },
  {
    name: 'property referencing an example value that applies a definition through a dynamic reference that the unselected branch applies through $ref',
    dialects: ['2020-12'],
    schema: () =>
      referencedDynamicReferenceHost(
        { examples: [{ $dynamicRef: '#S' }] },
        '#/examples/0',
        true,
      ),
    value: { kind: 'x', b: 'long', a: 'v' },
    truth: () =>
      referencedDynamicReferenceHost(
        { examples: [{ $dynamicRef: '#S' }] },
        '#/examples/0',
        false,
      ),
  },
  {
    name: 'property referencing an object under a key that is not a keyword that applies a definition under additionalProperties that the unselected branch applies through $ref',
    schema: () => untrackedInsideReferencedObjectHost(true),
    value: { kind: 'x', a: { k: 'v' } },
    truth: () => untrackedInsideReferencedObjectHost(false),
  },
  {
    name: 'property and unselected branch applying a false definition named properties',
    schema: () => falseDefinitionHost('properties', true),
    value: { kind: 'x', a: 'v' },
    truth: () => falseDefinitionHost('properties', false),
  },
  {
    name: 'property and unselected branch applying a false definition named items',
    schema: () => falseDefinitionHost('items', true),
    value: { kind: 'x', a: 'v' },
    truth: () => falseDefinitionHost('items', false),
  },
  {
    name: 'root union whose branch reference holds its own union and a reference',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        mode: { type: 'string' },
        b: { type: 'string' },
        tag: { type: 'string' },
      },
      oneOf: [
        {
          properties: { kind: { const: 'x' } },
          allOf: [{ $ref: '#/$defs/inner' }],
        },
        { properties: { kind: { const: 'y' }, b: { maxLength: 0 } } },
      ],
      $defs: {
        inner: {
          oneOf: [
            {
              properties: {
                mode: { const: 'm' },
                b: { minLength: 3 },
                tag: { $ref: '#/$defs/tag' },
              },
            },
            {
              properties: {
                mode: { const: 'n' },
                b: { pattern: '^n' },
                tag: { $ref: '#/$defs/tag' },
              },
            },
          ],
        },
        tag: { type: 'string' },
      },
    }),
    value: { kind: 'x', mode: 'n', b: 'zz', tag: 't' },
  },
  {
    name: 'root union whose branch reference holds its own union',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        mode: { type: 'string' },
        b: { type: 'string' },
      },
      oneOf: [
        {
          properties: { kind: { const: 'x' } },
          allOf: [{ $ref: '#/$defs/inner' }],
        },
        { properties: { kind: { const: 'y' }, b: { maxLength: 0 } } },
      ],
      $defs: { inner: { oneOf: [modeM(), modeN()] } },
    }),
    value: { kind: 'x', mode: 'n', b: 'zz' },
  },
  {
    name: 'root union whose branch reference holds a union of required members and a reference',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        need: { type: 'string' },
        mode: { type: 'string' },
      },
      oneOf: [
        {
          properties: { kind: { const: 'x' } },
          allOf: [{ $ref: '#/$defs/inner' }],
        },
        { properties: { kind: { const: 'y' } }, required: ['zzz'] },
      ],
      $defs: {
        inner: {
          oneOf: [
            { properties: { mode: { const: 'm' } }, required: ['q'] },
            { properties: { mode: { const: 'n' } }, required: ['need'] },
          ],
          allOf: [{ $ref: '#/$defs/any' }],
        },
        any: {},
      },
    }),
    value: { kind: 'x', mode: 'n' },
    unplaced: [Q_REQUIRED],
  },
  {
    name: 'property union beside a union at the same property from a root reference',
    schema: () => ({
      type: 'object',
      properties: {
        p: {
          ...host([branchX(), branchY()]),
          properties: {
            kind: { type: 'string' },
            value: { type: 'string' },
            mode: { type: 'string' },
            b: { type: 'string' },
          },
        },
      },
      allOf: [{ $ref: '#/$defs/T' }],
      $defs: { T: { properties: { p: { oneOf: [modeM(), modeN()] } } } },
    }),
    value: { p: { kind: 'x', value: 'abc', mode: 'n', b: 'zz' } },
  },
  {
    name: 'property union beside propertyNames through a reference whose target holds a union and a reference',
    schema: () => ({
      type: 'object',
      properties: {
        obj: {
          ...host([branchX(), branchY()]),
          propertyNames: { $ref: '#/$defs/names' },
        },
      },
      $defs: {
        names: {
          oneOf: [{ maxLength: 4 }, { pattern: '^k' }],
          allOf: [{ $ref: '#/$defs/any' }],
        },
        any: {},
      },
    }),
    value: { obj: { kind: 'x', value: 'abc' } },
    truth: () => ({
      type: 'object',
      properties: {
        obj: { ...host([branchX()]), propertyNames: { $ref: '#/$defs/names' } },
      },
      $defs: {
        names: {
          oneOf: [{ maxLength: 4 }, { pattern: '^k' }],
          allOf: [{ $ref: '#/$defs/any' }],
        },
        any: {},
      },
    }),
  },
  {
    name: 'property union beside propertyNames through a reference to a union',
    schema: () => ({
      type: 'object',
      properties: {
        obj: {
          ...host([branchX(), branchY()]),
          propertyNames: { $ref: '#/$defs/names' },
        },
      },
      $defs: { names: { oneOf: [{ maxLength: 4 }, { pattern: '^k' }] } },
    }),
    value: { obj: { kind: 'x', value: 'abc' } },
    truth: () => ({
      type: 'object',
      properties: {
        obj: { ...host([branchX()]), propertyNames: { $ref: '#/$defs/names' } },
      },
      $defs: { names: { oneOf: [{ maxLength: 4 }, { pattern: '^k' }] } },
    }),
  },
  {
    name: 'property union beside dependentSchemas through a reference whose target holds a union and a reference',
    dialects: ['2020-12'],
    schema: () => ({
      type: 'object',
      properties: {
        obj: {
          ...host([branchX(), branchY()]),
          properties: {
            kind: { type: 'string' },
            value: { type: 'string' },
            flag: { type: 'boolean' },
            b: { type: 'string' },
            mode: { type: 'string' },
          },
          dependentSchemas: { flag: { $ref: '#/$defs/dep' } },
        },
      },
      $defs: {
        dep: { oneOf: [modeM(), modeN()], allOf: [{ $ref: '#/$defs/any' }] },
        any: {},
      },
    }),
    value: { obj: { kind: 'x', value: 'abc', flag: true, mode: 'n', b: 'zz' } },
  },
  {
    name: 'root union branch referencing a property of a definition another branch applies',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        title: { type: 'string' },
        name: { type: 'string' },
      },
      oneOf: [
        {
          properties: {
            kind: { const: 'x' },
            title: { $ref: '#/$defs/User/properties/name' },
          },
        },
        {
          properties: { kind: { const: 'y' } },
          allOf: [{ $ref: '#/$defs/User' }],
        },
      ],
      $defs: {
        User: {
          type: 'object',
          properties: { name: { type: 'string', minLength: 3 } },
        },
      },
    }),
    value: { kind: 'x', title: 'ab' },
  },
  {
    name: 'root union branches referencing a nested definition and its equally named parent',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, v: { type: 'string' } },
      oneOf: [
        {
          properties: {
            kind: { const: 'x' },
            v: { $ref: '#/$defs/a/$defs/a' },
          },
        },
        { properties: { kind: { const: 'y' }, v: { $ref: '#/$defs/a' } } },
      ],
      $defs: {
        a: {
          type: 'string',
          maxLength: 10,
          $defs: { a: { type: 'string', minLength: 3 } },
        },
      },
    }),
    value: { kind: 'x', v: 'ab' },
  },
  {
    name: 'property referencing a property of a root union branch',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: {
        kind: { type: 'string' },
        value: { type: 'string' },
        p: { $ref: '#/oneOf/1/properties/value' },
      },
      oneOf: [
        { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
        {
          properties: {
            kind: { const: 'y' },
            value: { type: 'string', pattern: '^y' },
          },
        },
      ],
    }),
    value: { kind: 'x', value: 'abc', p: 'ab' },
  },
  {
    name: 'root union branches referencing an embedded resource definition and the equally named root definition',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, v: { type: 'string' } },
      oneOf: [
        { properties: { kind: { const: 'x' }, v: { $ref: '#/$defs/res' } } },
        { properties: { kind: { const: 'y' }, v: { $ref: '#/$defs/item' } } },
      ],
      $defs: {
        item: { type: 'string', maxLength: 1 },
        res: {
          $id: 'https://example.com/res',
          type: 'string',
          allOf: [{ $ref: '#/$defs/item' }],
          $defs: { item: { minLength: 3 } },
        },
      },
    }),
    value: { kind: 'x', v: 'ab' },
    truth: () => ({
      type: 'object',
      properties: { kind: { type: 'string' }, v: { type: 'string' } },
      oneOf: [
        { properties: { kind: { const: 'x' }, v: { $ref: '#/$defs/res' } } },
      ],
      $defs: {
        item: { type: 'string', maxLength: 1 },
        res: {
          $id: 'https://example.com/res',
          type: 'string',
          allOf: [{ $ref: '#/$defs/item' }],
          $defs: { item: { minLength: 3 } },
        },
      },
    }),
  },
  {
    name: 'two root unions, one reached through allOf and a reference',
    schema: () => ({
      type: 'object',
      properties: {
        kind: { type: 'string' },
        mode: { type: 'string' },
        a: { type: 'string' },
        b: { type: 'string' },
      },
      oneOf: [
        { properties: { kind: { const: 'x' }, a: { minLength: 3 } } },
        { properties: { kind: { const: 'y' }, a: { pattern: '^y' } } },
      ],
      allOf: [{ $ref: '#/$defs/u' }],
      $defs: { u: { oneOf: [modeM(), modeN()] } },
    }),
    value: { kind: 'x', mode: 'n', a: 'abc', b: 'zz' },
  },
  {
    name: 'required under then inside a branch at a property host',
    schema: () => ({
      type: 'object',
      properties: {
        u: {
          ...host([
            {
              properties: { kind: { const: 'x' } },
              if: { properties: { kind: { const: 'x' } } },
              then: { required: ['need'] },
            },
            { properties: { kind: { const: 'y' } }, required: ['need2'] },
          ]),
          properties: {
            kind: { type: 'string' },
            value: { type: 'string' },
            need: { type: 'string' },
            need2: { type: 'string' },
          },
        },
      },
    }),
    value: { u: { kind: 'x', value: 'a' } },
  },
  {
    name: 'property union beside an inline union under propertyNames',
    schema: () => ({
      type: 'object',
      properties: {
        obj: {
          ...host([branchX(), branchY()]),
          propertyNames: { oneOf: [{ maxLength: 4 }, { pattern: '^k' }] },
        },
      },
    }),
    value: { obj: { kind: 'x', value: 'abc' } },
    truth: () => ({
      type: 'object',
      properties: {
        obj: {
          ...host([branchX()]),
          propertyNames: { oneOf: [{ maxLength: 4 }, { pattern: '^k' }] },
        },
      },
    }),
  },
];

it.each(routeOracleValidators)(
  'shows every truth issue of every shape that a node can show under $name',
  async (config) => {
    const observed: Record<string, FalseDropResult> = {};
    const expected: Record<string, FalseDropResult> = {};
    for (const shape of shapes) {
      if (shape.dialects && !shape.dialects.includes(config.dialect)) continue;
      expected[shape.name] = { hidden: [], unplaced: shape.unplaced ?? [] };
      const observation = await observeRouting(
        shape.schema(),
        shape.value,
        config,
        undefined,
        shape.truth?.(),
      );
      const remaining = observation.shown.slice();
      const hidden: string[] = [];
      const unplaced: string[] = [];
      for (const key of observation.truth) {
        const index = remaining.indexOf(key);
        if (index >= 0) remaining.splice(index, 1);
        else if (observation.unplaced.includes(key)) unplaced.push(key);
        else hidden.push(key);
      }
      observed[shape.name] = { hidden, unplaced };
    }
    expect(observed).toStrictEqual(expected);
  },
);

it.each(routeOracleValidators)(
  'routes a definition issue through a reference holder inside a non-keyword target under $name',
  async (config) => {
    const branches = [
      {
        properties: { kind: { const: 'x' }, value: { pattern: '^x' } },
      },
      {
        properties: {
          kind: { const: 'y' },
          value: { $ref: '#/x-defs/target' },
        },
      },
    ];
    const definitions = {
      'x-defs': { target: { allOf: [{ $ref: '#/definitions/leaf' }] } },
      definitions: { leaf: { type: 'string', minLength: 5 } },
    };
    const schema = { ...host(branches), ...definitions };
    const hidden = await observeRouting(
      schema,
      { kind: 'x', value: 'a' },
      config,
      undefined,
      { ...host(branches.slice(0, 1)), ...definitions },
    );
    const shown = await observeRouting(
      schema,
      { kind: 'y', value: 'a' },
      config,
      undefined,
      { ...host(branches.slice(1)), ...definitions },
    );

    expect(
      hidden.written.filter((issue) =>
        issue.startsWith('["/value","minLength",'),
      ),
    ).toHaveLength(1);
    expect(hidden.truth.filter((issue) => issue.startsWith('/value '))).toEqual(
      ['/value pattern {"pattern":"^x"}'],
    );
    expect(hidden.shown.filter((issue) => issue.startsWith('/value '))).toEqual(
      ['/value pattern {"pattern":"^x"}'],
    );
    expect(shown.truth.filter((issue) => issue.startsWith('/value '))).toEqual([
      '/value minLength {"limit":5}',
    ]);
    expect(shown.shown.filter((issue) => issue.startsWith('/value '))).toEqual([
      '/value minLength {"limit":5}',
    ]);
  },
);
