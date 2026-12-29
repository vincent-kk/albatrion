import type { ContributionInput } from '../../../../../structures/contract/types/graphInput';
import type { State } from '../../../../../structures/state/types/state';
import { matchesGate } from '../../../../../structures/state/utils/selections/matchesGate';
import type { HeldPlace } from '../../instances/readHolder';

/**
 * List the ways to a place whose conditions do not hold, of the declarations that several ways bring.
 * @param state - The open form with its conditions decided.
 * @param place - The place.
 * @returns The first declaration of each such way.
 */
export function listClosedWays(
  state: State,
  { graph, local, position = 0, map }: HeldPlace,
): ReadonlySet<ContributionInput> {
  const several =
    graph.severalWays?.get(local)?.[
      Math.min(position, graph.prefix[local]?.length ?? 0)
    ];
  const closed = new Set<ContributionInput>();
  for (const { contributions, conditions } of several?.ways.flat() ?? [])
    if (!conditions.every((gate) => matchesGate(state, map, gate)))
      closed.add(contributions[0]);
  return closed;
}
