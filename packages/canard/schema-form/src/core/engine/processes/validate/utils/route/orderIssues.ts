import type { ValidationIssue } from '../../types/issue';

/**
 * Put issues in the order of the verdicts in effect, which every list keeps.
 * @param issues - Issues of one node.
 * @param effective - All issues in effect; one that is not among them comes first.
 */
export const orderIssues = <Issue>(
  issues: readonly Issue[],
  effective: readonly ValidationIssue[],
): Issue[] => {
  const order = new Map<unknown, number>(
    effective.map((issue, index) => [issue, index]),
  );
  return [...issues].sort(
    (left, right) => (order.get(left) ?? -1) - (order.get(right) ?? -1),
  );
};
