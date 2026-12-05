// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { PropertyDeclaration } from '../../../../../../../blueprint/index';

/**
 * Compare authored ranks with collection preorder as the final tiebreak.
 * @param left - First declaration
 * @param right - Second declaration
 * @returns Signed declaration order
 */
export const compareDeclarations = (
  left: PropertyDeclaration,
  right: PropertyDeclaration,
): number => {
  const length = Math.min(left.order.length, right.order.length);
  for (let index = 0; index < length; index++) {
    const difference = left.order[index] - right.order[index];
    if (difference) return difference;
  }
  return left.order.length - right.order.length || left.id - right.id;
};
