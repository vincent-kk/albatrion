/**
 * Sort siblings in place, each asked for its place once. They mostly come in order, which costs no comparison.
 * @param children - The siblings; those at one place keep their order.
 * @param readPosition - Reads the place of one of them.
 */
export function sortByPosition(
  children: number[],
  readPosition: (id: number) => number,
): void {
  const places = new Map<number, number>();
  let isSorted = true;
  let last = -Infinity;
  for (const id of children) {
    const position = readPosition(id);
    if (position < last) isSorted = false;
    last = position;
    places.set(id, position);
  }
  if (!isSorted)
    children.sort((left, right) => places.get(left)! - places.get(right)!);
}
