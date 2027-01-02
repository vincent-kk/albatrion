/** Live field paths keyed by the identity used in the settlement outcome. */
export type ClearedInteractionFields<Instance> = ReadonlyMap<
  Instance,
  { readonly context: { readonly dataPath: string } }
>;

/**
 * Resolve cleared instances against the live fields at the end of a boundary.
 * @param instances - Lifetimes whose interaction predicate cleared their flags.
 * @param fields - Final live field readings, including any moved lifetimes.
 * @returns Sorted paths, with undefined for a lifetime absent from this endpoint.
 */
export function readClearedInteractionPaths<Instance>(
  instances: Iterable<Instance>,
  fields: ClearedInteractionFields<Instance>,
): (string | undefined)[] {
  return Array.from(
    instances,
    (instance) => fields.get(instance)?.context.dataPath,
  ).sort();
}
