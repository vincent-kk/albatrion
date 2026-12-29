import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../../structures/contract/types/graphInput';
import type { State } from '../../../../../../structures/state/types/state';
import { listOpenWays } from '../../../../../../structures/state/utils/selections/listOpenWays';
import type { HeldPlace } from './readHolder';

/**
 * List the declarations an edge brings to a place of the open form, and once more behind them the ones that several
 * conditions bring, as they come by the way that applies. The last one of an address is then the one that counts.
 * @param state - The open form with its conditions decided.
 * @param place - The place.
 * @param edge - One of the edges it offers.
 */
export function listAppliedLast(
  state: State,
  { graph, local, position = 0, map }: HeldPlace,
  edge: EdgeInput,
): readonly ContributionInput[] {
  const several =
    graph.severalWays?.get(local)?.[
      Math.min(position, graph.prefix[local]?.length ?? 0)
    ];
  if (!several) return edge.contributions;
  const applied = listOpenWays(state, map, several)
    .flatMap(({ contributions }) => contributions)
    .filter((contribution) => edge.contributions.includes(contribution));
  return [...edge.contributions, ...applied];
}
