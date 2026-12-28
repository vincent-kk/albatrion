import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';

/**
 * Find the edge of an address whose children include another edge.
 * @param owners - The edges of the address.
 * @param edge - An edge below one of them.
 */
export function findOwner(
  owners: readonly EdgeInput[],
  edge: EdgeInput,
): EdgeInput {
  if (owners.length === 1) return owners[0];
  return owners.find((owner) => {
    const { properties, prefix, items } = owner.layout();
    return [properties, items, ...prefix].some((edges) =>
      edges?.includes(edge),
    );
  })!;
}
