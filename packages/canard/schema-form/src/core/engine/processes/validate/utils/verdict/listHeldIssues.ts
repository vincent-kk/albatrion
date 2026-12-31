import type { HeldIssue, VerdictPlace } from '../../../../structures/record';

/**
 * List the issues at a place and at all places below it.
 * @param place - The place.
 * @param issues - Gains them.
 */
export const listHeldIssues = (
  place: VerdictPlace,
  issues: HeldIssue[] = [],
): readonly HeldIssue[] => {
  for (const issue of place.issues) issues.push(issue);
  for (const child of place.children.values()) listHeldIssues(child, issues);
  return issues;
};
