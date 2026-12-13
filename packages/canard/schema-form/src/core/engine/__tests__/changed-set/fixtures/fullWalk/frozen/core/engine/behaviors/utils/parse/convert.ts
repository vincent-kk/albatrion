// Frozen for judge W from src/core/engine/behaviors/utils/parse/convert.ts at 544b08ba1.
import type { SchemaTypeName } from '@/schema-form/core/engine/blueprint';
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
      if (acceptsKind(types, 'string')) return String(value);
      if (acceptsKind(types, 'number') || acceptsKind(types, 'integer'))
        return Number(value);
      return value;
    case 'number':
      if (Number.isFinite(value) && acceptsKind(types, 'string'))
        return String(value);
      if (acceptsKind(types, 'boolean')) {
        if (value === 1) return true;
        if (value === 0) return false;
      }
      return value;
    case 'string':
      if (acceptsKind(types, 'boolean')) {
        if (value === 'true') return true;
        if (value === 'false') return false;
      }
      if (acceptsKind(types, 'number') || acceptsKind(types, 'integer'))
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
