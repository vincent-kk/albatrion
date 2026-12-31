
import type { Optional } from '@aileron/declare';

import type { ValidationIssue } from '../../types/issue';
import { addIssue, type IssueGroup } from './dropRepeatedIssues/addIssue';

/**
 * Keep one of the issues that are equal in everything. A validator reports a definition once for each branch that leads to
 * it, and nothing in the issues tells the branches apart. Issues whose equality cannot be established stay.
 * @param issues - Ordered verdict of a validator, with normalized addresses; it is left as it is.
 * @returns The first issue of each kind in the given order; the given list when none is repeated.
 */
export const dropRepeatedIssues = (
  issues: readonly ValidationIssue[],
): readonly ValidationIssue[] => {
  if (issues.length < 2) return issues;
  const groups = new Map<string, IssueGroup>();
  let kept: Optional<ValidationIssue[]>;
  for (let index = 0; index < issues.length; index++) {
    const issue = issues[index];
    if (addIssue(groups, issue, 0)) kept?.push(issue);
    else kept ??= issues.slice(0, index);
  }
  return kept ?? issues;
};
