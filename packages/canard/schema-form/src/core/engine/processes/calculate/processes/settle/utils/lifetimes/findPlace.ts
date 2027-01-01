/**
 * Find where an item with a given position stands among ordered siblings, by halves.
 * @param siblings - The siblings, by rising position.
 * @param readPosition - Reads the position of one of them.
 * @param position - The position to find.
 * @returns The index of the first sibling that does not stand before the position.
 */
export function findPlace<Item>(siblings: readonly Item[], readPosition: (item: Item) => number, position: number): number {
  let low = 0;
  let high = siblings.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (readPosition(siblings[middle]) < position) low = middle + 1;
    else high = middle;
  }
  return low;
}
