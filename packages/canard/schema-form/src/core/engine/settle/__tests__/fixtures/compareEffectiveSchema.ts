import { expect } from 'vitest';

import type { Reading, Schema } from '../../../__tests__/step-reference/types';
import type { FieldReading } from '../../types/solvedState';

/** Keys compared separately or represented differently in each interpreter. */
const FACET_EXCLUSIONS = new Set([
  // Each interpreter resolves document-local resources independently.
  '$ref',
  '$defs',
  'definitions',
  // Schema encoding and the solved kinds have their own observations.
  'type',
  'nullable',
  // The live tree and output observe the selected property and item layout.
  'properties',
  'required',
  'items',
  'prefixItems',
  'additionalItems',
  // The selected facets and fields observe the outcome of branch selection.
  'allOf',
  'oneOf',
  'anyOf',
  'if',
  'then',
  'else',
  // Settings and default marks observe authored controls and options independently.
  'controls',
  'options',
  'default',
]);

/**
 * Compare the published schema against the reference's selected metadata and type reading.
 * @param field - Published engine field at the live address
 * @param expected - Reference metadata for the same successful reading
 * @param reading - Reference projection carrying the resolved types and conflict
 */
export function compareEffectiveSchema(
  field: FieldReading,
  expected: Schema | boolean,
  reading: Reading,
): void {
  if (!field.effectiveSchema)
    throw Error('Expected a published effective schema');
  const { schema: actual, hasTypeConflict } = field.effectiveSchema;
  const path = field.context.dataPath;
  expect(hasTypeConflict, path + ' effective schema conflict').toBe(
    reading.hasTypeConflict === true,
  );
  if (typeof actual === 'boolean' || typeof expected === 'boolean') {
    expect(actual, path + ' effective schema').toStrictEqual(expected);
    return;
  }
  const types = schemaTypes(actual);
  const expectedTypes =
    reading.nodeType === 'virtual' ? ['virtual'] : field.types;
  expect(types, path + ' effective schema types').toStrictEqual(expectedTypes);
  expect(
    schemaTypes(field.context.jsonSchema),
    path + ' effective schema types',
  ).toStrictEqual(types);
  expect(facets(actual), path + ' effective schema facets').toStrictEqual(
    facets(expected),
  );
}

/**
 * Extract field-level facets, excluding structural and callback-only channels.
 * @param schema - Selected field metadata
 * @returns All comparable facet keys and values
 */
function facets(schema: Schema): Schema {
  return Object.fromEntries(
    Object.entries(schema).filter(([key]) => !FACET_EXCLUSIONS.has(key)),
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
