import { comparePosition } from '../../../utils/order/comparePosition';

/** Authored order and concrete occurrence of one reaction. */
interface ReactionOrder {
  /** Keyword ranks and positions of the authored declaration. */
  readonly order: readonly number[];
  /** Collection preorder for declarations with an equal rank. */
  readonly preorder: number;
  /** Concrete nested array positions for repeated occurrences. */
  readonly arrayPositions: readonly number[];
  /** Authored layout position of the occurrence's field (`FieldReading.rank`). */
  readonly rank: readonly number[];
}

/**
 * Compare reactions by authored rank, preorder, repeated array position and the field's preorder.
 * The field's layout rank decides only between two occurrences of one declaration at equal array
 * positions, such as two recursive occurrences, so no tie is left to the order of the input list.
 * @param left - First default place or handler attachment.
 * @param right - Second default place or handler attachment.
 * @returns Negative when left precedes right, positive when right precedes left, zero for one occurrence.
 */
export function compareReactionOrder(
  left: ReactionOrder,
  right: ReactionOrder,
): number {
  return (
    comparePosition(left.order, right.order) ||
    left.preorder - right.preorder ||
    comparePosition(left.arrayPositions, right.arrayPositions) ||
    comparePosition(left.rank, right.rank)
  );
}
