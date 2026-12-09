/**
 * Expand ordered component dependencies from a declaration graph.
 * @param components - Components in their traversal completion order
 * @param edges - Ordered direct predecessors of each occurrence
 * @returns Distinct predecessor components in first encounter order
 */
export function condensation(
  components: readonly (readonly number[])[],
  edges: readonly (readonly number[])[],
): number[][] {
  const owners = new Map<number, number>();
  for (const [index, members] of components.entries())
    for (const member of members) owners.set(member, index);
  return components.map((members, owner) => {
    const predecessors = new Set<number>();
    for (const member of members)
      for (const writer of edges[member]) {
        const predecessor = owners.get(writer);
        if (predecessor !== undefined && predecessor !== owner)
          predecessors.add(predecessor);
      }
    return [...predecessors];
  });
}
