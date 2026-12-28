import { compareNumberLists } from '../../../../../../foundations/utils/compute/compareNumberLists';
import type { MutableNode, SchemaInput } from '../../../../types/analysis';

/**
 * Put the built properties of a node in the order its declarations lay them out. A name stands where the first of them gives
 * it. Building keeps the order of collection, so no id and no shared template depends on the arrangement.
 * @param node - The node with an entry for every property and none for its virtual groups.
 * @param properties - The inputs of each name, with the place of their declaration.
 */
export function arrangeProperties(
  node: MutableNode,
  properties: ReadonlyMap<string, { readonly inputs: readonly SchemaInput[] }>,
): void {
  const placeOf = new Map(
    [...properties].map(([name, { inputs }]) => {
      const places = inputs.map(({ layoutPlace = 0, order }) => [
        layoutPlace,
        order[order.length - 1],
      ]);
      return [name, places.sort(compareNumberLists)[0]];
    }),
  );
  node.childEntries.sort((left, right) =>
    compareNumberLists(placeOf.get(left.name)!, placeOf.get(right.name)!),
  );
}
