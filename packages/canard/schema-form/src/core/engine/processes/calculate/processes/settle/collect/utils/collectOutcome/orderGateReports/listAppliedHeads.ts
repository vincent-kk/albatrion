import type { ContributionInput } from '../../../../../../structures/contract/types/graphInput';
import type { State } from '../../../../../../structures/state/types/state';
import { listOpenWays } from '../../../../../../structures/state/utils/selections/listOpenWays';
import type { HeldPlace } from '../../../../utils/instances/readHolder';

/**
 * List the declarations that several conditions bring to a place of the open form, as they come by the way that applies.
 * @param state - The open form with its conditions decided.
 * @param place - The place.
 * @returns The first declaration of each run.
 */
export function listAppliedHeads(
  state: State,
  { graph, local, position = 0, map }: HeldPlace,
): readonly ContributionInput[] {
  const several =
    graph.severalWays?.get(local)?.[
      Math.min(position, graph.prefix[local]?.length ?? 0)
    ];
  return several
    ? listOpenWays(state, map, several).map(({ contributions }) => contributions[0])
    : [];
}
