import { FormErrorCode, JSONSchemaError } from '@/schema-form/errors';

/**
 * Reject an authored schema location that supplies no usable kind.
 * @param schemaPath - Document pointer of the failing declaration.
 * @throws JSONSchemaError with the construction code and authored pointer.
 */
export function unknownKind(schemaPath: string): never {
  throw new JSONSchemaError(
    FormErrorCode.UnknownJsonSchema,
    'UNKNOWN_JSON_SCHEMA at ' + schemaPath,
    { schemaPath },
  );
}
