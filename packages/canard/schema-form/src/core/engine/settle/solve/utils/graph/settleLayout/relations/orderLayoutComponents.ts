/**
 * Order a known partition by the canonical depth-first completion of each component.
 * @param edges - Installed predecessors in authored order
 * @param partition - Complete component membership in the current layout
 * @param reverse - Whether to traverse authored roots and neighbors from the end
 * @returns Sorted members in the same completion order as a canonical Tarjan traversal
 */
export function orderLayoutComponents(
  edges: readonly (readonly number[])[],
  partition: readonly (readonly number[])[],
  reverse: boolean,
): readonly (readonly number[])[] {
  const remaining = partition.map(({ length }) => length);
  const groups: number[] = [];
  for (const [group, members] of partition.entries())
    for (const member of members) groups[member] = group;
  const visited = new Set<number>();
  const ordered: (readonly number[])[] = [];
  for (let offset = 0; offset < edges.length; offset++) {
    const start = reverse ? edges.length - 1 - offset : offset;
    if (visited.has(start)) continue;
    visited.add(start);
    const pending = [{ member: start, cursor: 0 }];
    while (pending.length > 0) {
      const frame = pending[pending.length - 1];
      const row = edges[frame.member];
      if (frame.cursor < row.length) {
        const cursor = frame.cursor++;
        const next = row[reverse ? row.length - 1 - cursor : cursor];
        if (!visited.has(next)) {
          visited.add(next);
          pending.push({ member: next, cursor: 0 });
        }
        continue;
      }
      pending.pop();
      const group = groups[frame.member];
      if (--remaining[group] === 0) ordered.push(partition[group]);
    }
  }
  return ordered;
}
