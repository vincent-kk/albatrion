/**
 * Keep a collection that the last input left empty. An input has dozens of them and fills few, and one that it filled is replaced and not
 * emptied, because the outcome can still hold it.
 * @param former - The collection of the last input; undefined for the first one.
 * @param Create - What it is created with.
 * @returns An empty collection.
 */
export const keepEmpty = <Collection extends { readonly size: number }>(
  former: Collection | undefined,
  Create: new () => NoInfer<Collection>,
): Collection => (former?.size === 0 ? former : new Create());
