import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { sameList } from '../../../../../../foundations/utils/compute/sameList';
import type { BlueprintGate, FragmentWay } from '../../../../../../structures/blueprint';
import type { ContributionWay } from '../../../../structures/contract/types/contributionInput';
import type { BuildScope } from '../../types/buildScope';
import { buildGates } from './buildGates';

/** A way while it is built. */
type WayDraft = { -readonly [Key in keyof ContributionWay]: ContributionWay[Key] };

/** The conditions of a declaration by all its ways, and the same ones as they are bound. */
interface JoinedGates {
  /** As the blueprint states them; a way that asks just these takes `bound`. */
  readonly authoredGates: readonly BlueprintGate[];
  /** As the graph asks them, from the host of the declaration. */
  readonly bound: ContributionWay['gates'];
}

/**
 * Bind the ways that bring a declaration to its address.
 * @param scope - The build's caches.
 * @param ways - The ways.
 * @param joined - Conditions that are bound already. A way that asks just these takes them, as the only way of a declaration does.
 */
export function buildWays(
  scope: BuildScope,
  ways: readonly FragmentWay[],
  joined?: JoinedGates,
): readonly ContributionWay[] {
  return Object.freeze(
    ways.map(({ holderId: parentId, isTarget, place, gates: authored, standing }) => {
      let gates: ContributionWay['gates'] = EMPTY_ARRAY;
      if (authored.length > 0)
        gates =
          joined && sameList(authored, joined.authoredGates)
            ? joined.bound
            : Object.freeze(buildGates(scope, authored));
      const way: WayDraft = { parentId, gates };
      if (isTarget) way.isTarget = isTarget;
      if (place) way.place = place;
      if (standing) way.standing = standing;
      return Object.freeze(way);
    }),
  );
}
