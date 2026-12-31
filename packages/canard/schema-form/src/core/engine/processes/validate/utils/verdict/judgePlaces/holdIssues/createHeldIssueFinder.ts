import type { HeldIssue } from '../../../../../../structures/record';
import type { ValidationIssue } from '../../../../types/issue';
import { isSameIssue } from '../../../route/isSameIssue';
import { createKindFinder } from './createHeldIssueFinder/createKindFinder';

/**
 * Finds what is kept already of an issue of the new verdict.
 * @param issue - The issue; each is asked for once, in the order of the verdict.
 */
export type FindHeldIssue = (issue: ValidationIssue) => HeldIssue | undefined;

/**
 * Create what finds the issues of a new verdict among those kept at a place. They are compared in their order as long as they are equal.
 * From the first other one on, each is looked for among the kept ones of its kind, first of those in effect and then of the latest verdict.
 * @param heldIssues - What is kept at the place.
 */
export const createHeldIssueFinder = (
  heldIssues: readonly HeldIssue[],
): FindHeldIssue => {
  let findEffective: FindHeldIssue | undefined;
  let findLatest: FindHeldIssue | undefined;
  let position = 0;
  return (issue) => {
    if (!findEffective || !findLatest) {
      const next = heldIssues[position];
      if (next?.isEffective && isSameIssue(next.shownIssue, issue)) {
        position++;
        return next;
      }
      const rest = heldIssues.slice(position);
      findEffective = createKindFinder(rest.filter(({ isEffective }) => isEffective));
      findLatest = createKindFinder(rest.filter(({ isLatest }) => isLatest));
    }
    return findEffective(issue) ?? findLatest(issue);
  };
};
