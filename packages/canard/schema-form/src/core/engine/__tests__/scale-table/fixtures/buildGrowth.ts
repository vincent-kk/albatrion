import type { WorkCounts } from './counts/counts';

/** Completed sample at one input size. */
type CountedCell = { size: number; counts: WorkCounts };

/**
 * Calculate adjacent log slopes where both work counts are positive.
 * @param cells - Completed cells in increasing size order
 * @returns Growth exponent by count for each consecutive pair
 */
export function buildGrowth(cells: readonly CountedCell[]) {
  return cells.slice(1).map(({ size, counts }, index) => {
    const { size: from, counts: before } = cells[index];
    const keys = Object.keys(counts) as (keyof WorkCounts)[];
    return {
      from,
      to: size,
      exponents: Object.fromEntries(
        keys.map((key) => [
          key,
          counts[key] > 0 && before[key] > 0
            ? Math.log(counts[key] / before[key]) / Math.log(size / from)
            : null,
        ]),
      ),
    };
  });
}
