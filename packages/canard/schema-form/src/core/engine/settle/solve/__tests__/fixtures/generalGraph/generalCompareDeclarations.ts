import type { PropertyDeclaration } from '../../../../../blueprint';

/**
 * Compare authored ranks with collection preorder as the final tiebreak.
 * @param left - First declaration
 * @param right - Second declaration
 * @returns Signed declaration order
 */
export const generalCompareDeclarations = (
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
