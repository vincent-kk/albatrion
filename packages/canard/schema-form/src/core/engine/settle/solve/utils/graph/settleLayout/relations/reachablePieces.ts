/**
 * Traverse the quotient relation in one direction from an inserted edge endpoint.
 * @param start - Source piece of the reach search
 * @param edges - Adjacency of the quotient in the chosen direction
 * @returns Every piece on a path starting at the endpoint, including itself
 */
export function reachablePieces(
  start: number,
  edges: readonly ReadonlySet<number>[],
): ReadonlySet<number> {
  const visited = new Set([start]);
  const frontier = [start];
  for (const piece of frontier)
    for (const next of edges[piece]) {
      if (visited.has(next)) continue;
      visited.add(next);
      frontier.push(next);
    }
  return visited;
}
