/** A schema that a test changes. */
export type MutableSchema = Record<string, any>;

/**
 * List a schema and every schema below it that declares a field or a fragment.
 * @param schema - The root schema.
 * @param path - The address of the root; the rows of an array are `*`.
 * @returns Each with the address of the field it declares, a schema before those below it.
 */
export function listSchemas(
  schema: MutableSchema,
  path = '',
): [path: string, schema: MutableSchema][] {
  const { properties = {}, prefixItems = [], items } = schema;
  const fragments = ['allOf', 'anyOf', 'oneOf'].flatMap(
    (name) => schema[name] ?? [],
  );
  const below: [string, MutableSchema | undefined][] = [
    ...Object.entries<MutableSchema>(properties).map(
      ([name, child]) => [path + '/' + name, child] as [string, MutableSchema],
    ),
    ...[items, ...prefixItems].map(
      (child) => [path + '/*', child] as [string, MutableSchema],
    ),
    ...[schema.then, schema.else, ...fragments].map(
      (child) => [path, child] as [string, MutableSchema],
    ),
  ];
  return [
    [path, schema],
    ...below.flatMap(([at, child]) => (child ? listSchemas(child, at) : [])),
  ];
}
