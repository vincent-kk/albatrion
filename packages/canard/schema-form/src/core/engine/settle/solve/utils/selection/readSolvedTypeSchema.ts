import { isArray } from '@winglet/common-utils/filter';

import type { EffectiveSchema, SchemaTypeName } from '../../../../blueprint';
import { sameValue } from '../../../../utils/compute/sameValue';
import type { BoundDeclaration } from '../../types/boundDeclaration';

/**
 * Apply the address's solved type and nullability to the selected schema facets.
 * @param merged - Immutable schema facets and the selected type conflict
 * @param types - Types used to interpret the source and decide its child layout
 * @param selected - Selected declarations whose equivalent type spelling may be preserved
 * @param usesStaticKinds - Whether no selected declaration supplies a kind
 * @returns The solved schema shared by record publication and callbacks
 */
export function readSolvedTypeSchema(
  merged: EffectiveSchema,
  types: readonly SchemaTypeName[],
  selected: readonly BoundDeclaration[],
  usesStaticKinds = false,
): EffectiveSchema {
  const { schema } = merged;
  if (typeof schema === 'boolean' || schema.type === 'virtual') return merged;
  const nonNull = types.filter((type) => type !== 'null');
  const nullable = types.includes('null');
  const inlineNull =
    nullable &&
    !merged.hasTypeConflict &&
    selected.some(
      ({ schema }) =>
        typeof schema !== 'boolean' &&
        isArray(schema.type) &&
        schema.type.includes('null'),
    );
  if (inlineNull) {
    if (schema.nullable === undefined && sameValue(schema.type, types))
      return merged;
    const { nullable: _nullable, ...facets } = schema;
    return {
      ...merged,
      schema: Object.freeze({ ...facets, type: Object.freeze([...types]) }),
    };
  }
  const sameType = isArray(schema.type)
    ? sameValue(schema.type, nonNull)
    : nonNull.length === 0
      ? schema.type === 'null'
      : nonNull.length === 1 && schema.type === nonNull[0];
  const sameNullable =
    nullable === (schema.nullable === true || schema.type === 'null');
  if (
    sameType &&
    sameNullable &&
    (!usesStaticKinds || nullable || schema.nullable === undefined)
  )
    return merged;
  const { nullable: _nullable, ...facets } = schema;
  const type = sameType
    ? schema.type
    : nonNull.length === 0
      ? 'null'
      : nonNull.length === 1
        ? nonNull[0]
        : Object.freeze(nonNull);
  return {
    ...merged,
    schema: Object.freeze({
      ...facets,
      type,
      ...(nullable && type !== 'null' && { nullable: true }),
    }),
  };
}
