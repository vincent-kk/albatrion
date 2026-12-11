/**
 * Marks the occurrences reachable from a start set by following `next`, the start set included.
 * @param from - Start occurrences.
 * @param next - The occurrences one edge after a given occurrence.
 * @param n - The occurrence count of the graph.
 * @returns A membership array of length `n`: 1 for a reached occurrence, else 0.
 */
export function markReachable(
  from: number[],
  next: (x: number) => number[],
  n: number,
): Uint8Array {
  const seen = new Uint8Array(n);
  const stack = [...from];
  for (const f of from) seen[f] = 1;
  while (stack.length)
    for (const y of next(stack.pop()!))
      if (!seen[y]) (stack.push(y), (seen[y] = 1));
  return seen;
}
