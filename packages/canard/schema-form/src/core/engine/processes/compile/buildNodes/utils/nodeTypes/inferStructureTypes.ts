import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type {
  BlueprintSchema,
  SchemaTypeName,
} from '../../../../../structures/blueprint';

/** Positions select the array node without excluding an explicit null value. */
const arrayTypes: readonly SchemaTypeName[] = Object.freeze([
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
]);
/** Named children select the object node without excluding an explicit null value. */
const objectTypes: readonly SchemaTypeName[] = Object.freeze([
  SCHEMA_TYPE_OBJECT,
  SCHEMA_TYPE_NULL,
]);

/** A declaration that writes both has a node for each, and the value chooses between them. */
const containerTypes: readonly SchemaTypeName[] = Object.freeze([
  SCHEMA_TYPE_OBJECT,
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_NULL,
]);

/**
 * Extract a declaration's structural type without traversing descendants.
 * @param schema - Boolean schema or one authored declaration.
 * @returns Container types implied by its own keywords, if any.
 */
export function inferStructureTypes(
  schema: BlueprintSchema,
): readonly SchemaTypeName[] | undefined {
  if (typeof schema === 'boolean') return undefined;
  const hasRows =
    schema.items !== undefined || schema.prefixItems !== undefined;
  if (schema.properties === undefined) return hasRows ? arrayTypes : undefined;
  return hasRows ? containerTypes : objectTypes;
}
