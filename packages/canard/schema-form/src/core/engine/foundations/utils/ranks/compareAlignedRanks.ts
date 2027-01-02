/**
 * Compare two ranks as the settings of a field do: a property or an item has the same place among its siblings wherever they
 * are written, because the target of a reference and what stands beside it can write a different number before it.
 * @param left - A rank: pairs of a keyword and an index, where the keyword 0 stands for a property or an item.
 * @param right - Another rank.
 * @returns Negative when `left` comes first, positive when `right` does, 0 when both have one place. Allocates nothing.
 */
export function compareAlignedRanks(
  left: readonly number[],
  right: readonly number[],
): number {
  for (let index = 0; index < left.length && index < right.length; index++) {
    // Every step before this one is equal, so one side tells whether the step is the index of a property.
    const isAligned = index % 2 === 1 && left[index - 1] === 0;
    if (!isAligned && left[index] !== right[index])
      return left[index] - right[index];
  }
  return left.length - right.length;
}
