import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../structures/blueprint';

/**
 * Tell whether a node of several types can have children: some declaration writes names or rows for a container among the types. Which
 * declaration states the types does not matter, because the children of every declaration that applies stand below the value.
 * @param types - Types of the node or of one of its rows, including null when accepted.
 * @param declarations - The declarations that share the node.
 * @returns Whether the node can bind children.
 */
export const hasUnionChildren = (
  types: readonly SchemaTypeName[],
  declarations: readonly PropertyDeclaration[],
): boolean =>
  declarations.some(
    ({ schema }) =>
      typeof schema !== 'boolean' &&
      ((types.includes(SCHEMA_TYPE_OBJECT) && schema.properties !== undefined) ||
        (types.includes(SCHEMA_TYPE_ARRAY) &&
          (schema.items !== undefined || schema.prefixItems !== undefined))),
  );
