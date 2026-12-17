/** Failure target kind indicating reference resolution failed while looking up a schema resource URI. */
export const REFERENCE_FAILURE_TARGET_RESOURCE = 'resource';

/** Error and guidance message reported when a resolved `$ref` target is not a valid schema. */
export const NON_SCHEMA_REFERENCE_MESSAGE =
  'The reference must identify a schema.';
