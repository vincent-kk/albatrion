/**
 * Marks the occurrences reachable from a start set by following `next`, the start set included.
 * @param from - Start occurrences.
 * @param next - The occurrences one edge after a given occurrence.
 * @param count - The occurrence count of the graph.
 * @returns A membership array of length `n`: 1 for a reached occurrence, else 0.
 */
export function markReachable(
  from: number[],
  next: (occurrence: number) => number[],
  count: number,
): Uint8Array {
  const seen = new Uint8Array(count);
  const stack = [...from];
  for (const startOccurrence of from) seen[startOccurrence] = 1;
  while (stack.length)
    for (const nextOccurrence of next(stack.pop()!))
      if (!seen[nextOccurrence]) (stack.push(nextOccurrence), (seen[nextOccurrence] = 1));
  return seen;
}
