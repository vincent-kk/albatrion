import { compareNumberLists } from '../../../../../../../../../foundations/utils/compute/compareNumberLists';
import type { ContributionInput } from '../../../../../../../structures/contract/types/graphInput';
import type { RootSite } from '../../../../../types/templatePlace';
import { readRankedWay } from './readRankedWay';

/**
 * Describe how the settings of the root declarations stand to each other across references. Ranks and hop counts grow with
 * the depth of the use, so only the relation between the declarations is told.
 * @param sites - The root declarations.
 * @returns A function that gives the relation of one contribution, or 0 outside a reference.
 */
export function describeSettings(
  sites: readonly RootSite[],
): (contribution: ContributionInput) => unknown {
  const priorities = sites.flatMap((site) =>
    readRankedWay(site).contributions.flatMap(
      ({ referencePriority }) => referencePriority ?? [],
    ),
  );
  const holders = [...new Set(priorities.map(({ holder }) => holder))];
  const places = holders.map((holder) => {
    const peers = priorities.filter((priority) => priority.holder === holder);
    return {
      ranks: indexLists(peers.map(({ rank }) => rank)),
      depths: indexLists(peers.map(({ referenceDepths }) => referenceDepths)),
    };
  });
  return ({ referencePriority }) => {
    if (!referencePriority) return 0;
    const { holder, rank, referenceDepths } = referencePriority;
    const at = holders.indexOf(holder);
    const { ranks, depths } = places[at];
    return [at, ranks.get(rank.join()), depths.get(referenceDepths.join())];
  };
}

/** Number the distinct lists in their order, by what is in them. */
const indexLists = (
  lists: readonly (readonly number[])[],
): ReadonlyMap<string, number> =>
  new Map(
    [...new Map(lists.map((each) => [each.join(), each]))]
      .sort(([, left], [, right]) => compareNumberLists(left, right))
      .map(([text], index) => [text, index]),
  );
