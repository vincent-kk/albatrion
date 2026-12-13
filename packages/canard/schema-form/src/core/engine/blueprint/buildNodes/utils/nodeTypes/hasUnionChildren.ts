import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { PropertyDeclaration } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';

/**
 * Identify the authored container routes a union row may address.
 * @param types - Types of the union row, including null when accepted.
 * @param declarations - Authored declarations sharing this layout group.
 * @param deciding - Restrict routes to this declaration and its type fold when supplied.
 * @returns Whether the union can bind child field routes.
 */
export function hasUnionChildren(
  types: readonly SchemaTypeName[],
  declarations: readonly PropertyDeclaration[],
  deciding?: PropertyDeclaration,
): boolean {
  const fold = deciding && foldAllowedTypes(types);
  return declarations.some(
    ({ schema, schemaPath, ownTypes, isValidationOnly }) =>
      (!deciding ||
        (!isValidationOnly &&
          (schemaPath === deciding.schemaPath ||
            isDescendantPath(schemaPath, deciding.schemaPath) ||
            (ownTypes !== undefined &&
              foldAllowedTypes(ownTypes) === fold)))) &&
      typeof schema !== 'boolean' &&
      ((types.includes(SCHEMA_TYPE_OBJECT) && schema.properties !== undefined) ||
        (types.includes(SCHEMA_TYPE_ARRAY) &&
          (schema.items !== undefined || schema.prefixItems !== undefined))),
  );
}
