import {
  SCHEMA_TYPE_BOOLEAN,
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
  SCHEMA_TYPE_STRING,
} from '@/schema-form/constants/jsonSchemaTypes';

import {
  BOOLEAN_STRING_FALSE,
  BOOLEAN_STRING_TRUE,
} from '@/schema-form/core/engine/foundations/constants/booleanString';

import type { SchemaTypeName } from '../../types/schemaType';
import { parseNumber } from './utils/number/parseNumber';

/**
 * Apply the scalar conversion table after membership has been checked.
 * @param value - Source outside the selected kinds
 * @param types - Allowed JSON kinds in any order
 * @returns The converted scalar, or the source if the table admits no conversion
 */
export const convert = <Value>(
  value: Value,
  types: SchemaTypeName | readonly SchemaTypeName[],
): Value | string | number | boolean => {
  switch (typeof value) {
    case 'boolean':
      if (acceptsKind(types, SCHEMA_TYPE_STRING)) return String(value);
      if (acceptsKind(types, SCHEMA_TYPE_NUMBER) || acceptsKind(types, SCHEMA_TYPE_INTEGER))
        return Number(value);
      return value;
    case 'number':
      if (Number.isFinite(value) && acceptsKind(types, SCHEMA_TYPE_STRING))
        return String(value);
      if (acceptsKind(types, SCHEMA_TYPE_BOOLEAN)) {
        if (value === 1) return true;
        if (value === 0) return false;
      }
      return value;
    case 'string':
      if (acceptsKind(types, SCHEMA_TYPE_BOOLEAN)) {
        if (value === BOOLEAN_STRING_TRUE) return true;
        if (value === BOOLEAN_STRING_FALSE) return false;
      }
      if (acceptsKind(types, SCHEMA_TYPE_NUMBER) || acceptsKind(types, SCHEMA_TYPE_INTEGER))
        return parseNumber(value) ?? value;
      return value;
    default:
      return value;
  }
};

/**
 * Check one kind in the scalar or union restriction.
 * @param types - Current restriction without allocating a one-element list.
 * @param kind - Kind eligible for a conversion.
 * @returns Whether the restriction includes the kind.
 */
function acceptsKind(
  types: SchemaTypeName | readonly SchemaTypeName[],
  kind: SchemaTypeName,
): boolean {
  return typeof types === 'string' ? types === kind : types.includes(kind);
}
