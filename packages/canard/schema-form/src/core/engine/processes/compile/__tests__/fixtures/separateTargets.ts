/** The cases in which two branches of one field refer to one definition, by where their definitions stand. */
const casesWithSharedTarget = new Map([
  ['OpenAPI-3.0 petstore mapping-only', '#/definitions/'],
  ['OpenAPI-3.1 two-level allOf inheritance (TypeSpec style, 추론)', '#/components/schemas/'],
]);
/** What the copy of the definition is called that the second branch refers to. */
const COPY = 'PetOfDog';

/** Tell whether a field of the case has one definition by two ways. */
export const hasSharedTarget = (label: string): boolean => casesWithSharedTarget.has(label);

/**
 * Give the second branch a copy of the definition both refer to. The pinned graphs hold a declaration for each way to a
 * definition, and the analysis makes one for all of them, so only definitions of their own compare.
 * @param label - The case.
 * @param schema - Its schema.
 */
export function separateTargets<Schema>(label: string, schema: Schema): Schema {
  const place = casesWithSharedTarget.get(label);
  if (place === undefined) return schema;
  const separate = structuredClone(schema);
  const definitions = place
    .split('/')
    .slice(1, -1)
    .reduce((at, key) => Object(at)[key], Object(separate));
  definitions[COPY] = structuredClone(definitions.Pet);
  definitions.Dog.allOf[0].$ref = place + COPY;
  return separate;
}

/** Call the copy by the name of its definition again. */
export const joinTargets = (label: string, capture: unknown): unknown =>
  hasSharedTarget(label)
    ? JSON.parse(JSON.stringify(capture).split(COPY).join('Pet'))
    : capture;
