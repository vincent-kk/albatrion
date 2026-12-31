import type { HeldVerdict, VerdictPlace } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { holdIssues } from './judgePlaces/holdIssues';
import { isWithinPlaces } from './judgePlaces/isWithinPlaces';
import { replaceEffectiveIssues } from './judgePlaces/replaceEffectiveIssues';
import { listHeldIssues } from './listHeldIssues';
import { openVerdictPlace } from './openVerdictPlace';
import { pruneVerdictPlace } from './pruneVerdictPlace';

/**
 * Take a verdict of the whole form that was asked for some places. It is the verdict of these places and of all below them; every other
 * place keeps the one it has.
 * @param verdict - What the form keeps.
 * @param paths - The addresses the validation was asked for.
 * @param issues - The verdict.
 */
export const judgePlaces = (
  verdict: HeldVerdict,
  paths: readonly string[],
  issues: readonly ValidationIssue[],
): void => {
  const { root } = verdict;
  const places = new Map<string, VerdictPlace>();
  const openPlace = (path: string): VerdictPlace => {
    const place = places.get(path) ?? openVerdictPlace(root, path);
    places.set(path, place);
    return place;
  };
  const askedPlaces = new Set(paths.map(openPlace));
  for (const place of askedPlaces) place.isJudged = true;
  const replacedIssues = new Set([...askedPlaces].flatMap(listHeldIssues));
  const latestIssues = holdIssues(
    issues,
    openPlace,
    new Set(verdict.latestIssues),
  );
  const answers = latestIssues.filter((_, index) =>
    isWithinPlaces(openPlace(issues[index].dataPath), askedPlaces),
  );
  for (const issue of latestIssues) issue.hasEditor = undefined;
  for (const answer of answers) answer.isEffective = true;
  verdict.latestIssues = latestIssues;
  verdict.effectiveIssues = replaceEffectiveIssues(
    verdict.effectiveIssues,
    replacedIssues,
    answers,
  );
  const keptIssues = new Set([...verdict.effectiveIssues, ...latestIssues]);
  pruneVerdictPlace(root, (issue) => keptIssues.has(issue));
};
