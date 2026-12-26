/**
 * Collect each dirty occurrence's reached child at every ancestor.
 * @param dirty - Occurrences whose projection may have changed.
 * @param parents - Their current occurrence-parent column.
 * @returns Reached children indexed by parent, in first-reached order.
 */
export function collectProjectionChildren(
  dirty: Iterable<number>,
  parents: readonly number[],
): Map<number, Set<number>> {
  const children = new Map<number, Set<number>>();
  for (const id of dirty) {
    for (
      let child = id, parent = parents[child];
      parent >= 0;
      child = parent, parent = parents[child]
    ) {
      let reached = children.get(parent);
      if (!reached) children.set(parent, (reached = new Set()));
      if (reached.has(child)) break;
      reached.add(child);
    }
  }
  return children;
}
