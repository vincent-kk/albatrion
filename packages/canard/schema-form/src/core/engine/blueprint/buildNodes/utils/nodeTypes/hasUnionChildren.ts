import type { PropertyDeclaration } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';

/**
 * Identify the authored container routes a union row may address.
 * @param types - Types of the union row, including null when accepted.
 * @param declarations - Authored declarations sharing this layout group.
 * @returns Whether the union can bind child field routes.
 */
export function hasUnionChildren(
  types: readonly SchemaTypeName[],
  declarations: readonly PropertyDeclaration[],
): boolean {
  return declarations.some(
    ({ schema }) =>
      typeof schema !== 'boolean' &&
      ((types.includes('object') && schema.properties !== undefined) ||
        (types.includes('array') &&
          (schema.items !== undefined || schema.prefixItems !== undefined))),
  );
}
