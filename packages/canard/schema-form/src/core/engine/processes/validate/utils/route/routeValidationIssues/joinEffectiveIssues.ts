import type { ValidationIssue } from '../../../types/issue';
import { isSameIssue } from '../isSameIssue';

/**
 * Join the verdicts in effect once a validation covered a part of the data: its own for that part, and the former ones for the rest.
 * What is covered is told by the place of an issue and not by the node that shows it, because a place keeps its verdict while no field,
 * or another one, edits it.
 * @param former - The issues in effect before.
 * @param issues - The verdict, which is one of the whole form.
 * @param isCovered - Whether the validation was asked for a place.
 * @returns The issues in effect in the order of the verdict; a former one that it does not repeat comes after them.
 */
export const joinEffectiveIssues = (
  former: readonly ValidationIssue[],
  issues: readonly ValidationIssue[],
  isCovered: (path: string) => boolean,
): readonly ValidationIssue[] => {
  const kept = new Map<string, ValidationIssue[]>();
  for (const issue of former) {
    const { dataPath } = issue;
    if (isCovered(dataPath)) continue;
    const list = kept.get(dataPath);
    if (list) list.push(issue);
    else kept.set(dataPath, [issue]);
  }
  const joined: ValidationIssue[] = [];
  for (const issue of issues) {
    if (isCovered(issue.dataPath)) {
      joined.push(issue);
      continue;
    }
    const list = kept.get(issue.dataPath);
    const index = list?.findIndex((held) => isSameIssue(held, issue)) ?? -1;
    if (list && index >= 0) joined.push(...list.splice(index, 1));
  }
  for (const list of kept.values()) joined.push(...list);
  return joined;
};
