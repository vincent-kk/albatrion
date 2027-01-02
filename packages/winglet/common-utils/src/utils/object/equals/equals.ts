import { compareGraph } from './utils/compareGraph';

/**
 * Compares supported built-ins, plain objects and arrays through their values.
 * Repeated comparison pairs are equal. Opaque objects compare by reference.
 * @param left - First value.
 * @param right - Second value.
 * @param omit - Own keys excluded from comparison at every level.
 * @returns Whether the observed values match.
 * @throws Propagates errors from user accessors and proxies.
 */
export const equals = <Left, Right>(
  left: Left,
  right: Right,
  omit?: Set<PropertyKey> | readonly PropertyKey[],
): boolean => compareGraph(left, right, omit ? (omit instanceof Set ? omit : new Set(omit)) : null, false);
