import { inspect, isDeepStrictEqual } from 'node:util';

import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { StrategyDifference, StrategyObservations } from './types';

/** Distinguish a missing channel from a present but undefined reading. */
const missing = Symbol('missing observation');

/**
 * Produce an exact, addressable reading delta without short-circuiting on a failure.
 * @param form - Stable identifier of the exercised schema and load.
 * @param operation - Label of the boundary or batch prefix observed.
 * @param engine - Engine path observations.
 * @param reference - Reference path observations.
 * @returns One row for every unequal observation.
 */
export function compareStrategyObservations(
  form: string,
  operation: string,
  engine: StrategyObservations,
  reference: StrategyObservations,
): StrategyDifference[] {
  const differences: StrategyDifference[] = [];
  const paths = [...new Set([...engine.keys(), ...reference.keys()])].sort();
  for (const path of paths) {
    const left = engine.get(path);
    const right = reference.get(path);
    const channels = [
      ...new Set([...Object.keys(left ?? {}), ...Object.keys(right ?? {})]),
    ].sort();
    for (const channel of channels) {
      const actual =
        left && hasOwnProperty(left, channel) ? left[channel] : missing;
      const expected =
        right && hasOwnProperty(right, channel) ? right[channel] : missing;
      if (!isDeepStrictEqual(actual, expected))
        differences.push({
          form,
          operation,
          path,
          channel,
          engine: describe(actual),
          reference: describe(expected),
        });
    }
  }
  return differences;
}

/** Encode a reading without losing undefined, numeric edge cases, or array holes. */
function describe(value: unknown): string {
  return inspect(value, {
    sorted: true,
    depth: null,
    maxArrayLength: null,
    maxStringLength: null,
    breakLength: Infinity,
    compact: true,
  });
}
