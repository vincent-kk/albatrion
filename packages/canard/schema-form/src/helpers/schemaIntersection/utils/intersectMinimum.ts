import { maxLite } from '@winglet/common-utils/math';

import type { Optional } from '@aileron/declare';

/**
 * Select the stricter lower bound without modifying either declaration.
 * @param baseMinimum - Earlier optional minimum
 * @param sourceMinimum - Later optional minimum
 * @returns The larger defined minimum, or undefined when both are absent
 */
export const intersectMinimum = (
  baseMinimum?: number,
  sourceMinimum?: number,
): Optional<number> => {
  if (baseMinimum === undefined) return sourceMinimum;
  if (sourceMinimum === undefined) return baseMinimum;
  return maxLite(baseMinimum, sourceMinimum);
};
