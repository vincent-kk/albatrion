import type { ReadingBase, RouteIndex } from './routeIndex';
import { toRestKey } from './toRestKey';

/** One reading of a position path: a base object and where the rest path starts in it. */
export interface ReadingCandidate {
  /** Object the rest path is read against. */
  readonly base: ReadingBase;
  /** Index of the first position segment of the rest path. */
  readonly start: number;
}

/**
 * Collect the readings a position path can have. (i) The path is the decoded string of a `$ref`
 * occurrence followed by a rest, read against each object on the occurrence's chain. (ii) The
 * path is `#` followed by the rest, read against the root or a chain object inside which the
 * rest exists.
 * @param position - Decoded position segments: the location without its failing keyword.
 * @param index - The blueprint's routing index.
 * @returns The candidate readings, each base pointer and root reading once per start.
 */
export const collectReadingBases = (
  position: readonly string[],
  index: RouteIndex,
): ReadingCandidate[] => {
  const readings: ReadingCandidate[] = [];
  for (let start = 0; start <= position.length; start++)
    for (const chain of index.chains.get(toRestKey(position, 0, start)) ?? [])
      for (const base of chain) addReading(readings, base, start);
  for (const base of index.positions.get(toRestKey(position)) ?? [])
    addReading(readings, base, 0);
  return readings;
};

/**
 * Add a reading unless one with the same base pointer, root reading and start is listed.
 * @param readings - Readings collected so far; extended in place.
 * @param base - Object the rest path is read against.
 * @param start - Index of the first position segment of the rest path.
 */
const addReading = (
  readings: ReadingCandidate[],
  base: ReadingBase,
  start: number,
) => {
  if (
    !readings.some(
      (reading) =>
        reading.start === start &&
        reading.base.pointer === base.pointer &&
        reading.base.isRootWithoutReference === base.isRootWithoutReference,
    )
  )
    readings.push({ base, start });
};
