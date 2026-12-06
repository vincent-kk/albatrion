import type { SolveTrace } from './SolveTrace';

/**
 * Verify the two coordinate systems of every reported product span.
 * @param previous - Selected frozen predecessor's complete preorder
 * @param current - Current frozen preorder, including zero-live positions
 * @param spans - Product claims expressed in both version's coordinates
 * @returns The count of claims with an incorrect occurrence or publication address.
 */
export function mismatchedBorrowedGeometry(
  previous: SolveTrace,
  current: SolveTrace,
  spans: SolveTrace['spans'],
): number {
  let mismatched = 0;
  for (const [from, until, live, pastLive, to, pastTo, start] of spans) {
    if (until - from !== pastTo - to) {
      mismatched++;
      continue;
    }
    const selected = previous.occurrences.slice(from, until);
    const presented = current.occurrences.slice(to, pastTo);
    const sameOccurrences =
      selected.length === until - from &&
      selected.every((row, offset) => {
        const next = presented[offset];
        return (
          next &&
          row.instance === next.instance &&
          row.slot === next.slot &&
          row.template === next.template &&
          row.live === next.live &&
          row.path.length === next.path.length &&
          row.path.every((token, index) => token === next.path[index]) &&
          (row.live ||
            (row.provisional === next.provisional && !next.allocates)) &&
          (row.livePosition === undefined
            ? next.livePosition === undefined
            : row.livePosition >= live &&
              row.livePosition < pastLive &&
              next.livePosition === start + row.livePosition - live)
        );
      });
    if (!sameOccurrences) mismatched++;
  }
  return mismatched;
}
