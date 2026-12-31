import type { HeldIssue, VerdictPlace } from '../../../../../structures/record';
import type { ValidationIssue } from '../../../types/issue';
import { isSameIssue } from '../../route/isSameIssue';

/**
 * Start to keep the issues of a verdict. A place of which the verdict says what the form keeps already goes on with those objects, so
 * that a node whose issues are equal again shows the same list.
 * @param issues - The verdict.
 * @param places - The place of each issue, which gains it.
 * @returns What is kept for each issue, in the order of the verdict.
 */
export const holdIssues = (
  issues: readonly ValidationIssue[],
  places: readonly VerdictPlace[],
): readonly HeldIssue[] => {
  const indexesByPlace = new Map<VerdictPlace, number[]>();
  for (const [index, place] of places.entries()) {
    const indexes = indexesByPlace.get(place);
    if (indexes) indexes.push(index);
    else indexesByPlace.set(place, [index]);
  }
  const heldIssues = new Array<HeldIssue>(issues.length);
  for (const [place, indexes] of indexesByPlace) {
    const isKnown = (known: readonly HeldIssue[]): boolean =>
      known.length === indexes.length &&
      known.every(({ shownIssue }, at) =>
        isSameIssue(shownIssue, issues[indexes[at]]),
      );
    const known = [
      place.issues.filter(({ isEffective }) => isEffective),
      place.issues.filter(({ isLatest }) => isLatest),
    ].find(isKnown);
    const placed = known ?? indexes.map((index) => holdIssue(issues[index]));
    if (!known) place.issues = [...place.issues, ...placed];
    for (const [at, index] of indexes.entries()) heldIssues[index] = placed[at];
  }
  return heldIssues;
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
