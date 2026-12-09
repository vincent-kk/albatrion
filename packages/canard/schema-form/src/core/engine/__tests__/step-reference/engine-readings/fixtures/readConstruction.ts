import { isJSONSchemaError } from '@/schema-form/errors';

/**
 * Observe construction and the authored location of a schema failure.
 * @param construct - Engine or reference compiler for the same schema.
 * @returns Construction status and any schema diagnostic.
 */
export function readConstruction(construct: () => unknown) {
  try {
    construct();
    return { status: 'constructs' };
  } catch (error) {
    if (!isJSONSchemaError(error)) throw error;
    return {
      status: 'refuses',
      code: error.code,
      schemaPath: error.details.schemaPath,
    };
  }
}
