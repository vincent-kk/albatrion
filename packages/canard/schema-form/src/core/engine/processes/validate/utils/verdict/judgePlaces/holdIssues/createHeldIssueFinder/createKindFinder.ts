import type { HeldIssue } from '../../../../../../../structures/record';
import type { ValidationIssue } from '../../../../../types/issue';
import { isSameIssue } from '../../../../route/isSameIssue';
import { groupByKind } from './groupByKind';
import { spellIssueKind } from './spellIssueKind';

/**
 * Create what finds the equal one of an issue among those of its kind. The search starts behind the one found last, so issues that keep
 * their order are compared once each, also where some between them are gone.
 * @param heldIssues - What is searched, in its order.
 * @returns Finds what equals an issue; undefined where nothing does.
 */
export const createKindFinder = (heldIssues: readonly HeldIssue[]) => {
  const groups = groupByKind(heldIssues);
  const starts = new Map<string, number>();
  return (issue: ValidationIssue): HeldIssue | undefined => {
    const kind = spellIssueKind(issue);
    const group = groups.get(kind);
    if (!group) return undefined;
    const start = starts.get(kind) ?? 0;
    for (let offset = 0; offset < group.length; offset++) {
      const index = (start + offset) % group.length;
      if (!isSameIssue(group[index].shownIssue, issue)) continue;
      starts.set(kind, index + 1);
      return group[index];
    }
    return undefined;
  };
};
