import type { Standing } from './standing';

/**
 * Pick the declaration that another one extends among several with the same beginning of its rank: a reference and its target
 * have one rank, and so have the first property of either and their pieces. It is the one the same references lead to.
 * @param tied - The indexes to choose from, at least one.
 * @param readDepths - Reads the references followed to each of them (`Standing.depths`).
 * @param depths - The references followed to the other declaration.
 */
export function pickExtended(
  tied: readonly number[],
  readDepths: (index: number) => Standing['depths'],
  depths: Standing['depths'],
): number {
  if (tied.length === 1) return tied[0];
  // At its last level a declaration holds the target of its reference, which one reference more leads to.
  const followed = tied.filter((index) =>
    readDepths(index).every((hops, level, levels) =>
      level === levels.length - 1
        ? hops <= depths[level]
        : hops === depths[level],
    ),
  );
  const readLast = (index: number) => readDepths(index).at(-1) ?? 0;
  return (followed.length ? followed : tied).reduce((one, other) =>
    readLast(other) > readLast(one) ? other : one,
  );
}
