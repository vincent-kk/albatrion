import type { HeldIssue, VerdictPlace } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import {
  type FindHeldIssue,
  createHeldIssueFinder,
} from './holdIssues/createHeldIssueFinder';

/**
 * Start to keep the issues of a verdict. One that says what the form keeps of its place already is that object again, so that a node
 * whose issues are equal shows the same list.
 * @param issues - The verdict, in which no issue comes twice.
 * @param places - The place of each issue, which gains it.
 * @returns What is kept for each issue, in the order of the verdict.
 */
export const holdIssues = (
  issues: readonly ValidationIssue[],
  places: readonly VerdictPlace[],
): readonly HeldIssue[] => {
  const finders = new Map<VerdictPlace, FindHeldIssue>();
  return issues.map((issue, index) => {
    const place = places[index];
    const find = finders.get(place) ?? createHeldIssueFinder([...place.issues]);
    finders.set(place, find);
    const known = find(issue);
    if (known) return known;
    const held = holdIssue(issue);
    place.issues.push(held);
    return held;
  });
};

/** Start to keep one issue. */
const holdIssue = (issue: ValidationIssue): HeldIssue => ({
  givenIssue: issue,
  shownIssue: issue,
  isEffective: false,
  isLatest: false,
  effectiveIndex: 0,
  hasEditor: undefined,
});
