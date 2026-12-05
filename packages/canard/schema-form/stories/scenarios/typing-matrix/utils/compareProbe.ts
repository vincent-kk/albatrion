import { equals } from '@winglet/common-utils/object';

import type { Expectation, Mismatch, Probe } from '../types';

/**
 * Compare requested probe fields, with address maps checked per supplied key.
 * @param probe - Snapshot taken at the current step.
 * @param expectation - Subset to compare; Form value and console errors compare in full.
 * @returns One mismatch per failed probe field or requested address.
 */
export function compareProbe(
  probe: Probe,
  expectation: Expectation,
): Mismatch[] {
  return Object.entries(expectation).flatMap(([key, expected]) => {
    const actual = probe[key as keyof Probe];
    if (
      key === 'value' ||
      key === 'errors' ||
      expected === null ||
      typeof expected !== 'object'
    )
      return equals(actual, expected) ? [] : [{ path: key, expected, actual }];
    const readings = actual as Record<string, unknown>;
    return Object.entries(expected).flatMap(([handle, expected]) =>
      equals(readings[handle], expected)
        ? []
        : [{ path: `${key}[${handle}]`, expected, actual: readings[handle] }],
    );
  });
}
