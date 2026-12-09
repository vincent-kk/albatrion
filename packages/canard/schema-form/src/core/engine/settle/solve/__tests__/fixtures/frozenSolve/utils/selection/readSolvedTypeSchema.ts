// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isArray } from '@winglet/common-utils/filter';

import type {
  BlueprintNode,
  EffectiveSchema,
  SchemaTypeName,
} from '../../../../../../../blueprint/index';
import { getHostDerived } from '../../../../../../../utils/cache/derivedRecords';
import { sameValue } from '../../../../../../../utils/compute/sameValue';
import type { BoundDeclaration } from '../../../../../types/boundDeclaration';

/** Reserializations of a node's merged schemas, keyed by the ordered types and encoding. */
type SolvedTypeSchemas = WeakMap<EffectiveSchema, Map<string, EffectiveSchema>>;

/**
 * Apply the address's solved type and nullability to the selected schema facets.
 * @param node - Blueprint node that owns the merged result and its type variants
 * @param merged - Immutable schema facets and the selected type conflict
 * @param types - Types used to interpret the source and decide its child layout
 * @param selected - Selected declarations whose equivalent type spelling may be preserved
 * @param usesStaticKinds - Whether no selected declaration supplies a kind
 * @returns The solved schema shared by record publication and callbacks
 */
export function readSolvedTypeSchema(
  node: BlueprintNode,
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
  const sameType = isArray(schema.type)
    ? sameValue(schema.type, nonNull)
    : nonNull.length === 0
      ? schema.type === 'null'
      : nonNull.length === 1 && schema.type === nonNull[0];
  const sameNullable =
    nullable === (schema.nullable === true || schema.type === 'null');
  if (
    inlineNull
      ? schema.nullable === undefined && sameValue(schema.type, types)
      : sameType &&
        sameNullable &&
        (!usesStaticKinds || nullable || schema.nullable === undefined)
  )
    return merged;
  const record = getHostDerived<'solvedTypeSchemas', SolvedTypeSchemas>(node);
  const schemas = (record.solvedTypeSchemas ??= new WeakMap());
  let variants = schemas.get(merged);
  if (!variants) {
    variants = new Map();
    schemas.set(merged, variants);
  }
  const key = (inlineNull ? 'inline:' : 'split:') + types.join(',');
  const cached = variants.get(key);
  if (cached !== undefined) return cached;
  const { nullable: _nullable, ...facets } = schema;
  const type = inlineNull
    ? Object.freeze([...types])
    : sameType
      ? schema.type
      : nonNull.length === 0
        ? 'null'
        : nonNull.length === 1
          ? nonNull[0]
          : Object.freeze(nonNull);
  const effective = {
    ...merged,
    schema: Object.freeze({
      ...facets,
      type,
      ...(!inlineNull && nullable && type !== 'null' && { nullable: true }),
    }),
  };
  variants.set(key, effective);
  return effective;
}
