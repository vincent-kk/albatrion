import type { HeldIssue, VerdictPlace } from '../../../../structures/record';

/**
 * Take the ended issues out of a place and all places below it, with the places that tell nothing afterwards.
 * @param place - The place.
 * @param isJudgedAbove - Whether a validation was asked for a place above, which makes the mark of this one needless.
 * @returns Whether the place still tells something.
 */
export const pruneVerdictPlace = (
  place: VerdictPlace,
  isJudgedAbove = false,
): boolean => {
  if (!place.issues.every(isInForce))
    place.issues = place.issues.filter(isInForce);
  if (isJudgedAbove) place.isJudged = false;
  const isJudged = isJudgedAbove || place.isJudged;
  for (const [name, child] of place.children)
    if (!pruneVerdictPlace(child, isJudged)) place.children.delete(name);
  return place.isJudged || place.issues.length > 0 || place.children.size > 0;
};

/** Tell whether the form still keeps an issue. */
const isInForce = ({ isEffective, isLatest }: HeldIssue): boolean =>
  isEffective || isLatest;
