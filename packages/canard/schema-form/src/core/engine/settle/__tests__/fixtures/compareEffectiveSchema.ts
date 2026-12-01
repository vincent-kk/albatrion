import { expect } from 'vitest';

import type { Schema } from '../../../__tests__/step-reference/types';

/** Structural metadata uses the interpreter's own template representation. */
const STRUCTURAL_KEYS = new Set([
  '$ref',
  '$defs',
  'definitions',
  'type',
  'nullable',
  'properties',
  'required',
  'items',
  'prefixItems',
  'additionalItems',
  'allOf',
  'oneOf',
  'anyOf',
  'if',
  'then',
  'else',
  'controls',
  'options',
  'default',
  'enum',
]);

/**
 * Compare effective schema types and independently reported facets.
 * Enum intersection needs a model assertion because the reference callback reports the last list.
 * @param actual - Engine schema carried by the published reading
 * @param expected - Independently selected reference metadata at the same address
 * @param path - Current address for assertion failures
 */
export function compareEffectiveSchema(
  actual: Schema | boolean,
  expected: Schema | boolean,
  path: string,
): void {
  expect(schemaTypes(actual), path + ' effective schema types').toEqual(
    schemaTypes(expected),
  );
  if (typeof actual === 'boolean' || typeof expected === 'boolean') return;
  for (const [key, value] of Object.entries(expected))
    if (!STRUCTURAL_KEYS.has(key))
      expect(actual[key], path + ' effective schema ' + key).toEqual(value);
}

/**
 * Normalize equivalent single-type and nullable encodings without changing their accepted kinds.
 * @param schema - Reported metadata including optional type keywords
 * @returns Ordered distinct types, or the original boolean schema
 */
function schemaTypes(schema: Schema | boolean): readonly unknown[] | boolean {
  if (typeof schema === 'boolean') return schema;
  const types: readonly unknown[] = Array.isArray(schema.type)
    ? schema.type
    : schema.type === undefined
      ? []
      : [schema.type];
  return [
    ...new Set([...types, ...(schema.nullable === true ? ['null'] : [])]),
  ];
}
