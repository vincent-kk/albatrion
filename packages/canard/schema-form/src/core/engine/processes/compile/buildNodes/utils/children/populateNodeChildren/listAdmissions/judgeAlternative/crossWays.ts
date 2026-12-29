import type { AdmissionWays } from '../../../../../types/admission';

/**
 * Join every way of one list with every way of another.
 * @param left - Ways of which no two hold together.
 * @param right - Ways of which no two hold together.
 * @returns The ways in which one of each list holds, the conditions of `left` first; no two of them hold together.
 */
export const crossWays = (
  left: AdmissionWays,
  right: AdmissionWays,
): AdmissionWays =>
  left.flatMap((first) => right.map((second) => [...first, ...second]));
