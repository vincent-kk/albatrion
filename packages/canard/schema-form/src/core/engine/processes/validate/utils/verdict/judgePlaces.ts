import type { HeldVerdict, VerdictPlace } from '../../../../structures/record';
import type { ValidationIssue } from '../../types/issue';
import { holdIssues } from './judgePlaces/holdIssues';
import { isWithinPlaces } from './judgePlaces/isWithinPlaces';
import { listHeldIssues } from './listHeldIssues';
import { openVerdictPlace } from './openVerdictPlace';
import { pruneVerdictPlace } from './pruneVerdictPlace';

/**
 * Take a verdict of the whole form that was asked for some places. It is the verdict of these places and of all below them; every other
 * place keeps the one it has. The issues of the others keep their order, and the answers stand where the first one stood that they
 * replace, or at the end, so a node above that shows several places does not reorder what it shows.
 * @param verdict - What the form keeps.
 * @param paths - The addresses the validation was asked for.
 * @param issues - The verdict.
 */
export const judgePlaces = (
  verdict: HeldVerdict,
  paths: readonly string[],
  issues: readonly ValidationIssue[],
): void => {
  const { root, effectiveIssues } = verdict;
  const placeByPath = new Map<string, VerdictPlace>();
  const openPlace = (path: string): VerdictPlace => {
    const place = placeByPath.get(path) ?? openVerdictPlace(root, path);
    placeByPath.set(path, place);
    return place;
  };
  const askedPlaces = new Set(paths.map(openPlace));
  const replacedIssues = [...askedPlaces].map((place) => listHeldIssues(place));
  const places = issues.map(({ dataPath }) => openPlace(dataPath));
  const latestIssues = holdIssues(issues, places);
  for (const issue of verdict.latestIssues) issue.isLatest = false;
  for (const issue of latestIssues) {
    issue.isLatest = true;
    issue.hasEditor = undefined;
  }
  for (const place of askedPlaces) place.isJudged = true;
  for (const replaced of replacedIssues)
    for (const issue of replaced) issue.isEffective = false;
  const others = effectiveIssues.filter(({ isEffective }) => isEffective);
  const firstReplaced = effectiveIssues.findIndex(
    ({ isEffective }) => !isEffective,
  );
  const start = firstReplaced < 0 ? others.length : firstReplaced;
  const answers = latestIssues.filter((_, index) =>
    isWithinPlaces(places[index], askedPlaces),
  );
  for (const answer of answers) answer.isEffective = true;
  verdict.latestIssues = latestIssues;
  verdict.effectiveIssues = [
    ...others.slice(0, start),
    ...answers,
    ...others.slice(start),
  ];
  verdict.effectiveIssues.forEach(
    (issue, index) => (issue.effectiveIndex = index),
  );
  pruneVerdictPlace(root);
};
