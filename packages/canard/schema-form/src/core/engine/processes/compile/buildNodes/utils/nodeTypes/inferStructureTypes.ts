import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type {
  BlueprintSchema,
  SchemaTypeName,
} from '../../../../../structures/blueprint';

/** Structural declarations with addressed positions imply an array. */
const arrayTypes: readonly SchemaTypeName[] = Object.freeze([SCHEMA_TYPE_ARRAY]);
/** Structural declarations with addressed properties imply an object. */
const objectTypes: readonly SchemaTypeName[] = Object.freeze([SCHEMA_TYPE_OBJECT]);

/**
 * Extract a declaration's structural type without traversing descendants.
 * @param schema - Boolean schema or one authored declaration.
 * @returns Container types implied by its own keywords, if any.
 */
export function inferStructureTypes(
  schema: BlueprintSchema,
): readonly SchemaTypeName[] | undefined {
  if (typeof schema === 'boolean') return undefined;
  if (schema.items !== undefined || schema.prefixItems !== undefined)
    return arrayTypes;
  if (schema.properties !== undefined) return objectTypes;
  return undefined;
}
