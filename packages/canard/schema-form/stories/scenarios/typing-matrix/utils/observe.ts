import type { CheckStep } from '../types';

/**
 * Record a question whose outcome has not been decided.
 * @param label - What to look for in the recorded browser state.
 * @returns A check whose verdict always contains a probe.
 */
export function observe(label: string): CheckStep {
  return { step: 'check', label, basis: 'undecided', expectation: null };
}
