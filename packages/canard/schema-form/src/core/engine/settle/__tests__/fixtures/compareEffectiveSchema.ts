import { expect } from 'vitest';

import type { Reading, Schema } from '../../../__tests__/step-reference/types';
import type { FieldReading } from '../../types/solvedState';

/** Keys compared separately or represented differently in each interpreter. */
const FACET_EXCLUSIONS = new Set([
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
 * Compare the published schema against the reference's selected metadata and type reading.
 * @param field - Published engine field at the live address
 * @param expected - Reference metadata for the same successful reading
 * @param reading - Reference projection carrying the resolved types and conflict
 * @param selectedEnum - Intersection of the published field's selected enum contributions
 */
export function compareEffectiveSchema(
  field: FieldReading,
  expected: Schema | boolean,
  reading: Reading,
  selectedEnum: readonly unknown[] | undefined,
): void {
  if (!field.effectiveSchema)
    throw Error('Expected a published effective schema');
  const { schema: actual, hasTypeConflict } = field.effectiveSchema;
  const path = field.context.dataPath;
  expect(hasTypeConflict, path + ' effective schema conflict').toBe(
    reading.hasTypeConflict === true,
  );
  if (typeof actual === 'boolean' || typeof expected === 'boolean') {
    expect(actual, path + ' effective schema').toEqual(expected);
    return;
  }
  const types = schemaTypes(actual);
  const expectedTypes =
    expected.type === 'virtual'
      ? ['virtual']
      : actual.nullable === true
        ? [
            ...reading.types.filter((type) => type !== 'null'),
            ...(reading.types.includes('null') ? ['null'] : []),
          ]
        : reading.types;
  expect(types, path + ' effective schema types').toEqual(expectedTypes);
  expect(
    schemaTypes(field.context.jsonSchema),
    path + ' effective schema types',
  ).toEqual(types);
  expect(facets(actual), path + ' effective schema facets').toEqual(
    facets(expected),
  );
  expect(actual.enum, path + ' effective schema facets (enum)').toEqual(
    selectedEnum,
  );
}

/**
 * Extract field-level facets, excluding structural and callback-only channels.
 * @param schema - Selected field metadata
 * @returns All comparable facet keys and values
 */
function facets(schema: Schema): Schema {
  return Object.fromEntries(
    Object.entries(schema).filter(
      ([key, value]) => value !== undefined && !FACET_EXCLUSIONS.has(key),
    ),
  );
}

/**
 * Normalize equivalent single-type and nullable encodings without changing their accepted kinds.
 * @param schema - Reported metadata including optional type keywords
 * @returns Ordered distinct types, or the original boolean schema
 */
function schemaTypes(schema: Schema | boolean): readonly unknown[] {
  if (typeof schema === 'boolean') return [schema];
  const types: readonly unknown[] = Array.isArray(schema.type)
    ? schema.type
    : schema.type === undefined
      ? []
      : [schema.type];
  return [
    ...new Set([...types, ...(schema.nullable === true ? ['null'] : [])]),
  ];
}
