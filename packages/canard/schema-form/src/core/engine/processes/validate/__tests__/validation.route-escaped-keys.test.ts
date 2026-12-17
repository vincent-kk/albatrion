import { expect, it } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';

import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** Property names a validator writes escaped in `schemaPath`: percent-encoded, pointer-escaped or both. */
const KEYS = ['이름', 'x y', 'a/b', 't~1', '50%'];

/**
 * Object discriminated by `kind` whose branches constrain the property `key` differently:
 * branch `x` with `minLength`, branch `y` with `pattern`.
 * @param key - The constrained property's name.
 * @returns A fresh union host schema.
 */
const host = (key: string) => ({
  type: 'object',
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, [key]: { type: 'string' } },
  oneOf: [
    { properties: { kind: { const: 'x' }, [key]: { minLength: 3 } } },
    { properties: { kind: { const: 'y' }, [key]: { pattern: '^y' } } },
  ],
});

/**
 * A pointer segment for a name, pointer-escaped and percent-encoded as a URI fragment.
 * @param name - Authored name.
 * @returns The segment as it is written in a `$ref`.
 */
const toReferenceSegment = (name: string) =>
  encodeURIComponent(name.replace(/~/g, '~0').replace(/\//g, '~1'));

/** Shapes per key: the union at the root, and the union reached through a reference whose pointer names the key. */
const shapes = KEYS.flatMap((key) => [
  {
    name: `root union constraining the property ${key}`,
    schema: (): BlueprintSchema => host(key),
    value: { kind: 'x', [key]: 'a' },
  },
  {
    name: `union reached through a reference to the definition ${key}`,
    schema: (): BlueprintSchema => ({
      type: 'object',
      properties: { p: { $ref: `#/$defs/${toReferenceSegment(key)}` } },
      $defs: { [key]: host(key) },
    }),
    value: { p: { kind: 'x', [key]: 'a' } },
  },
]);

it.each(routeOracleValidators)(
  'hides the unselected branch issue and shows the selected one for every escaped key under $name',
  async (config) => {
    const observed: Record<string, string> = {};
    const expected: Record<string, string> = {};
    for (const shape of shapes) {
      expected[shape.name] = 'agrees';
      observed[shape.name] = (
        await observeRouting(shape.schema(), shape.value, config)
      ).routing;
    }
    expect(observed).toStrictEqual(expected);
  },
);
