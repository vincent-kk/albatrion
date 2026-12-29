import type { FragmentWay } from '../../../../../../structures/blueprint';
import type { ContributionWay } from '../../../../structures/contract/types/contributionInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGates } from './buildGates';

/**
 * Bind the ways that bring a declaration to its address.
 * @param scope - The build's caches.
 * @param ways - The ways.
 */
export function buildWays(
  scope: BuildScope,
  ways: readonly FragmentWay[],
): readonly ContributionWay[] {
  return Object.freeze(
    ways.map(({ holderId, isTarget, place, gates, standing }) =>
      Object.freeze({
        parentId: holderId,
        ...(isTarget && { isTarget }),
        ...(place && { place }),
        gates: Object.freeze(buildGates(scope, gates)),
        ...(standing && { standing }),
      }),
    ),
  );
}
