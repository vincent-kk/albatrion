import { compareNumberLists } from '../../../../../../../../../foundations/utils/compute/compareNumberLists';
import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { RootSite } from '../../../../../types/templatePlace';

/**
 * Describe how the settings of the root declarations stand to each other across references. Ranks and hop counts grow with
 * the depth of the use, so only the relation between the declarations is told.
 * @param sites - The root declarations.
 * @returns A function that gives the relation of one contribution, or 0 outside a reference.
 */
export function describeSettings(
  sites: readonly RootSite[],
): (contribution: ContributionInput) => unknown {
  const priorities = sites.flatMap(({ ways }) =>
    ways
      .at(-1)!
      .contributions.flatMap(
        ({ referencePriority }) => referencePriority ?? [],
      ),
  );
  const holders = [...new Set(priorities.map(({ holder }) => holder))];
  return ({ referencePriority }) => {
    if (!referencePriority) return 0;
    const { holder, rank, referenceDepths } = referencePriority;
    const peers = priorities.filter((priority) => priority.holder === holder);
    return [
      holders.indexOf(holder),
      findPlace(
        rank,
        peers.map((peer) => peer.rank),
      ),
      findPlace(
        referenceDepths,
        peers.map((peer) => peer.referenceDepths),
      ),
    ];
  };
}

/** Find the place of a list among the distinct ones in order. */
const findPlace = (
  list: readonly number[],
  lists: readonly (readonly number[])[],
): number =>
  [...new Map(lists.map((each) => [each.join(), each])).values()]
    .sort(compareNumberLists)
    .findIndex((each) => each.join() === list.join());
