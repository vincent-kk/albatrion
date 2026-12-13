import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import {
  SCHEMA_TYPE_INTEGER,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_NUMBER,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { TYPE_MASK } from './foldAllowedTypes';

/** A JSON kind accepted by the engine. */
type TypeName = keyof typeof TYPE_MASK;

/**
 * Turn one type list into its behavior and type metadata.
 * @param types - Ordered nonempty JSON types, possibly containing null.
 * @returns Dispatch kind, schema type and nullability of a template or declaration.
 */
export function readNodeType(types: readonly TypeName[]): {
  kind: Exclude<TypeName, 'integer'> | 'union';
  schemaType: TypeName | readonly TypeName[];
  isNullable: boolean;
} {
  const nonNull = types.filter((type) => type !== SCHEMA_TYPE_NULL);
  const scalar = nonNull[0] ?? SCHEMA_TYPE_NULL;
  return {
    kind:
      nonNull.length > 1 ? NODE_TYPE_UNION : scalar === SCHEMA_TYPE_INTEGER ? SCHEMA_TYPE_NUMBER : scalar,
    schemaType: nonNull.length > 1 ? Object.freeze(nonNull) : scalar,
    isNullable: types.includes(SCHEMA_TYPE_NULL),
  };
}
