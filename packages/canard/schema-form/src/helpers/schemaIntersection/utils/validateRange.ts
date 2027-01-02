import type { Optional } from '@aileron/declare';

import { EMPTY_INTERSECTION } from './constant';

/**
 * Detect an impossible range without throwing a consumer-specific error.
 * @param minimum - Optional lower bound
 * @param maximum - Optional upper bound
 * @returns The empty marker for reversed bounds, otherwise undefined
 */
export const validateRange = (
  minimum?: number,
  maximum?: number,
): Optional<typeof EMPTY_INTERSECTION> =>
  minimum !== undefined && maximum !== undefined && minimum > maximum
    ? EMPTY_INTERSECTION
    : undefined;
