import type { Basis, CheckStep, Expectation } from '../types';

/**
 * Attach a decided basis to an expected observation.
 * @param label - A short name for the boundary reached by the preceding action.
 * @param basis - The decision item or input bridge clause that governs the check.
 * @param expectation - The fields of the probe to compare.
 * @returns One executable check with a stable step index in its cell.
 */
export function checkpoint(
  label: string,
  basis: Exclude<Basis, 'undecided'>,
  expectation: Expectation,
): CheckStep {
  return { step: 'check', label, basis, expectation };
}
