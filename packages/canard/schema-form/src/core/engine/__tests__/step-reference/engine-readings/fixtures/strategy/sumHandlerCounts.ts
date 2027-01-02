/**
 * Combine disjoint invocation intervals in the same mounted batch.
 * @param intervals - Counts at each invocation address, one table per interval.
 * @returns Total calls for each observed address.
 */
export function sumHandlerCounts(
  intervals: readonly Readonly<Record<string, number>>[],
) {
  const totals = new Map<string, number>();
  for (const interval of intervals)
    for (const [path, count] of Object.entries(interval))
      totals.set(path, (totals.get(path) ?? 0) + count);
  return Object.fromEntries(totals);
}
