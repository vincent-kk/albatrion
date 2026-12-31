import type { ValidationIssue } from '../../../types/issue';

/**
 * Join the verdicts in effect once a validation covered a part of the data: its own for that part, and the former ones for the rest.
 * What is covered is told by the place of an issue and not by the node that shows it, because a place keeps its verdict while no field,
 * or another one, edits it.
 * @param former - The issues in effect before.
 * @param issues - The verdict, which is one of the whole form.
 * @param isCovered - Whether the validation was asked for a place.
 * @returns The issues in effect. The former ones keep their order, and the new ones stand where the first one stood that they replace.
 */
export const joinEffectiveIssues = (
  former: readonly ValidationIssue[],
  issues: readonly ValidationIssue[],
  isCovered: (path: string) => boolean,
): readonly ValidationIssue[] => {
  const isReplaced = ({ dataPath }: ValidationIssue): boolean =>
    isCovered(dataPath);
  const first = former.findIndex(isReplaced);
  const start = first < 0 ? former.length : first;
  return [
    ...former.slice(0, start),
    ...issues.filter(isReplaced),
    ...former.slice(start).filter((issue) => !isReplaced(issue)),
  ];
};
