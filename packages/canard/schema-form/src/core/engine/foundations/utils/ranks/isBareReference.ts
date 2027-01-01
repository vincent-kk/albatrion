/**
 * Tell a schema that says nothing but `$ref`. It has nothing to put in an order, so following it is not counted among the
 * references that lead to a declaration.
 * @param schema - An authored schema; `true` and `false` refer to nothing.
 */
export const isBareReference = (schema: boolean | object): boolean =>
  typeof schema === 'object' &&
  '$ref' in schema &&
  schema.$ref !== undefined &&
  Object.getOwnPropertyNames(schema).length === 1;
