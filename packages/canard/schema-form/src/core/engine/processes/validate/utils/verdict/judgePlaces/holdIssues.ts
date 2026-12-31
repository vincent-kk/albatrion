import type { HeldIssue, VerdictPlace } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import { isSameIssue } from '../../route/isSameIssue';

/**
 * Start to keep the issues of a verdict. A place of which the verdict says what the form keeps already goes on with those objects, so
 * that a node whose issues are equal again shows the same list.
 * @param issues - The verdict.
 * @param openPlace - Gives the place at an address; it gains the issues.
 * @param formerIssues - The issues of the verdict before.
 * @returns What is kept for each issue, in the order of the verdict.
 */
export const holdIssues = (
  issues: readonly ValidationIssue[],
  openPlace: (path: string) => VerdictPlace,
  formerIssues: ReadonlySet<HeldIssue>,
): readonly HeldIssue[] => {
  const issuesByPlace = new Map<VerdictPlace, ValidationIssue[]>();
  for (const issue of issues) {
    const place = openPlace(issue.dataPath);
    const givenIssues = issuesByPlace.get(place);
    if (givenIssues) givenIssues.push(issue);
    else issuesByPlace.set(place, [issue]);
  }
  const heldByPlace = new Map<VerdictPlace, Iterator<HeldIssue>>();
  for (const [place, givenIssues] of issuesByPlace) {
    const knownIssues = [
      place.issues.filter(({ isEffective }) => isEffective),
      place.issues.filter((issue) => formerIssues.has(issue)),
    ].find((issues) => isSameList(issues, givenIssues));
    const heldIssues = knownIssues ?? givenIssues.map(holdIssue);
    if (!knownIssues) place.issues = [...place.issues, ...heldIssues];
    heldByPlace.set(place, heldIssues.values());
  }
  return issues.map(
    ({ dataPath }): HeldIssue =>
      heldByPlace.get(openPlace(dataPath))!.next().value,
  );
};

/** Tell whether the kept issues of a place are those of a verdict, one by one. */
const isSameList = (
  heldIssues: readonly HeldIssue[],
  givenIssues: readonly ValidationIssue[],
): boolean =>
  heldIssues.length === givenIssues.length &&
  heldIssues.every(({ shownIssue }, index) =>
    isSameIssue(shownIssue, givenIssues[index]),
  );

/** Start to keep one issue. */
const holdIssue = (issue: ValidationIssue): HeldIssue => ({
  givenIssue: issue,
  shownIssue: issue,
  isEffective: false,
  effectiveIndex: 0,
  hasEditor: undefined,
  isEnded: false,
});
