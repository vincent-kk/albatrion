import type { BlueprintNode } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';

/**
 * Turn one type list into its behavior and type metadata.
 * @param types - Ordered nonempty JSON types, possibly containing null.
 * @returns Dispatch kind, schema type and nullability of a template or declaration.
 */
export function readNodeType(
  types: readonly SchemaTypeName[],
): Pick<BlueprintNode, 'kind' | 'schemaType' | 'isNullable'> {
  const nonNull = types.filter((type) => type !== 'null');
  const scalar = nonNull[0] ?? 'null';
  return {
    kind:
      nonNull.length > 1 ? 'union' : scalar === 'integer' ? 'number' : scalar,
    schemaType: nonNull.length > 1 ? Object.freeze(nonNull) : scalar,
    isNullable: types.includes('null'),
  };
}
