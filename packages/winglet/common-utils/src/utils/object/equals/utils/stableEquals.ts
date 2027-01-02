import { compareGraph } from './compareGraph';

/**
 * Compares graphs while observing own hidden and symbol keys, array holes, and view bytes.
 * Repeated comparison pairs are equal. Opaque objects compare by reference.
 * @param left - First value.
 * @param right - Second value.
 * @param omit - Own keys excluded from comparison at every level.
 * @returns Whether the observed values match.
 * @throws Propagates errors from user accessors and proxies.
 */
export const stableEquals = (
  left: unknown,
  right: unknown,
  omit?: readonly PropertyKey[],
): boolean => compareGraph(left, right, omit ? new Set(omit) : null, true);
