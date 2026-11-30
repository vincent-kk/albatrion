/**
 * Identify a physical array position shared by all its candidate kind folds.
 * @param parentSlot - Source binding of the containing array.
 * @param index - Nonnegative position in the array at this boundary.
 * @returns Position key independent of the item templates.
 */
export function itemPositionKey(parentSlot: string, index: number): string {
  return JSON.stringify([parentSlot, index]);
}
