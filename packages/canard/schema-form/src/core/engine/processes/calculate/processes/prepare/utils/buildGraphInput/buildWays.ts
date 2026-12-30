import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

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
  const built: ContributionWay[] = [];
  for (const { holderId, isTarget, place, gates, standing } of ways)
    built.push(
      Object.freeze({
        parentId: holderId,
        ...(isTarget && { isTarget }),
        ...(place && { place }),
        gates: gates.length === 0 ? EMPTY_ARRAY : Object.freeze(buildGates(scope, gates)),
        ...(standing && { standing }),
      }),
    );
  return Object.freeze(built);
}
