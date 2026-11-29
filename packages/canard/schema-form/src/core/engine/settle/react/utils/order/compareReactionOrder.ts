import { comparePosition } from './comparePosition';

/** Authored order and concrete repeated position of one reaction. */
interface ReactionOrder {
  /** Keyword ranks and positions of the authored declaration. */
  readonly order: readonly number[];
  /** Collection preorder for declarations with an equal rank. */
  readonly preorder: number;
  /** Concrete nested array positions for repeated occurrences. */
  readonly arrayPositions: readonly number[];
}

/**
 * Compare reactions by authored rank, preorder and repeated occurrence position.
 * @param left - First default place or handler attachment.
 * @param right - Second default place or handler attachment.
 * @returns Negative when left precedes right, positive when right precedes left, or zero.
 */
export function compareReactionOrder(
  left: ReactionOrder,
  right: ReactionOrder,
): number {
  return (
    comparePosition(left.order, right.order) ||
    left.preorder - right.preorder ||
    comparePosition(left.arrayPositions, right.arrayPositions)
  );
}
