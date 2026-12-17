/**
 * Compares operands with the equality used for Map keys and Set members.
 * @param left - First operand.
 * @param right - Second operand.
 * @returns Whether the operands are identical or both NaN.
 */
export function isSameValueZero(left: unknown, right: unknown): boolean {
  return left === right || (left !== left && right !== right);
}
