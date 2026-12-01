import { isArray } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../blueprint';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { ProjectedField } from '../../types/projectedField';

/**
 * Serialize the type facts of a completed reading alongside the selected template's hints.
 * @param merged - Effective schema calculated from the field's selected declarations
 * @param field - Solved intersection, including separate null acceptance and conflict
 * @returns Existing schema when it already describes the reading, or a frozen updated schema
 */
export function readPublishedTypeSchema(
  merged: EffectiveSchema,
  {
    types,
    hasCombinedTypes,
    hasTypeConflict,
    template,
  }: Pick<
    ProjectedField,
    'types' | 'hasCombinedTypes' | 'hasTypeConflict' | 'template'
  >,
): EffectiveSchema {
  const { schema } = merged;
  if (hasTypeConflict) {
    if (typeof schema === 'boolean') return { ...merged, hasTypeConflict };
    const { schemaType, isNullable } = template;
    if (
      merged.hasTypeConflict &&
      schema.type === schemaType &&
      schema.nullable === (isNullable ? true : undefined)
    )
      return merged;
    const { nullable: _nullable, ...staticSchema } = schema;
    return {
      hasTypeConflict,
      schema: Object.freeze({
        ...staticSchema,
        type: schemaType,
        ...(isNullable && { nullable: true }),
      }),
    };
  }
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
