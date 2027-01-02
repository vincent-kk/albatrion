import type { HeldIssue } from '../../../../../../../structures/record';
import { spellIssueKind } from './spellIssueKind';

/**
 * Divide issues by what is cheap to read of them.
 * @param issues - The issues.
 * @returns Those of each kind, in their order.
 */
export const groupByKind = (
  issues: readonly HeldIssue[],
): ReadonlyMap<string, readonly HeldIssue[]> => {
  const groups = new Map<string, HeldIssue[]>();
  for (const issue of issues) {
    const kind = spellIssueKind(issue.shownIssue);
    const group = groups.get(kind);
    if (group) group.push(issue);
    else groups.set(kind, [issue]);
  }
  return groups;
};
