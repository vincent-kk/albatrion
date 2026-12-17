import type { Reading } from './types';

/**
 * Compare solved states by field lifetime, even after changing array position.
 * @param readings - Path-indexed observation of one solved state.
 * @returns Readings indexed by lifetime.
 */
export function indexReadings(
  readings: Map<string, Reading>,
): Map<number, Reading> {
  return new Map(
    [...readings.values()].map((reading) => [reading.instance, reading]),
  );
}
