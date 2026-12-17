import { joinReactionCharge } from './joinReactionCharge';
import type { ReactionAncestry, ReactionCharge } from '../../../../structures/state/types/reactionLineage';

/**
 * Join sparse ancestries by authored declaration (MODEL 293).
 * @param left - One creator lineage, or absence.
 * @param right - A second creator lineage, or absence.
 * @returns A lineage that shares either unchanged input when possible; neither input is mutated.
 */
export function joinReactionAncestry(left: ReactionAncestry | undefined, right: ReactionAncestry | undefined): ReactionAncestry | undefined {
  if (!left?.size || !right?.size || left === right) return left?.size ? left : right;
  const joined = new Map(left);
  for (const [schemaPath, charge] of right) {
    const next: ReactionCharge = joinReactionCharge(left.get(schemaPath), charge)!;
    joined.set(schemaPath, next);
  }
  return joined;
}
