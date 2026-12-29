import { JSONSchemaError } from '@/schema-form/errors';

const CODE = 'JSON_SCHEMA_ERROR.CIRCULAR_FRAGMENT';

/**
 * Refuse a declaration that consists of itself: references and fragments alone lead back to the field it stands at.
 * @param schemaPath - The declaration whose reference leads back.
 */
export function circularFragment(schemaPath: string): never {
  throw new JSONSchemaError(CODE, CODE + ' at ' + schemaPath, { schemaPath });
}
