import type { HeldIssue, VerdictPlace } from '../../../../structures/record';

/**
 * Take issues out of a place and all places below it, with the places that tell nothing afterwards.
 * @param place - The place.
 * @param isKept - Whether an issue stays.
 * @param isJudgedAbove - Whether a validation was asked for a place above, which makes the mark of this one needless.
 * @returns Whether the place still tells something.
 */
export const pruneVerdictPlace = (
  place: VerdictPlace,
  isKept: (issue: HeldIssue) => boolean,
  isJudgedAbove = false,
): boolean => {
  place.issues = place.issues.filter(isKept);
  if (isJudgedAbove) place.isJudged = false;
  const isJudged = isJudgedAbove || place.isJudged;
  for (const [name, child] of place.children)
    if (!pruneVerdictPlace(child, isKept, isJudged)) place.children.delete(name);
  return place.isJudged || place.issues.length > 0 || place.children.size > 0;
};
