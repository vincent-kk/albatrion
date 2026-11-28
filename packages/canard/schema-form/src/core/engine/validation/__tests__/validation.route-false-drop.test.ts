import { expect, it } from 'vitest';

import type { BlueprintSchema } from '@/schema-form/core/engine/blueprint';

import {
  type RoutingClass,
  observeRouting,
} from './fixtures/routeOracle/observeRouting';
import {
  type RouteOracleDialect,
  routeOracleValidators,
} from './fixtures/routeOracle/routeOracleValidators';

/** Today's result of one shape under one validator configuration. */
interface PinnedResult {
  /** Class of the cell, as the matrix records it. */
  readonly routing: RoutingClass;
  /** Truth issues the form does not show, sorted; empty unless `routing` is `false drop`. */
  readonly missing: readonly string[];
}

/**
 * A shape whose requirement is that no truth issue is missing from the issues the form shows.
 * `open`: the routing rule does not decide it yet; every configuration must give its `pinned`
 * result exactly, so a rule change that moves a result edits its entry and cannot pass silently.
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
  /** Marks the shape as undecided by the rule. */
  readonly state: 'open';
  /** Today's result per configuration name. */
  readonly pinned: Readonly<Record<string, PinnedResult>>;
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

/** The form shows exactly the truth issues. */
const AGREES: PinnedResult = { routing: 'agrees', missing: [] };

/** The form shows every truth issue and one more. */
const KEEPS: PinnedResult = { routing: 'false keep', missing: [] };

/**
 * Result that hides truth issues of the form's selection.
 * @param missing - The hidden truth issue keys, sorted.
 * @returns A `false drop` result.
 */
const drop = (...missing: readonly string[]): PinnedResult => ({
  routing: 'false drop',
  missing,
});

/**
 * One result under the shipped plugins, which inline references whose target holds no `$ref`,
 * and another under the same plugins with `inlineRefs: false`.
 * @param inlined - Result of each shipped plugin configuration.
 * @param separate - Result of each `-separate` configuration.
 * @returns Results by configuration name.
 */
const pinInlinedSeparate = (inlined: PinnedResult, separate: PinnedResult) =>
  Object.fromEntries(
    routeOracleValidators.map((config) => [
      config.name,
      config.name.endsWith('-separate') ? separate : inlined,
    ]),
  );

/**
 * One result under every configuration.
 * @param result - Result of each configuration.
 * @returns Results by configuration name.
 */
const pinEvery = (result: PinnedResult) => pinInlinedSeparate(result, result);

/** `/b` fails the `pattern` of the selected inner branch. */
const B_PATTERN_N = '/b pattern {"pattern":"^n"}';
/** `need` is required by the selected inner branch. */
const NEED_REQUIRED = '/need required {"missingProperty":"need"}';
/** `q` is required by the other inner branch and is a truth issue of this shape. */
const Q_REQUIRED = '/q required {"missingProperty":"q"}';
/** The key `value` fails the second `propertyNames` branch. */
const OBJ_PATTERN_K = '/obj pattern {"pattern":"^k"}';
/** `/v` fails the definition the selected branch references. */
const V_MIN_LENGTH_3 = '/v minLength {"limit":3}';

/** Shapes outside the matrix where a union, a reference or an embedded resource can make the rule hide a truth issue. */
const shapes: readonly FalseDropShape[] = [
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
    state: 'open',
    pinned: pinEvery(drop(B_PATTERN_N)),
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
    state: 'open',
    pinned: pinInlinedSeparate(AGREES, drop(B_PATTERN_N)),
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
    state: 'open',
    pinned: pinEvery(drop(NEED_REQUIRED, Q_REQUIRED)),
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
    state: 'open',
    pinned: pinInlinedSeparate(AGREES, drop('/p/b pattern {"pattern":"^n"}')),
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
    state: 'open',
    pinned: pinEvery(drop(OBJ_PATTERN_K)),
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
    state: 'open',
    pinned: pinEvery(drop(OBJ_PATTERN_K)),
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
    state: 'open',
    pinned: {
      'ajv8-2020': drop('/obj/b pattern {"pattern":"^n"}'),
      'ajv8-2020-separate': drop('/obj/b pattern {"pattern":"^n"}'),
    },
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
    state: 'open',
    pinned: pinInlinedSeparate(drop('/title minLength {"limit":3}'), AGREES),
  },
  {
    name: 'root union branches referencing a nested definition and its equally named parent',
    schema: () => ({
      type: 'object',
      controls: { discriminator: 'kind' },
      properties: { kind: { type: 'string' }, v: { type: 'string' } },
      oneOf: [
        {
          properties: { kind: { const: 'x' }, v: { $ref: '#/$defs/a/$defs/a' } },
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
    state: 'open',
    pinned: pinInlinedSeparate(drop(V_MIN_LENGTH_3), AGREES),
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
    state: 'open',
    pinned: pinInlinedSeparate(drop('/p pattern {"pattern":"^y"}'), AGREES),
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
    state: 'open',
    pinned: pinInlinedSeparate(drop(V_MIN_LENGTH_3), KEEPS),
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
    state: 'open',
    pinned: pinEvery(AGREES),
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
    state: 'open',
    pinned: pinEvery(AGREES),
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
    state: 'open',
    pinned: pinEvery(AGREES),
  },
];

it.each(routeOracleValidators)(
  'gives every open shape its pinned result under $name',
  async (config) => {
    const observed: Record<string, PinnedResult | undefined> = {};
    const expected: Record<string, PinnedResult | undefined> = {};
    for (const shape of shapes) {
      expected[shape.name] = shape.pinned[config.name];
      if (shape.dialects && !shape.dialects.includes(config.dialect)) {
        observed[shape.name] = undefined;
        continue;
      }
      const observation = await observeRouting(
        shape.schema(),
        shape.value,
        config,
        undefined,
        shape.truth?.(),
      );
      const remaining = observation.shown.slice();
      const missing: string[] = [];
      for (const key of observation.truth) {
        const index = remaining.indexOf(key);
        if (index < 0) missing.push(key);
        else remaining.splice(index, 1);
      }
      observed[shape.name] = { routing: observation.routing, missing };
    }
    expect(observed).toStrictEqual(expected);
  },
);
