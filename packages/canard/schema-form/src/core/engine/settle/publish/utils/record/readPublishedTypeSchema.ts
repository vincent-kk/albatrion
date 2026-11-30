import { isArray } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../blueprint';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { FieldReading } from '../../../types/solvedState';

/**
 * Serialize the type facts of a completed reading alongside the selected template's hints.
 * @param merged - Effective schema of the record's template
 * @param field - Solved intersection, including separate null acceptance and conflict
 * @returns Existing schema when it already describes the reading, or a frozen updated schema
 */
export function readPublishedTypeSchema(
  merged: EffectiveSchema,
  { types, hasCombinedTypes, hasTypeConflict }: FieldReading,
): EffectiveSchema {
  if (hasTypeConflict)
    return merged.hasTypeConflict ? merged : { ...merged, hasTypeConflict };
  const { schema } = merged;
  if (!hasCombinedTypes || typeof schema === 'boolean') return merged;

  const nonNull = types.filter((type) => type !== 'null');
  const nullable = types.includes('null');
  const sameType = isArray(schema.type)
    ? sameValue(schema.type, nonNull)
    : nonNull.length === 0
      ? schema.type === 'null'
      : nonNull.length === 1 && schema.type === nonNull[0];
  const sameNullable =
    nullable === (schema.nullable === true || schema.type === 'null');
  if (sameType && sameNullable) return merged;
  return {
    ...merged,
    schema: Object.freeze({
      ...schema,
      type: sameType
        ? schema.type
        : nonNull.length === 0
          ? 'null'
          : Object.freeze(nonNull),
      ...(!sameNullable && { nullable }),
    }),
  };
}
