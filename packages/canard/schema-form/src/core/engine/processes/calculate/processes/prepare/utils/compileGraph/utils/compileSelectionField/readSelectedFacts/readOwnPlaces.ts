import { cutToNode } from '../../../../../../../../../foundations/utils/nodeIdentity/cutToNode';
import { isNullOnlyType } from '../../../../../../../../../foundations/utils/nodeIdentity/isNullOnlyType';
import type { ContributionInput, EdgeInput } from '../../../../../../../structures/contract/types/graphInput';
import { K_NULL } from '../../../../../../../structures/contract/utils/kinds/kindBits';
import { listNodeKinds } from '../../../../../../../structures/contract/utils/kinds/listNodeKinds';
import { foldKinds } from './foldKinds';

/**
 * Read the kinds that the type of a declaration has in the places of the nodes that hold it, as the address is compiled
 * (`collectSelectionRows`). Another type that always applies can hide all of them. Null belongs to every place, so it counts only in a node of
 * null alone.
 * @param declaration - The declaration, or the copy that stands for its alternatives.
 * @param candidates - Every node of the address.
 * @returns A bit set of the `K_*` constants; empty for a type without a node.
 */
export const readOwnPlaces = (
  { id, kinds }: ContributionInput,
  candidates: readonly EdgeInput[],
): number => {
  const names = kinds?.names ?? [];
  return candidates
    .filter(({ contributions }) => contributions.some((held) => held.id === id))
    .reduce((bits, { shape }) => {
      if (isNullOnlyType(shape.kinds)) return bits | (foldKinds(names) & K_NULL);
      const own = listNodeKinds(shape.kinds).map((place) => foldKinds(cutToNode(names, place)) & ~K_NULL);
      return own.reduce((all, place) => all | place, bits);
    }, 0);
};
