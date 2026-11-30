/**
 * Order two authored layout positions (`FieldReading.rank`) in preorder: a prefix comes first.
 * @param left - First position
 * @param right - Second position
 * @returns Negative when `left` comes first, positive when `right` does, zero for equal positions
 */
export const comparePreorder = (
  left: readonly number[],
  right: readonly number[],
): number => {
  for (let index = 0; index < Math.min(left.length, right.length); index++)
    if (left[index] !== right[index]) return left[index] - right[index];
  return left.length - right.length;
};
