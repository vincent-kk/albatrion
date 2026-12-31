import type { HeldIssue } from '../../../../../../structures/record';
import type { ValidationIssue } from '../../../../types/issue';
import { isSameIssue } from '../../../route/isSameIssue';
import { groupByKind } from './createHeldIssueFinder/groupByKind';
import { spellIssueKind } from './createHeldIssueFinder/spellIssueKind';

/**
 * Finds what is kept already of an issue of the new verdict.
 * @param issue - The issue; each is asked for once, in the order of the verdict.
 */
export type FindHeldIssue = (issue: ValidationIssue) => HeldIssue | undefined;

/**
 * Create what finds the issues of a new verdict among those kept at a place. They are compared in their order as long as they are equal.
 * From the first other one on, each is compared with the next kept one of its kind, first of those in effect and then of the latest
 * verdict, so the work grows with their number.
 * @param heldIssues - What is kept at the place.
 */
export const createHeldIssueFinder = (
  heldIssues: readonly HeldIssue[],
): FindHeldIssue => {
  const counts = new Map<string, number>();
  let groups: readonly ReadonlyMap<string, readonly HeldIssue[]>[] | undefined;
  let position = 0;
  return (issue) => {
    if (!groups) {
      const next = heldIssues[position];
      if (next?.isEffective && isSameIssue(next.shownIssue, issue)) {
        position++;
        return next;
      }
      const rest = heldIssues.slice(position);
      groups = [
        groupByKind(rest.filter(({ isEffective }) => isEffective)),
        groupByKind(rest.filter(({ isLatest }) => isLatest)),
      ];
    }
    const kind = spellIssueKind(issue);
    const index = counts.get(kind) ?? 0;
    counts.set(kind, index + 1);
    return groups
      .flatMap((group) => group.get(kind)?.[index] ?? [])
      .find(({ shownIssue }) => isSameIssue(shownIssue, issue));
  };
};
