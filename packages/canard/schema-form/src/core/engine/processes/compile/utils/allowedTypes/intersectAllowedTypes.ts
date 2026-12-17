import type { Optional } from '@aileron/declare';

import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { SchemaTypeName } from '../../../../structures/blueprint';

/**
 * Intersect accepted JSON types while retaining anchor order and integer subsets.
 * @param left - Earlier accepted set; undefined represents unconstrained top
 * @param right - Later accepted set; undefined represents unconstrained top
 * @returns Ordered intersection, with an empty list representing impossibility
 */
export const intersectAllowedTypes = (
  left: Optional<readonly SchemaTypeName[]>,
  right: Optional<readonly SchemaTypeName[]>,
): Optional<readonly SchemaTypeName[]> => {
  if (!left) return right;
  if (!right) return left;
  const result: SchemaTypeName[] = [];
  for (const type of left) {
    const matched = right.includes(type)
      ? type
      : type === SCHEMA_TYPE_NUMBER && right.includes(SCHEMA_TYPE_INTEGER)
        ? SCHEMA_TYPE_INTEGER
        : type === SCHEMA_TYPE_INTEGER && right.includes(SCHEMA_TYPE_NUMBER)
          ? SCHEMA_TYPE_INTEGER
          : undefined;
    if (matched && !result.includes(matched)) result.push(matched);
  }
  return result;
};
