import type {
  OrderPair,
  OrderedWay,
} from '../../../graph/types/graphAdmission';
import type { GateCoordinate } from '../../../graph/types/selection';

/**
 * Compare which of two declarations comes last: as the place decides for the root declarations they come from, else by rank.
 * @param one - Where the first one comes from, and its position by rank.
 * @param other - The same of the second one.
 * @param pairs - The pairs whose order the place decides.
 * @param holds - Tells whether a condition holds.
 * @returns A positive number when the first one comes last.
 */
export function compareWays(
  one: Omit<OrderedWay, 'isLeft'>,
  other: Omit<OrderedWay, 'isLeft'>,
  pairs: readonly OrderPair[],
  holds: (gate: GateCoordinate) => boolean,
): number {
  for (const { left, right, gate } of pairs) {
    if (left === one.root && right === other.root) return holds(gate) ? 1 : -1;
    if (left === other.root && right === one.root) return holds(gate) ? -1 : 1;
  }
  return one.position - other.position;
}
