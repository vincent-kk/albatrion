import {
  JSONSchemaError,
  type JSONSchemaErrorCode,
} from '@/schema-form/errors';

/**
 * Reject an authored static conflict at its later declaration.
 * @param code - Construction diagnostic for the incompatible contributions.
 * @param schemaPath - Authored pointer of the later contribution.
 * @throws JSONSchemaError with the conflict and its authored location.
 */
export function staticConflict(
  code: JSONSchemaErrorCode,
  schemaPath: string,
): never {
  throw new JSONSchemaError(code, code + ' at ' + schemaPath, { schemaPath });
}
