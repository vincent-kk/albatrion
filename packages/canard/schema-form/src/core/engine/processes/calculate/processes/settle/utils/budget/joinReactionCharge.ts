import { compareReactionPaths } from './compareReactionPaths';
import type { ReactionCharge } from '../../../../structures/state/types/reactionLineage';

/**
 * Join one declaration's coordinates (MODEL 293), taking the maximum count and least origin independently.
 * @param left - One charge of this declaration, or absence.
 * @param right - The other charge, or absence.
 * @returns The joined charge, or absence when neither lineage charged the declaration.
 */
export function joinReactionCharge(left: ReactionCharge | undefined, right: ReactionCharge | undefined): ReactionCharge | undefined {
  if (!left || !right) return left ?? right;
  const order = compareReactionPaths(left.origin.path, right.origin.path) || left.origin.layer - right.origin.layer;
  const origin = order <= 0 ? left.origin : right.origin;
  const count = Math.max(left.count, right.count);
  if (origin === left.origin && count === left.count) return left;
  if (origin === right.origin && count === right.count) return right;
  return { count, origin };
}
