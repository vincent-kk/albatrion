import { minLite } from '@winglet/common-utils/math';

import type { Optional } from '@aileron/declare';

/**
 * Select the stricter upper bound without modifying either declaration.
 * @param baseMaximum - Earlier optional maximum
 * @param sourceMaximum - Later optional maximum
 * @returns The smaller defined maximum, or undefined when both are absent
 */
export const intersectMaximum = (
  baseMaximum?: number,
  sourceMaximum?: number,
): Optional<number> => {
  if (baseMaximum === undefined) return sourceMaximum;
  if (sourceMaximum === undefined) return baseMaximum;
  return minLite(baseMaximum, sourceMaximum);
};
