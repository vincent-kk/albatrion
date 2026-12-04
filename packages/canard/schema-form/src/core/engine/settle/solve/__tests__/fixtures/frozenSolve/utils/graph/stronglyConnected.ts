// Frozen from 5d8267fd8 for the independent Solve oracle.
/**
 * Partition reader-to-writer edges by Tarjan low links in completion order.
 * @param edges - Dependency ordinals of each member in authored order
 * @param reverseIndependent - Visit independent components from the reverse end
 * @returns Sorted member ordinals for each component, predecessors first
 */
export const stronglyConnected = (
  edges: readonly (readonly number[])[],
  reverseIndependent = false,
): number[][] => {
  const indices: number[] = [];
  const lows: number[] = [];
  const stack: number[] = [];
  const active = new Set<number>();
  const components: number[][] = [];
  let next = 0;
  for (let index = 0; index < edges.length; index++) {
    const start = reverseIndependent ? edges.length - index - 1 : index;
    if (indices[start] !== undefined) continue;
    const pending = [{ member: start, cursor: 0 }];
    while (pending.length > 0) {
      const frame = pending[pending.length - 1];
      const { member } = frame;
      if (indices[member] === undefined) {
        indices[member] = lows[member] = next++;
        stack.push(member);
        active.add(member);
      }
      if (frame.cursor < edges[member].length) {
        const neighbors = edges[member];
        const cursor = frame.cursor++;
        const writer =
          neighbors[
            reverseIndependent ? neighbors.length - cursor - 1 : cursor
          ];
        if (indices[writer] === undefined)
          pending.push({ member: writer, cursor: 0 });
        else if (active.has(writer))
          lows[member] = Math.min(lows[member], indices[writer]);
        continue;
      }
      pending.pop();
      const parent = pending.at(-1)?.member;
      if (parent !== undefined)
        lows[parent] = Math.min(lows[parent], lows[member]);
      if (lows[member] !== indices[member]) continue;
      const component: number[] = [];
      while (stack.length > 0) {
        const writer = stack.pop();
        if (writer === undefined) break;
        active.delete(writer);
        component.push(writer);
        if (writer === member) break;
      }
      components.push(component.sort((a, b) => a - b));
    }
  }
  return components;
};
