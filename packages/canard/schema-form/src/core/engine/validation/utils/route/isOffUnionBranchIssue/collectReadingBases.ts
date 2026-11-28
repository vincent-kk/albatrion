import { formatSegment } from '@/schema-form/helpers/jsonPointer';

import type { ReadingBase, RouteIndex } from './routeIndex';
import { toRestKey } from './toRestKey';

/** Keywords whose argument is an authored name, the only arguments that hold escape sequences. */
const NAME_KEYWORDS = [
  'properties',
  'patternProperties',
  'dependentSchemas',
  'dependencies',
];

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
 * path is `#` followed by the rest, read against the root or a chain object: those inside which
 * the rest exists, plus, for each name step whose written key holds an escape sequence, those
 * reaching the position before it, whose walk may fail on that key.
 * @param position - Decoded position segments: the location without its failing keyword.
 * @param index - The blueprint's routing index.
 * @returns The candidate readings, possibly repeating a base at one start.
 */
export const collectReadingBases = (
  position: readonly string[],
  index: RouteIndex,
): ReadingCandidate[] => {
  const readings: ReadingCandidate[] = [];
  for (let start = 0; start <= position.length; start++)
    for (const chain of index.chains.get(toRestKey(position, 0, start)) ?? [])
      for (const base of chain) readings.push({ base, start });
  for (const base of index.positions.get(toRestKey(position)) ?? [])
    readings.push({ base, start: 0 });
  for (let key = 1; key < position.length; key++)
    if (
      /[~%]/.test(formatSegment(position[key])) &&
      NAME_KEYWORDS.includes(position[key - 1])
    )
      for (const base of index.positions.get(toRestKey(position, 0, key - 1)) ??
        [])
        readings.push({ base, start: 0 });
  return readings;
};
